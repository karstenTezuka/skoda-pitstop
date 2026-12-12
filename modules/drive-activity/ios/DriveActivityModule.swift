import ExpoModulesCore

#if canImport(ActivityKit)
import ActivityKit
#endif

public class DriveActivityModule: Module {
    public func definition() -> ModuleDefinition {
        Name("DriveActivityModule")

        Function("isSupported") { () -> Bool in
            if #available(iOS 16.2, *) {
                return ActivityAuthorizationInfo().areActivitiesEnabled
            }
            return false
        }

        Function("isRunning") { () -> Bool in
            if #available(iOS 16.2, *) {
                return !Activity<DriveAttributes>.activities.isEmpty
            }
            return false
        }

        AsyncFunction("start") { (state: [String: Any]) -> String? in
            guard #available(iOS 16.2, *), ActivityAuthorizationInfo().areActivitiesEnabled else { return nil }
            // One drive at a time: end any stragglers first.
            for activity in Activity<DriveAttributes>.activities {
                await activity.end(nil, dismissalPolicy: .immediate)
            }
            let content = Self.content(from: state)
            do {
                let activity = try Activity.request(
                    attributes: DriveAttributes(),
                    content: .init(state: content, staleDate: nil)
                )
                return activity.id
            } catch {
                return nil
            }
        }

        AsyncFunction("update") { (state: [String: Any]) in
            guard #available(iOS 16.2, *) else { return }
            let content = Self.content(from: state)
            for activity in Activity<DriveAttributes>.activities {
                await activity.update(.init(state: content, staleDate: nil))
            }
        }

        AsyncFunction("end") { (state: [String: Any]) in
            guard #available(iOS 16.2, *) else { return }
            let content = Self.content(from: state)
            for activity in Activity<DriveAttributes>.activities {
                await activity.end(.init(state: content, staleDate: nil), dismissalPolicy: .immediate)
            }
        }
    }

    @available(iOS 16.2, *)
    private static func content(from state: [String: Any]) -> DriveAttributes.ContentState {
        func d(_ key: String) -> Double? { (state[key] as? NSNumber)?.doubleValue }
        let startedMs = d("startedTs") ?? (Date().timeIntervalSince1970 * 1000)
        return DriveAttributes.ContentState(
            speedKmh: d("speedKmh"),
            rpm: d("rpm"),
            fuelPct: d("fuelPct"),
            rangeKm: d("rangeKm"),
            odometerKm: d("odometerKm"),
            distanceKm: d("distanceKm"),
            title: state["title"] as? String,
            startedEpoch: startedMs / 1000
        )
    }
}
