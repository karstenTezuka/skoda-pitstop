import Foundation

#if canImport(ActivityKit)
import ActivityKit

/// Shared between the native module (which starts/updates the activity) and the
/// widget extension (which renders it). Both targets compile this file.
@available(iOS 16.2, *)
public struct DriveAttributes: ActivityAttributes {
    public struct ContentState: Codable, Hashable {
        public var speedKmh: Double?
        public var rpm: Double?
        public var fuelPct: Double?
        public var rangeKm: Double?
        public var odometerKm: Double?
        public var distanceKm: Double?
        public var title: String?
        /// Epoch seconds the drive started; the widget shows a live timer from here.
        public var startedEpoch: Double

        public init(
            speedKmh: Double?, rpm: Double?, fuelPct: Double?, rangeKm: Double?,
            odometerKm: Double?, distanceKm: Double?, title: String?, startedEpoch: Double
        ) {
            self.speedKmh = speedKmh
            self.rpm = rpm
            self.fuelPct = fuelPct
            self.rangeKm = rangeKm
            self.odometerKm = odometerKm
            self.distanceKm = distanceKm
            self.title = title
            self.startedEpoch = startedEpoch
        }
    }

    public init() {}
}
#endif
