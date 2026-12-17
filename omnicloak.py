"""CPU-first panorama localization and hand-controlled compositing."""
import argparse
import math
import time

import cv2
import numpy as np


def camera_matrix(w, h, fov):
    if not 10 < fov < 170:
        raise ValueError("Horizontal FOV must be between 10 and 170 degrees")
    f = w / (2 * math.tan(math.radians(fov) / 2))
    return np.array([[f, 0, (w - 1) / 2], [0, f, (h - 1) / 2],
                     [0, 0, 1]], dtype=np.float64)


def rotation(yaw, pitch=0):
    a, b = np.radians([yaw, pitch])
    ry = np.array([[np.cos(a), 0, np.sin(a)], [0, 1, 0],
                   [-np.sin(a), 0, np.cos(a)]])
    rx = np.array([[1, 0, 0], [0, np.cos(b), -np.sin(b)],
                   [0, np.sin(b), np.cos(b)]])
    return ry @ rx


class Panorama:
    def __init__(self, image):
        if image is None or image.ndim != 3 or image.shape[2] != 3:
            raise ValueError("Provide a readable BGR panorama")
        self.h, self.w = image.shape[:2]
        if abs(self.w / self.h - 2) > .05:
            raise ValueError("Use a full 2:1 equirectangular 360 panorama")
        self.image = cv2.copyMakeBorder(image, 0, 0, 1, 1, cv2.BORDER_WRAP)
        self.rays = {}

    def render(self, w, h, fov, pose):
        key = (w, h, fov)
        if key not in self.rays:
            k = camera_matrix(w, h, fov)
            x, y = np.meshgrid(np.arange(w), np.arange(h))
            self.rays[key] = np.stack(((x-k[0, 2])/k[0, 0],
                                       (y-k[1, 2])/k[1, 1],
                                       np.ones_like(x)), axis=-1).astype(np.float32)
        d = self.rays[key] @ pose.astype(np.float32).T
        lon = np.arctan2(d[..., 0], d[..., 2])
        lat = np.arctan2(-d[..., 1], np.hypot(d[..., 0], d[..., 2]))
        mx = ((lon / (2*np.pi) + .5) * self.w - .5) % self.w + 1
        my = np.clip((.5 - lat/np.pi)*self.h - .5, 0, self.h-1)
        return cv2.remap(self.image, mx.astype(np.float32), my.astype(np.float32),
                         cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)


def hand_mask(shape, points):
    mask = np.zeros(shape[:2], np.uint8)
    if len(points) == 4:
        hull = cv2.convexHull(np.asarray(points, np.int32))
        if len(hull) >= 3 and cv2.contourArea(hull) >= 25:
            cv2.fillConvexPoly(mask, hull, 255)
    return mask


def composite(frame, background, mask):
    if background is None:
        return frame.copy()
    if frame.shape != background.shape or mask.shape != frame.shape[:2]:
        raise ValueError("Frame, background and mask must align")
    output = frame.copy()
    output[mask != 0] = background[mask != 0]
    return output


class Localizer:
    def __init__(self, panorama, fov=65, max_features=1200):
        self.panorama, self.fov = panorama, fov
        self.orb = cv2.ORB_create(nfeatures=max_features)
        self.matcher = cv2.BFMatcher(cv2.NORM_HAMMING)
        self.refs = []
        self.last = None
        self.frame_number = 0
        self.ref_k = camera_matrix(480, 360, 90)
        for pitch in (-45, 0, 45):
            for yaw in range(0, 360, 30):
                pose = rotation(yaw, pitch)
                view = panorama.render(480, 360, 90, pose)
                kp, des = self.orb.detectAndCompute(cv2.cvtColor(view, cv2.COLOR_BGR2GRAY), None)
                if des is not None and len(des) >= 12:
                    self.refs.append((yaw, pitch, pose, kp, des))
        if not self.refs:
            raise ValueError("Panorama lacks detectable features")

    def estimate(self, frame, excluded=None):
        h, w = frame.shape[:2]
        # Localize on a small image, render at original resolution.
        sw = min(w, 480)
        sh = max(1, round(h * sw / w))
        small = cv2.resize(frame, (sw, sh), interpolation=cv2.INTER_AREA)
        allowed = None
        if excluded is not None:
            excluded = cv2.resize(excluded, (sw, sh), interpolation=cv2.INTER_NEAREST)
            allowed = cv2.bitwise_not(cv2.dilate(excluded, np.ones((15, 15), np.uint8)))
        kp, des = self.orb.detectAndCompute(cv2.cvtColor(small, cv2.COLOR_BGR2GRAY), allowed)
        self.frame_number += 1
        if des is None or len(des) < 12:
            self.last = None
            return None, 0
        live_k = camera_matrix(sw, sh, self.fov)
        inv_live = np.linalg.inv(live_k)
        candidates = list(range(len(self.refs)))
        local = []
        if self.last is not None and self.frame_number % 20:
            yaw, pitch = self.refs[self.last][:2]
            local = [i for i, (a, b, *_) in enumerate(self.refs)
                     if abs((a-yaw+180)%360-180) <= 30 and abs(b-pitch) <= 45]

        def search(indices):
            best = None
            for i in indices:
                _, _, ref_pose, rk, rd = self.refs[i]
                pairs = self.matcher.knnMatch(rd, des, k=2)
                good = [p[0] for p in pairs if len(p) == 2 and p[0].distance < .75*p[1].distance]
                # Avoid duplicate live keypoints artificially inflating support.
                unique = {}
                for m in sorted(good, key=lambda m: m.distance):
                    unique.setdefault(m.trainIdx, m)
                good = list(unique.values())
                if len(good) < 12:
                    continue
                src = np.float32([rk[m.queryIdx].pt for m in good])
                dst = np.float32([kp[m.trainIdx].pt for m in good])
                H, inliers = cv2.findHomography(src, dst, cv2.RANSAC, 3.0)
                if H is None or inliers is None or not np.isfinite(H).all():
                    continue
                keep = inliers.ravel().astype(bool)
                n = int(keep.sum())
                if n < 12 or n / len(good) < .40:
                    continue
                if np.ptp(dst[keep, 0]) < sw*.15 or np.ptp(dst[keep, 1]) < sh*.15:
                    continue
                # A same-center camera rotation is H = K_live Q inv(K_ref).
                q = inv_live @ H @ self.ref_k
                if np.linalg.det(q) < 0:
                    q = -q
                u, s, vt = np.linalg.svd(q)
                if s[-1] < 1e-9 or s[0]/s[-1] > 1.35:
                    continue
                q = u @ vt
                if np.linalg.det(q) < 0:
                    continue
                hr = live_k @ q @ np.linalg.inv(self.ref_k)
                pred = cv2.perspectiveTransform(src[keep, None, :], hr).reshape(-1, 2)
                err = np.linalg.norm(pred - dst[keep], axis=1)
                if not np.isfinite(err).all() or np.median(err) > 5:
                    continue
                if best is None or n > best[0]:
                    best = (n, i, ref_pose @ q.T)
            return best

        best = search(local) if local else search(candidates)
        if best is None and local:
            best = search([i for i in candidates if i not in local])
        if best is None:
            self.last = None
            return None, 0
        count, self.last, pose = best
        return pose, count


