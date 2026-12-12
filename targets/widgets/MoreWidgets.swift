import WidgetKit
import SwiftUI

// Reuses Provider, Entry, loadSnapshot, relativeAge, severityColor, fuelColor
// from index.swift (same target).

// MARK: - Overview (fuel · odometer · battery)

struct OverviewView: View {
    @Environment(\.widgetFamily) var family
    let snap: Snapshot?

    var body: some View {
        if let snap = snap, snap.fuelPct != nil || snap.odometerKm != nil {
            VStack(alignment: .leading, spacing: 8) {
                HStack {
                    Label(snap.carName ?? "Your car", systemImage: snap.engineOn ? "car.fill" : "parkingsign")
                        .font(.caption).fontWeight(.semibold)
                        .foregroundStyle(snap.engineOn ? .green : .secondary)
                    Spacer()
                    Text(relativeAge(snap.updatedTs)).font(.caption2).foregroundStyle(.tertiary)
                }
                Spacer(minLength: 0)
                HStack(alignment: .firstTextBaseline, spacing: 16) {
                    stat(icon: "fuelpump.fill", tint: fuelColor(snap.fuelPct),
                         value: snap.fuelPct.map { "\(Int($0))%" } ?? "—",
                         sub: snap.rangeKm.map { "~\(Int($0)) km" } ?? "fuel")
                    if family != .systemSmall {
                        stat(icon: "minus.plus.batteryblock.fill", tint: severityColor(snap.batterySeverity),
                             value: snap.batteryV.map { String(format: "%.1f", $0) } ?? "—", sub: "volts")
                    }
                }
                if let odo = snap.odometerKm {
                    Text("\(Int(odo).formatted()) km")
                        .font(.caption).monospacedDigit().foregroundStyle(.secondary)
                }
            }
            .padding()
            .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
        } else {
            OpenAppPlaceholder()
        }
    }

    @ViewBuilder func stat(icon: String, tint: Color, value: String, sub: String) -> some View {
        VStack(alignment: .leading, spacing: 1) {
            Image(systemName: icon).font(.caption2).foregroundStyle(tint)
            Text(value).font(.system(size: 22, weight: .semibold, design: .rounded)).monospacedDigit()
            Text(sub).font(.caption2).foregroundStyle(.secondary)
        }
    }
}

struct OverviewWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "PitstopOverview", provider: Provider()) { entry in
            OverviewView(snap: entry.snapshot)
                .containerBackground(.fill.tertiary, for: .widget)
        }
        .configurationDisplayName("Overview")
        .description("Fuel, battery and odometer at a glance.")
        .supportedFamilies([.systemSmall, .systemMedium])
    }
}

// MARK: - Parked here

struct ParkedView: View {
    @Environment(\.widgetFamily) var family
    let snap: Snapshot?

    var body: some View {
        switch family {
        case .accessoryRectangular:
            VStack(alignment: .leading) {
                Label(snap?.parkedLabel ?? "Not parked", systemImage: "parkingsign.circle.fill").font(.headline)
                if let since = snap?.parkedSinceTs { Text("\(relativeAge(since))") }
            }
        case .accessoryInline:
            Label(snap?.parkedLabel ?? "—", systemImage: "parkingsign")
        default:
            if let label = snap?.parkedLabel {
                VStack(alignment: .leading, spacing: 6) {
                    Image(systemName: "parkingsign.circle.fill").font(.title2).foregroundStyle(.blue)
                    Spacer(minLength: 0)
                    Text(label).font(.headline).lineLimit(2)
                    if let since = snap?.parkedSinceTs {
                        Text("Parked \(relativeAge(since))").font(.caption2).foregroundStyle(.secondary)
                    }
                }
                .padding()
                .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
            } else {
                OpenAppPlaceholder()
            }
        }
    }
}

struct ParkedWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "PitstopParked", provider: Provider()) { entry in
            ParkedView(snap: entry.snapshot)
                .containerBackground(.fill.tertiary, for: .widget)
        }
        .configurationDisplayName("Parked here")
        .description("Where you last parked, and how long ago.")
        .supportedFamilies([.systemSmall, .accessoryRectangular, .accessoryInline])
    }
}

// MARK: - Next due

struct NextDueView: View {
    @Environment(\.widgetFamily) var family
    let snap: Snapshot?

    var body: some View {
        let text = snap?.nextDueLabel
        switch family {
        case .accessoryInline:
            Label(text ?? "Nothing due", systemImage: "bell")
        case .accessoryRectangular:
            VStack(alignment: .leading) {
                Label("Next due", systemImage: "bell.fill").font(.caption).foregroundStyle(.orange)
                Text(text ?? "Nothing due soon").font(.headline).lineLimit(2)
            }
        default:
            VStack(alignment: .leading, spacing: 6) {
                Label("Next due", systemImage: "bell.badge.fill").font(.caption).fontWeight(.semibold).foregroundStyle(.orange)
                Spacer(minLength: 0)
                Text(text ?? "Nothing due in\nthe next 30 days")
                    .font(.headline).lineLimit(3)
            }
            .padding()
            .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
        }
    }
}

struct NextDueWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "PitstopNextDue", provider: Provider()) { entry in
            NextDueView(snap: entry.snapshot)
                .containerBackground(.fill.tertiary, for: .widget)
        }
        .configurationDisplayName("Next due")
        .description("Your nearest service or document reminder.")
        .supportedFamilies([.systemSmall, .accessoryRectangular, .accessoryInline])
    }
}

// MARK: - Shared placeholder

struct OpenAppPlaceholder: View {
    var body: some View {
        VStack(spacing: 6) {
            Image(systemName: "car").font(.title2).foregroundStyle(.secondary)
            Text("Open Pitstop").font(.caption).foregroundStyle(.secondary)
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
    }
}
