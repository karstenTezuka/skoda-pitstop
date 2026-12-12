import Foundation
import ActivityKit

/// Must stay byte-identical to modules/drive-activity/ios/DriveAttributes.swift —
/// the native module and this widget extension are separate targets that each
/// compile their own copy, and ActivityKit matches activities by this type.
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
        public var startedEpoch: Double
    }

    public init() {}
}
