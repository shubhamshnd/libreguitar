import SwiftUI
import WidgetKit

struct StreakEntry: TimelineEntry { let date: Date; let streak: Streak }

struct StreakProvider: TimelineProvider {
    func placeholder(in context: Context) -> StreakEntry { sample }
    func getSnapshot(in context: Context, completion: @escaping (StreakEntry) -> Void) { completion(context.isPreview ? sample : StreakEntry(date: Date(), streak: .load())) }
    func getTimeline(in context: Context, completion: @escaping (Timeline<StreakEntry>) -> Void) {
        // The app refreshes the widget after you play. Here it only has to turn the page at midnight.
        let now = Date(), midnight = Calendar.current.startOfDay(for: Calendar.current.date(byAdding: .day, value: 1, to: now)!)
        completion(Timeline(entries: [StreakEntry(date: now, streak: .load(on: now)), StreakEntry(date: midnight, streak: .load(on: midnight))], policy: .after(midnight.addingTimeInterval(60))))
    }
    private var sample: StreakEntry {
        var s = Streak(played: [])
        for back in [0, 1, 2, 3, 6, 7, 9] { s.played.insert(s.key(Calendar.current.date(byAdding: .day, value: -back, to: s.today)!)) }
        return StreakEntry(date: s.today, streak: s)
    }
}

struct StreakEntryView: View {
    let entry: StreakEntry
    @Environment(\.widgetFamily) private var family
    @Environment(\.colorScheme) private var scheme
    var body: some View {
        let view = StreakView(streak: entry.streak, size: family == .systemSmall ? .small : family == .systemMedium ? .medium : .large)
        if #available(iOS 17, *) { view.containerBackground(StreakView.paper(scheme), for: .widget) } else { view.padding().background(StreakView.paper(scheme)) }
    }
}

@main
struct StreakWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "StreakWidget", provider: StreakProvider()) { StreakEntryView(entry: $0) }
            .configurationDisplayName("Practice streak")
            .description("Your streak and the days you played this month.")
            .supportedFamilies([.systemSmall, .systemMedium, .systemLarge])
    }
}
