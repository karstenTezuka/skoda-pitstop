/**
 * Official side-view photos of each model, loaded at runtime from Volkswagen's
 * own image CDN (the ones volkswagen.co.in shows on its pages) and cached
 * on the phone. They are never bundled or committed: the app shows Volkswagen's
 * image to the car's owner, the way a browser would.
 *
 * The query strings are VW's own signed image presets; VW can change or remove
 * them at any time, in which case the Car tab shows no picture. To fix a broken one, open volkswagen.co.in/en/models.html,
 * copy the model's image address and paste it here.
 */
import type { VehicleInfo } from '@/domain/vehicle';

const CDN = 'https://assets.volkswagen.com/is/image/volkswagenag/';
/** fmt=webp-alpha, 1920 px wide (VW's preset, signed). */
const W1920 = '?Zm10PXdlYnAtYWxwaGEmcWx0PTc5JndpZD0xOTIwJmJmYz1vZmYmYzQ5Nw==';

export interface CarPhoto {
  uri: string;
  /** Image size in pixels. */
  size: [number, number];
  /** Where the car sits in the image (left, top, right, bottom, pixels); the rest is transparent padding. */
  box: [number, number, number, number];
}

/** Photo for the owner's model, or null when VW publishes none we know of. */
export function carPhoto(vehicle: VehicleInfo): CarPhoto | null {
  switch (vehicle.spec.key) {
    case 'virtus':
      return /\b(gt|sport)\b/i.test(vehicle.trim)
        ? { uri: `${CDN}virtus-sport-mofa-1${W1920}`, size: [1920, 726], box: [13, 131, 1920, 726] }
        : { uri: `${CDN}virtus-chrome-mofa-1${W1920}`, size: [1920, 726], box: [17, 128, 1918, 726] };
    case 'taigun':
      return { uri: `${CDN}mofa-the-new-taigun-final${W1920}`, size: [1920, 363], box: [578, 41, 1350, 349] };
    case 'golf':
      return { uri: `${CDN}golf-gti-mofa-image${W1920}`, size: [1920, 726], box: [117, 76, 1804, 678] };
    case 'tiguan':
      return { uri: `${CDN}image-for-all-models-page${W1920}`, size: [1920, 726], box: [176, 91, 1760, 678] };
    case 'polo':
      return { uri: `${CDN}polo-gt${W1920}`, size: [1920, 326], box: [609, 40, 1306, 326] };
    default:
      return null;
  }
}
