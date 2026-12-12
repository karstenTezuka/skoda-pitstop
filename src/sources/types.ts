import type { CarEvent, Parking, SeriesPoint, Telemetry, Trip, VehicleProfile } from '@/model/types';

/** Everything a car-data source can report in one sync. */
export interface CarSnapshot {
  profile: VehicleProfile;
  telemetry: Telemetry;
  trips: Trip[];
  events: CarEvent[];
  parking: Parking | null;
  /** Resting battery voltage history, oldest first. */
  batteryHistory: SeriesPoint[];
}

export interface CarSource {
  id: 'mock' | 'cloud';
  fetchSnapshot(now: number): Promise<CarSnapshot>;
}
