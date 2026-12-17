# Mobile browser version

Start a local server from the repository root: python -m http.server 8000 --directory web
Open http://localhost:8000 on the same device. Remote camera access requires HTTPS.

GitHub Pages: Settings > Pages > Build and deployment > Source > GitHub Actions. Run the Mobile website workflow if required. Site URL: https://safvenn.github.io/background_remive/

Upload a clean 2:1 equirectangular panorama. Start camera, grant access, and show both hands. Adjust horizontal FOV if alignment is poor; use the rear camera to rotate around the panorama capture point. Fixed capture mode works without panorama and is fastest. Capture with nobody in the scene. Switch camera resets alignment and capture. Fullscreen includes an iOS-style expanded fallback.

The web implementation uses MediaPipe Hands and jsfeat via pinned CDN URLs. Images and frames are processed locally. It performs feature matching and rotation estimation in a worker, not generative inpainting. Low-confidence or stale estimates are rejected; fast camera motion can still cause temporary misalignment. A single panorama cannot support arbitrary camera translation. Actual mobile FPS and camera compatibility require device testing. Internet is required to load model and CV assets.

Run core checks: node web/test-core.cjs
