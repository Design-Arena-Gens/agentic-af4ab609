import StreamViewer from "../components/StreamViewer";

export default function Page() {
  return (
    <main
      style={{
        display: "flex",
        flexDirection: "column",
        gap: 16,
        minHeight: "100vh"
      }}
    >
      <header
        style={{
          padding: "16px 20px",
          borderBottom: "1px solid #1f2630",
          background:
            "linear-gradient(180deg, rgba(16,22,29,1) 0%, rgba(11,15,20,1) 100%)"
        }}
      >
        <h1 style={{ margin: 0, fontSize: 20 }}>Monocular Camera Dashboard</h1>
        <p style={{ margin: "4px 0 0 0", color: "#a5b1bf", fontSize: 13 }}>
          Enter your robot camera URL and view the MJPEG stream and snapshots.
        </p>
      </header>
      <div style={{ padding: 20 }}>
        <StreamViewer />
      </div>
      <footer
        style={{
          marginTop: "auto",
          padding: "16px 20px",
          borderTop: "1px solid #1f2630",
          color: "#7f8b99",
          fontSize: 12
        }}
      >
        Monocular viewer. Expected endpoints: /stream.mjpg and /snapshot.jpg
      </footer>
    </main>
  );
}

