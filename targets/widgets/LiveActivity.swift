import ActivityKit
import WidgetKit
import SwiftUI

@available(iOS 16.2, *)
func startDate(_ epoch: Double) -> Date { Date(timeIntervalSince1970: epoch) }

@available(iOS 16.2, *)
struct DriveLiveActivity: Widget {
    var body: some WidgetConfiguration {
        ActivityConfiguration(for: DriveAttributes.self) { context in
            // Lock Screen / banner
            LockScreenView(state: context.state)
                .padding()
                .activityBackgroundTint(Color.black.opacity(0.4))
        } dynamicIsland: { context in
            DynamicIsland {
                DynamicIslandExpandedRegion(.leading) {
                    Label {
                        Text(context.state.title ?? "Driving").font(.caption)
                    } icon: {
                        Image(systemName: "car.fill").foregroundStyle(.green)
                    }
                }
                DynamicIslandExpandedRegion(.trailing) {
                    Text(startDate(context.state.startedEpoch), style: .timer)
                        .font(.caption).monospacedDigit().frame(maxWidth: 54)
                }
                DynamicIslandExpandedRegion(.bottom) {
                    HStack {
                        metric("\(Int(context.state.speedKmh ?? 0))", "km/h")
                        Spacer()
                        metric("\(Int(context.state.rpm ?? 0))", "rpm")
                        Spacer()
                        if let f = context.state.fuelPct { metric("\(Int(f))%", "fuel") }
                        if let d = context.state.distanceKm { Spacer(); metric(String(format: "%.1f", d), "km") }
                    }
                }
            } compactLeading: {
                Image(systemName: "car.fill").foregroundStyle(.green)
            } compactTrailing: {
                Text("\(Int(context.state.speedKmh ?? 0))")
                    .monospacedDigit()
            } minimal: {
                Image(systemName: "car.fill").foregroundStyle(.green)
            }
        }
    }

    @ViewBuilder func metric(_ value: String, _ unit: String) -> some View {
        VStack(spacing: 0) {
            Text(value).font(.system(.headline, design: .rounded)).monospacedDigit()
            Text(unit).font(.caption2).foregroundStyle(.secondary)
        }
    }
}

@available(iOS 16.2, *)
struct LockScreenView: View {
    let state: DriveAttributes.ContentState

    var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            HStack {
                Label(state.title ?? "Driving", systemImage: "car.fill")
                    .font(.subheadline).fontWeight(.semibold).foregroundStyle(.green)
                Spacer()
                Text(startDate(state.startedEpoch), style: .timer)
                    .font(.subheadline).monospacedDigit().frame(maxWidth: 60)
            }
            HStack(spacing: 18) {
                cell("\(Int(state.speedKmh ?? 0))", "km/h")
                cell("\(Int(state.rpm ?? 0))", "rpm")
                if let f = state.fuelPct { cell("\(Int(f))%", "fuel") }
                if let r = state.rangeKm { cell("~\(Int(r))", "km range") }
                if let d = state.distanceKm { cell(String(format: "%.1f", d), "km") }
            }
        }
    }

    @ViewBuilder func cell(_ value: String, _ unit: String) -> some View {
        VStack(alignment: .leading, spacing: 0) {
            Text(value).font(.system(.title3, design: .rounded)).fontWeight(.semibold).monospacedDigit()
            Text(unit).font(.caption2).foregroundStyle(.secondary)
        }
    }
}
