import { mapLiveStatus } from '@/cloud/mappers';

import { compass, DEMO_ROUTE, extendTrail, freshness, pointAlong, trailKm } from './live';

const fix = (lat: number, lon: number, ts: number) => ({ lat, lon, ts, speedKmh: 40, heading: 90 });

describe('mapLiveStatus', () => {
  it('reads telemetry and a live location', () => {
    const s = mapLiveStatus(
      {
        telemetry: { Speed: { value: 54 }, EngineSpeed: { value: 2100 }, engine: 'ON', timestamp: 1792770000 },
        location: { latitude: 13.00, longitude: 77.61, speed: 54, heading: 180, timestamp: 1792770001 },
      },
      5
    );
    expect(s.telemetry).toMatchObject({ speedKmh: 54, rpm: 2100, engineOn: true });
    expect(s.position).toEqual({ lat: 13.00, lon: 77.61, ts: 1792770001000, speedKmh: 54, heading: 180 });
  });

  it('copes with location-only pushes and junk', () => {
    expect(mapLiveStatus({ location: { latitude: 13, longitude: 77 } }, 9)).toMatchObject({ telemetry: null, position: { lat: 13, lon: 77, ts: 9 } });
    expect(mapLiveStatus(null, 1)).toEqual({ telemetry: null, position: null });
    expect(mapLiveStatus({ location: { latitude: 0, longitude: 0 } }, 1).position).toBeNull();
  });
});

describe('trail', () => {
  it('adds real moves and skips duplicates, jitter and glitches', () => {
    let t = extendTrail([], fix(13.0, 77.5, 1000));
    t = extendTrail(t, fix(13.0, 77.5, 2000)); // same spot
    t = extendTrail(t, fix(13.00001, 77.5, 3000)); // ~1 m jitter
    t = extendTrail(t, fix(13.005, 77.5, 60_000)); // ~550 m in a minute: fine
    t = extendTrail(t, fix(24.0, 72.5, 61_000)); // 110 km in a second: glitch
    t = extendTrail(t, fix(13.004, 77.5, 30_000)); // older than the last fix
    expect(t.map((p) => p.lat)).toEqual([13.0, 13.005]);
    expect(trailKm(t)).toBeCloseTo(0.556, 2);
  });
});

describe('labels', () => {
  it('describes freshness and heading', () => {
    expect(freshness(null, 0).label).toBe('No live position yet');
    expect(freshness(10_000, 20_000)).toEqual({ label: 'Live', live: true });
    expect(freshness(0, 60_000)).toEqual({ label: 'Updated 60 s ago', live: true });
    expect(freshness(0, 15 * 60_000)).toEqual({ label: 'Last seen 15 min ago', live: false });
    expect(compass(0)).toBe('N');
    expect(compass(95)).toBe('E');
    expect(compass(-45)).toBe('NW');
    expect(compass(null)).toBeNull();
  });
});

describe('pointAlong', () => {
  const path = [
    { lat: 13.0, lon: 77.5 },
    { lat: 13.01, lon: 77.5 },
  ];
  it('walks a path and loops past its end, with the heading', () => {
    expect(pointAlong(path, 0)).toMatchObject({ lat: 13.0, heading: 0 });
    expect(pointAlong(path, 0.556).lat).toBeCloseTo(13.005, 3);
    expect(pointAlong(path, 1.112 + 0.556).lat).toBeCloseTo(13.005, 3);
  });
  it('has a demo loop that closes on itself', () => {
    expect(DEMO_ROUTE[0]).toEqual(DEMO_ROUTE[DEMO_ROUTE.length - 1]);
    expect(trailKm(DEMO_ROUTE)).toBeGreaterThan(5);
  });
});
