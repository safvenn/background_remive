import unittest
import cv2
import numpy as np
from omnicloak import Panorama, Localizer, rotation, hand_mask, composite


class CoreTests(unittest.TestCase):
    def test_mask_and_composite(self):
        frame = np.zeros((40, 60, 3), np.uint8)
        background = np.full_like(frame, 123)
        mask = hand_mask(frame.shape, [(10, 10), (30, 10), (30, 30), (10, 30)])
        output = composite(frame, background, mask)
        self.assertTrue(np.all(output[20, 20] == 123))
        self.assertTrue(np.all(output[0, 0] == 0))
        self.assertFalse(hand_mask(frame.shape, [(10, 10)]).any())
        np.testing.assert_array_equal(composite(frame, None, mask), frame)

    def test_panorama_seam(self):
        image = np.random.default_rng(10).integers(0, 256, (256, 512, 3), dtype=np.uint8)
        pano = Panorama(image)
        a = pano.render(160, 120, 65, rotation(180))
        b = pano.render(160, 120, 65, rotation(-180))
        self.assertEqual(a.shape, (120, 160, 3))
        self.assertLess(np.mean(np.abs(a.astype(float)-b)), .1)

    def test_synthetic_localization(self):
        rng = np.random.default_rng(44)
        image = np.zeros((512, 1024, 3), np.uint8)
        for _ in range(2500):
            x, y = rng.integers([0, 0], [1024, 512])
            color = tuple(int(n) for n in rng.integers(50, 255, 3))
            cv2.circle(image, (int(x), int(y)), int(rng.integers(2, 9)), color, -1)
        pano = Panorama(image)
        loc = Localizer(pano, 65)
        expected = rotation(32, 3)
        frame = pano.render(480, 360, 65, expected)
        pose, count = loc.estimate(frame)
        self.assertIsNotNone(pose)
        self.assertGreaterEqual(count, 12)
        delta = expected.T @ pose
        angle = np.degrees(np.arccos(np.clip((np.trace(delta)-1)/2, -1, 1)))
        self.assertLess(angle, 5)
        blank = np.zeros_like(frame)
        self.assertIsNone(loc.estimate(blank)[0])


if __name__ == "__main__":
    unittest.main()
