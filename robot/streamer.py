import io
import os
import threading
import time
from typing import Optional, Tuple

import cv2
import numpy as np
from flask import Flask, Response, jsonify, request, send_file
from waitress import serve


def parse_size_param() -> Tuple[Optional[int], Optional[int]]:
    try:
        w = request.args.get("width")
        h = request.args.get("height")
        width = int(w) if w is not None else None
        height = int(h) if h is not None else None
        return width, height
    except Exception:
        return None, None


class CameraReader:
    def __init__(self, source: str | int = 0, width: Optional[int] = None, height: Optional[int] = None):
        self.source = self._parse_source(source)
        self.target_width = width
        self.target_height = height
        self.capture = cv2.VideoCapture(self.source)
        if self.target_width and self.target_height:
            self.capture.set(cv2.CAP_PROP_FRAME_WIDTH, self.target_width)
            self.capture.set(cv2.CAP_PROP_FRAME_HEIGHT, self.target_height)
        self.lock = threading.Lock()
        self.latest_frame: Optional[np.ndarray] = None
        self.running = False
        self.thread: Optional[threading.Thread] = None

    @staticmethod
    def _parse_source(source: str | int):
        if isinstance(source, int):
            return source
        if isinstance(source, str):
            if source.isdigit():
                return int(source)
            return source
        return 0

    def start(self):
        if self.running:
            return
        self.running = True
        self.thread = threading.Thread(target=self._reader_loop, daemon=True)
        self.thread.start()

    def stop(self):
        self.running = False
        if self.thread:
            self.thread.join(timeout=1.0)
        if self.capture:
            self.capture.release()

    def _reader_loop(self):
        while self.running:
            ok, frame = self.capture.read()
            if not ok:
                time.sleep(0.01)
                continue
            if self.target_width and self.target_height:
                frame = cv2.resize(frame, (self.target_width, self.target_height), interpolation=cv2.INTER_AREA)
            with self.lock:
                self.latest_frame = frame
            # 30 FPS cap to reduce CPU
            time.sleep(1.0 / 30.0)

    def get_latest(self) -> Optional[np.ndarray]:
        with self.lock:
            if self.latest_frame is None:
                return None
            return self.latest_frame.copy()


def encode_jpeg(frame: np.ndarray, quality: int = 85) -> bytes:
    encode_params = [int(cv2.IMWRITE_JPEG_QUALITY), int(quality)]
    ok, buf = cv2.imencode(".jpg", frame, encode_params)
    if not ok:
        raise RuntimeError("JPEG encoding failed")
    return buf.tobytes()


def load_calibration(calib_path: Optional[str]):
    if not calib_path:
        return None, None
    if not os.path.exists(calib_path):
        return None, None
    fs = cv2.FileStorage(calib_path, cv2.FILE_STORAGE_READ)
    camera_matrix = fs.getNode("camera_matrix").mat()
    dist_coeffs = fs.getNode("distortion_coefficients").mat()
    fs.release()
    if camera_matrix is None or dist_coeffs is None:
        return None, None
    return camera_matrix, dist_coeffs


def undistort_if_needed(frame: np.ndarray, camera_matrix, dist_coeffs):
    if camera_matrix is None or dist_coeffs is None:
        return frame
    h, w = frame.shape[:2]
    new_camera_mtx, roi = cv2.getOptimalNewCameraMatrix(camera_matrix, dist_coeffs, (w, h), 1, (w, h))
    undistorted = cv2.undistort(frame, camera_matrix, dist_coeffs, None, new_camera_mtx)
    x, y, w2, h2 = roi
    if w2 > 0 and h2 > 0:
        undistorted = undistorted[y : y + h2, x : x + w2]
    return undistorted


def create_app() -> Flask:
    app = Flask(__name__)

    source = os.environ.get("CAMERA_SOURCE", "0")
    width_env = os.environ.get("CAMERA_WIDTH")
    height_env = os.environ.get("CAMERA_HEIGHT")
    calib_path = os.environ.get("CALIBRATION_FILE")  # OpenCV .yml or .xml with camera_matrix and distortion_coefficients
    default_width = int(width_env) if width_env else None
    default_height = int(height_env) if height_env else None

    camera = CameraReader(source=source, width=default_width, height=default_height)
    camera.start()

    camera_matrix, dist_coeffs = load_calibration(calib_path)

    @app.get("/health")
    def health():
        f = camera.get_latest()
        return jsonify(
            {
                "ok": f is not None,
                "source": str(source),
                "width": default_width,
                "height": default_height,
                "calibration": bool(camera_matrix is not None),
            }
        )

    @app.get("/snapshot.jpg")
    def snapshot():
        width, height = parse_size_param()
        frame = camera.get_latest()
        if frame is None:
            return Response("No frame available", status=503)
        if width and height:
            frame = cv2.resize(frame, (width, height), interpolation=cv2.INTER_AREA)
        frame = undistort_if_needed(frame, camera_matrix, dist_coeffs)
        jpg = encode_jpeg(frame, quality=int(request.args.get("quality", 85)))
        return Response(jpg, mimetype="image/jpeg")

    @app.get("/stream.mjpg")
    def stream_mjpg():
        def generate():
            boundary = "--frame"
            while True:
                frame = camera.get_latest()
                if frame is None:
                    time.sleep(0.01)
                    continue
                width, height = parse_size_param()
                if width and height:
                    frame = cv2.resize(frame, (width, height), interpolation=cv2.INTER_AREA)
                f2 = undistort_if_needed(frame, camera_matrix, dist_coeffs)
                jpg = encode_jpeg(f2, quality=int(request.args.get("quality", 70)))
                yield (
                    b"--frame\r\n"
                    b"Content-Type: image/jpeg\r\n"
                    b"Cache-Control: no-cache, no-store, must-revalidate\r\n"
                    b"Pragma: no-cache\r\n"
                    b"Expires: 0\r\n"
                    b"Content-Length: " + str(len(jpg)).encode() + b"\r\n\r\n" + jpg + b"\r\n"
                )

        return Response(generate(), mimetype="multipart/x-mixed-replace; boundary=frame")

    @app.get("/calibration/download")
    def download_calibration():
        if not calib_path or not os.path.exists(calib_path):
            return Response("No calibration file configured", status=404)
        return send_file(calib_path, as_attachment=True)

    return app


if __name__ == "__main__":
    host = os.environ.get("HOST", "0.0.0.0")
    port = int(os.environ.get("PORT", "8080"))
    app = create_app()
    # Use waitress for production-friendly serving
    serve(app, host=host, port=port)