def main():
    import mediapipe as mp
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("panorama", help="Clean 2:1 equirectangular JPG/PNG")
    parser.add_argument("--camera", type=int, default=0)
    parser.add_argument("--fov", type=float, default=65, help="Webcam horizontal FOV in degrees")
    parser.add_argument("--width", type=int, default=640)
    parser.add_argument("--height", type=int, default=480)
    parser.add_argument("--fullscreen", action="store_true")
    parser.add_argument("--debug", action="store_true")
    args = parser.parse_args()
    panorama = Panorama(cv2.imread(args.panorama))
    print("Indexing panorama...")
    localizer = Localizer(panorama, args.fov)
    cap = cv2.VideoCapture(args.camera)
    try:
        if not cap.isOpened():
            raise RuntimeError("Cannot open webcam; check permissions and camera index")
        cap.set(cv2.CAP_PROP_FRAME_WIDTH, args.width)
        cap.set(cv2.CAP_PROP_FRAME_HEIGHT, args.height)
        cv2.namedWindow("OmniCloak", cv2.WINDOW_NORMAL)
        if args.fullscreen:
            cv2.setWindowProperty("OmniCloak", cv2.WND_PROP_FULLSCREEN, cv2.WINDOW_FULLSCREEN)
        with mp.solutions.hands.Hands(max_num_hands=2, min_detection_confidence=.6,
                                      min_tracking_confidence=.6) as hands:
            while True:
                started = time.perf_counter()
                ok, frame = cap.read()
                if not ok or frame is None:
                    print("Camera frame unavailable")
                    break
                h, w = frame.shape[:2]
                result = hands.process(cv2.cvtColor(frame, cv2.COLOR_BGR2RGB))
                points = []
                excluded = np.zeros((h, w), np.uint8)
                for hand in result.multi_hand_landmarks or []:
                    all_pts = [(int(p.x*w), int(p.y*h)) for p in hand.landmark]
                    points.extend(all_pts[i] for i in (4, 8))
                    cv2.fillConvexPoly(excluded, cv2.convexHull(np.asarray(all_pts, np.int32)), 255)
                mask = hand_mask(frame.shape, points)
                excluded = cv2.bitwise_or(excluded, mask)
                pose, count = (localizer.estimate(frame, excluded) if mask.any() or args.debug
                               else (None, 0))
                aligned = panorama.render(w, h, args.fov, pose) if pose is not None else None
                output = composite(frame, aligned, mask)
                display = cv2.flip(output, 1)
                fps = 1 / max(time.perf_counter()-started, 1e-6)
                status = "Aligned" if pose is not None else ("Show both hands" if not mask.any() else "Searching / no match")
                cv2.putText(display, f"{status} | {count} inliers | {fps:.1f} processing FPS",
                            (10, 25), cv2.FONT_HERSHEY_SIMPLEX, .55, (0, 255, 0), 1, cv2.LINE_AA)
                cv2.imshow("OmniCloak", display)
                if args.debug:
                    cv2.imshow("Mask", cv2.flip(mask, 1))
                    cv2.imshow("Aligned background", cv2.flip(aligned if aligned is not None else np.zeros_like(frame), 1))
                if cv2.waitKey(1) & 0xff in (ord("q"), 27):
                    break
    finally:
        cap.release()
        cv2.destroyAllWindows()


if __name__ == "__main__":
    main()
