# Mobile browser version

Start a local server from the repository root: python -m http.server 8000 --directory web
Open http://localhost:8000 on the same device. Remote camera access requires HTTPS.

GitHub Pages: Settings > Pages > Build and deployment > Source > GitHub Actions. Run the Mobile website workflow if required. Site URL: https://safvenn.github.io/background_remive/

Upload a clean 2:1 equirectangular panorama. Start camera, grant access, and show both hands. Adjust horizontal FOV if alignment is poor; use the rear camera to rotate around the panorama capture point. Fixed capture mode works without panorama and is fastest. Capture with nobody in the scene. Switch camera resets alignment and capture. Fullscreen includes an iOS-style expanded fallback.

The web implementation uses MediaPipe Hands and jsfeat via pinned CDN URLs. Images and frames are processed locally. It performs feature matching and rotation estimation in a worker, not generative inpainting. Low-confidence or stale estimates are rejected; fast camera motion can still cause temporary misalignment. A single panorama cannot support arbitrary camera translation. Actual mobile FPS and camera compatibility require device testing. Internet is required to load model and CV assets.

Run core checks: node web/test-core.cjs

## Capture a panorama in the browser
Open Capture 360° panorama, start the rear camera, hold the phone in portrait orientation, and enable motion tracking (iOS may prompt for permission). Tap Capture view or enable auto capture and pause at each new angle. Rotate around the lens and capture overlapping views including the floor and ceiling. If sensors are unavailable, enter the actual yaw/pitch manually and follow the suggested angle sequence. The coverage preview shows gaps transparently. Save PNG or Use as background; partial backgrounds retain live pixels in uncaptured regions. Keep the same lens and approximate horizontal FOV for capture and use. The stitcher uses sensor/manual rotation and feathered spherical projection, not a full photogrammetric stitcher; drift, parallax and exposure differences can cause seams. Capture data stays on device and is lost on page reload unless saved. Run node web/test-pano.cjs for geometry checks.
