# Development status

Implemented:
- Landing page and studio navigation
- Camera permission and device switching
- Pre-recording layout and capture timing configuration
- Recording countdown, timed captures, composed canvas recording, pause/resume, and stop
- Results page keeps the recorded video unchanged and provides a live photo-sheet preview with layout, frame, background, decoration, per-photo captions, size, shadow, and timestamp controls
- Browser-native MP4 export when supported, with WebM fallback
- Exact download preview with editable photo-sheet backgrounds/decorations, selected-layout export, and individual framed photo downloads
- Fresh, isolated recording sessions when retaking
- Supabase-backed Friends Photobooth setup, invite joining, authenticated photo uploads, waiting room, broadcast updates, and shared results

Browser limitations:
- Camera access requires localhost or HTTPS.
- MP4 recording depends on browser and codec support; WebM is the fallback.
- Microphone access depends on browser permission and device support.
- Safari MediaRecorder support varies for canvas streams and codecs.
