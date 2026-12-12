import WidgetKit
import SwiftUI

// MARK: - Shared data

/// "group.<app bundle id>": the widget's own id is the app's id plus one more component.
let appGroup: String = {
    let parts = (Bundle.main.bundleIdentifier ?? "").split(separator: ".")
    return "group." + parts.dropLast().joined(separator: ".")
}()

struct Snapshot: Decodable {
    var writtenTs: Double = 0
    var carName: String? = nil
    var updatedTs: Double = 0
    var fuelPct: Double? = nil
    var rangeKm: Double? = nil
    var odometerKm: Double? = nil
    var batteryV: Double? = nil
    var batterySeverity: String? = nil
    var engineOn: Bool = false
    var milOn: Bool = false
    var parkedLabel: String? = nil
    var parkedSinceTs: Double? = nil
    var nextDueLabel: String? = nil
    var lastTripLabel: String? = nil
    var lastTripTs: Double? = nil
}

func loadSnapshot() -> Snapshot? {
    guard let defaults = UserDefaults(suiteName: appGroup),
          let raw = defaults.string(forKey: "snapshot"),
          let data = raw.data(using: .utf8),
          let snap = try? JSONDecoder().decode(Snapshot.self, from: data)
    else { return nil }
    return snap
}

func relativeAge(_ ms: Double) -> String {
    guard ms > 0 else { return "—" }
    let seconds = Date().timeIntervalSince1970 - ms / 1000
    if seconds < 90 { return "just now" }
    if seconds < 3600 { return "\(Int(seconds / 60)) min ago" }
    if seconds < 86400 { return "\(Int(seconds / 3600)) h ago" }
    return "\(Int(seconds / 86400)) d ago"
}

// MARK: - Timeline

struct Entry: TimelineEntry {
    let date: Date
    let snapshot: Snapshot?
}

struct Provider: TimelineProvider {
    func placeholder(in context: Context) -> Entry {
        Entry(date: Date(), snapshot: nil)
    }
    func getSnapshot(in context: Context, completion: @escaping (Entry) -> Void) {
        completion(Entry(date: Date(), snapshot: loadSnapshot()))
    }
    func getTimeline(in context: Context, completion: @escaping (Timeline<Entry>) -> Void) {
        let entry = Entry(date: Date(), snapshot: loadSnapshot())
        // Refresh roughly every 30 min; the app also pushes reloads on new data.
        let next = Calendar.current.date(byAdding: .minute, value: 30, to: Date())!
        completion(Timeline(entries: [entry], policy: .after(next)))
    }
}

// MARK: - Colors

func severityColor(_ s: String?) -> Color {
    switch s {
    case "ok": return .green
    case "warn": return .orange
    case "critical": return .red
    default: return .secondary
    }
}

func fuelColor(_ pct: Double?) -> Color {
    guard let p = pct else { return .gray }
    if p < 15 { return .red }
    if p < 25 { return .orange }
    return .green
}

// MARK: - Fuel & range view

struct FuelRangeView: View {
    @Environment(\.widgetFamily) var family
    let snap: Snapshot?

    var body: some View {
        switch family {
        case .accessoryCircular:
            Gauge(value: snap?.fuelPct ?? 0, in: 0...100) {
                Image(systemName: "fuelpump.fill")
            } currentValueLabel: {
                Text("\(Int(snap?.fuelPct ?? 0))")
            }
            .gaugeStyle(.accessoryCircular)
        case .accessoryRectangular:
            VStack(alignment: .leading) {
                Label("Fuel \(Int(snap?.fuelPct ?? 0))%", systemImage: "fuelpump.fill").font(.headline)
                if let r = snap?.rangeKm { Text("~\(Int(r)) km · \(relativeAge(snap?.updatedTs ?? 0))") }
            }
        default:
            homeView
        }
    }

    @ViewBuilder var homeView: some View {
        if let snap = snap, let pct = snap.fuelPct {
            VStack(alignment: .leading, spacing: 6) {
                HStack(spacing: 5) {
                    Image(systemName: "fuelpump.fill").font(.caption2).foregroundStyle(.orange)
                    Text("Fuel").font(.caption2).fontWeight(.semibold).foregroundStyle(.orange)
                    Spacer()
                }
                Spacer(minLength: 0)
                Text("\(Int(pct))%")
                    .font(.system(size: 34, weight: .semibold, design: .rounded))
                    .monospacedDigit()
                    .foregroundStyle(fuelColor(pct))
                if let range = snap.rangeKm {
                    Text("~\(Int(range)) km")
                        .font(.system(.headline, design: .rounded)).monospacedDigit()
                    Text("range · est.").font(.caption2).foregroundStyle(.secondary)
                }
                Spacer(minLength: 0)
                Text(relativeAge(snap.updatedTs)).font(.caption2).foregroundStyle(.tertiary)
            }
            .padding()
            .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
        } else {
            placeholder
        }
    }

    var placeholder: some View {
        VStack(spacing: 6) {
            Image(systemName: "fuelpump").font(.title2).foregroundStyle(.secondary)
            Text("Open Pitstop").font(.caption).foregroundStyle(.secondary)
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
    }
}

// MARK: - Widget

struct FuelRangeWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "PitstopFuelRange", provider: Provider()) { entry in
            FuelRangeView(snap: entry.snapshot)
                .containerBackground(.fill.tertiary, for: .widget)
        }
        .configurationDisplayName("Fuel & range")
        .description("Your car's fuel level and estimated range.")
        .supportedFamilies([.systemSmall, .accessoryCircular, .accessoryRectangular])
    }
}

@main
struct PitstopWidgets: WidgetBundle {
    var body: some Widget {
        FuelRangeWidget()
        OverviewWidget()
        ParkedWidget()
        NextDueWidget()
        if #available(iOS 16.2, *) {
            DriveLiveActivity()
        }
    }
}
