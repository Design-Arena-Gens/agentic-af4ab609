 'use client';

 import React from 'react';

 type Persisted = {
   baseUrl: string;
 };

 const STORAGE_KEY = 'monocular-camera-settings';

 function loadSettings(): Persisted {
   if (typeof window === 'undefined') return { baseUrl: '' };
   try {
     const raw = localStorage.getItem(STORAGE_KEY);
     if (!raw) return { baseUrl: '' };
     return JSON.parse(raw) as Persisted;
   } catch {
     return { baseUrl: '' };
   }
 }

 function saveSettings(next: Persisted) {
   if (typeof window === 'undefined') return;
   localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
 }

 export default function StreamViewer() {
   const [baseUrl, setBaseUrl] = React.useState<string>('');
   const [effectiveUrl, setEffectiveUrl] = React.useState<string>('');
   const [connecting, setConnecting] = React.useState(false);
   const [error, setError] = React.useState<string>('');
   const [ts, setTs] = React.useState<number>(Date.now());

   React.useEffect(() => {
     const s = loadSettings();
     if (s.baseUrl) {
       setBaseUrl(s.baseUrl);
       setEffectiveUrl(s.baseUrl);
     }
   }, []);

   const handleConnect = async (e: React.FormEvent) => {
     e.preventDefault();
     setConnecting(true);
     setError('');
     try {
       const trimmed = baseUrl.trim().replace(/\/$/, '');
       const healthUrl = `${trimmed}/health`;
       try {
         await fetch(healthUrl, { method: 'GET', mode: 'no-cors' });
       } catch {
       }
       saveSettings({ baseUrl: trimmed });
       setEffectiveUrl(trimmed);
       setTs(Date.now());
     } finally {
       setConnecting(false);
     }
   };

   const streamUrl = effectiveUrl ? `${effectiveUrl}/stream.mjpg` : '';
   const snapshotUrl = effectiveUrl ? `${effectiveUrl}/snapshot.jpg?ts=${ts}` : '';

   return (
     <div style={{ display: 'grid', gap: 16 }}>
       <form
         onSubmit={handleConnect}
         style={{
           display: 'grid',
           gap: 12,
           gridTemplateColumns: '1fr auto',
           alignItems: 'center'
         }}
       >
         <div style={{ display: 'grid', gap: 6 }}>
           <label htmlFor='baseUrl' style={{ fontSize: 13, color: '#a5b1bf' }}>
             Robot base URL (e.g. http://192.168.1.50:8080)
           </label>
           <input
             id='baseUrl'
             type='text'
             placeholder='http://<robot-ip>:8080'
             value={baseUrl}
             onChange={(e) => setBaseUrl(e.target.value)}
             style={{
               padding: '10px 12px',
               borderRadius: 8,
               border: '1px solid #263041',
               background: '#0f1520',
               color: '#e6edf3',
               outline: 'none'
             }}
           />
         </div>
         <button
           type='submit'
           disabled={connecting || !baseUrl.trim()}
           style={{
             height: 40,
             padding: '0 16px',
             borderRadius: 8,
             border: '1px solid #2a3a52',
             background: connecting ? '#1a2533' : 'linear-gradient(180deg,#1e2a3a,#162030)',
             color: '#e6edf3',
             cursor: connecting ? 'not-allowed' : 'pointer'
           }}
         >
           {connecting ? 'Connecting...' : 'Connect'}
         </button>
       </form>

       {error && (
         <div
           style={{
             padding: 12,
             border: '1px solid #4d2a2a',
             background: '#2a1616',
             borderRadius: 8,
             color: '#ffb3b3'
           }}
         >
           {error}
         </div>
       )}

       <div
         style={{
           display: 'grid',
           gap: 12,
           gridTemplateColumns: '1fr'
         }}
       >
         <div
           style={{
             border: '1px solid #1f2630',
             background: '#0f1520',
             borderRadius: 10,
             overflow: 'hidden'
           }}
         >
           <div
             style={{
               padding: 10,
               borderBottom: '1px solid #1f2630',
               fontSize: 13,
               color: '#a5b1bf'
             }}
           >
             Live MJPEG Stream
           </div>
           <div
             style={{
               aspectRatio: '16 / 9',
               display: 'grid',
               placeItems: 'center',
               background: 'radial-gradient(circle at 20% 20%, #0f1824 0, #0b0f14 60%)'
             }}
           >
             {effectiveUrl ? (
               <img
                 src={streamUrl}
                 alt='Monocular Stream'
                 style={{
                   width: '100%',
                   height: '100%',
                   objectFit: 'contain',
                   backgroundColor: '#000'
                 }}
               />
             ) : (
               <div style={{ color: '#7f8b99', fontSize: 14 }}>
                 Enter robot base URL to start streaming
               </div>
             )}
           </div>
         </div>

         <div
           style={{
             border: '1px solid #1f2630',
             background: '#0f1520',
             borderRadius: 10,
             overflow: 'hidden'
           }}
         >
           <div
             style={{
               padding: 10,
               borderBottom: '1px solid #1f2630',
               fontSize: 13,
               color: '#a5b1bf'
             }}
           >
             Snapshot
           </div>
           <div style={{ display: 'grid', gap: 10, padding: 12 }}>
             <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
               <button
                 onClick={() => setTs(Date.now())}
                 disabled={!effectiveUrl}
                 style={{
                   height: 36,
                   padding: '0 12px',
                   borderRadius: 8,
                   border: '1px solid #2a3a52',
                   background: 'linear-gradient(180deg,#1e2a3a,#162030)',
                   color: '#e6edf3',
                   cursor: effectiveUrl ? 'pointer' : 'not-allowed'
                 }}
               >
                 Capture Snapshot
               </button>
               {effectiveUrl && (
                 <a
                   href={snapshotUrl}
                   download={`snapshot-${ts}.jpg`}
                   style={{
                     color: '#9ecbff',
                     textDecoration: 'none',
                     fontSize: 13
                   }}
                 >
                   Download latest
                 </a>
               )}
             </div>
             <div
               style={{
                 aspectRatio: '16 / 9',
                 display: 'grid',
                 placeItems: 'center',
                 background: '#000',
                 borderRadius: 8,
                 overflow: 'hidden'
               }}
             >
               {effectiveUrl ? (
                 <img
                   key={ts}
                   src={snapshotUrl}
                   alt='Snapshot'
                   style={{
                     width: '100%',
                     height: '100%',
                     objectFit: 'contain'
                   }}
                 />
               ) : (
                 <div style={{ color: '#7f8b99', fontSize: 14 }}>
                   Snapshot will appear here
                 </div>
               )}
             </div>
           </div>
         </div>
       </div>
     </div>
   );
 }

