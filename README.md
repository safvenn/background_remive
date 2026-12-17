# OmniCloak — 360-degree hand-controlled invisibility

A local Python webcam prototype that matches a clean equirectangular panorama to the current camera direction and replaces pixels inside the polygon controlled by both thumbs and index fingertips (MediaPipe landmarks 4 and 8).

## Setup (Windows, Python 3.11)

```powershell
git clone https://github.com/safvenn/background_remive.git
cd background_remive
py -3.11 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe omnicloak.py "C:\path\to\room_360.jpg" --debug
```

Use a clean, full 2:1 equirectangular panorama (e.g. 4096 x 2048), captured from as close as possible to the webcam optical center. Keep the room unchanged, use a calibrated horizontal field of view (default 65 degrees), and rotate the webcam around that position. A regular wide photograph is not sufficient.

Show both hands and move their index fingers and thumbs to form a four-point polygon. Q or Escape exits. Use --fullscreen for full screen, --camera 1 for a second camera, or --fov 70 to adjust horizontal FOV. Debug shows the mask and aligned reference. No panorama or webcam footage is uploaded; provide your own panorama locally.

## Pipeline

1. Generate 36 perspective views of the panorama and cache ORB descriptors.
2. Match live features outside the gesture and hand hulls using Hamming distance and Lowe ratio filtering.
3. Estimate a homography using RANSAC; reject weak or geometrically inconsistent matches.
4. Recover an approximate camera rotation using the calibrated pinhole model; reproject the panorama at the current camera resolution.
5. Create a binary convex hull mask from landmarks 4 and 8 of both hands and composite aligned pixels at the same coordinates.
6. Search nearby views first; periodically relocalize globally. If matching fails, show the untouched live camera rather than stale imagery.

## Testing

```powershell
.\.venv\Scripts\python.exe -m unittest discover -s tests -v
```

Tests cover mask compositing, panorama seam continuity, synthetic camera localization and blank-frame rejection. Synthetic tests are not a substitute for actual webcam testing.

## Limitations

Rotation-only prototype; camera translation, lens distortion, changes in lighting, large occlusions, textureless walls and panorama stitching can cause errors. The default FOV is an estimate, not device-specific calibration. FPS is not guaranteed; the on-screen processing FPS excludes display wait. The polygon can cover fingertips if they overlap the selected region. No generative inpainting, cloud backend or browser deployment is included. Future work: optical-flow tracking, person segmentation, full camera calibration and depth-aware mapping.
