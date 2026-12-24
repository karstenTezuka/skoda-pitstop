/**
 * Optional photo of the owner's model for the top of the Car tab. With no photo,
 * the Car tab draws its own car instead.
 */
import type { VehicleInfo } from '@/domain/vehicle';

export interface CarPhoto {
  uri: string;
  /** Image size in pixels. */
  size: [number, number];
  /** Where the car sits in the image (left, top, right, bottom, pixels); the rest is transparent padding. */
  box: [number, number, number, number];
}

/** Photo for the owner's model, or null when VW publishes none we know of. */
/**
 * Skoda build: no maker photos are used (they aren't covered by any open licence), so every model
 * falls back to the app's own drawn car. Add a `case` here with a URI you're allowed to use.
 */
export function carPhoto(vehicle: VehicleInfo): CarPhoto | null {
  switch (vehicle.spec.key) {
    default:
      return null;
  }
}
