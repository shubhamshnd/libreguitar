import SwiftUI

extension Color {
    init(_ hex: UInt32) { self.init(.sRGB, red: Double(hex >> 16 & 255) / 255, green: Double(hex >> 8 & 255) / 255, blue: Double(hex & 255) / 255, opacity: 1) }
}

struct StreakView: View {
    enum Size { case small, medium, large }
    let streak: Streak
    let size: Size
    @Environment(\.colorScheme) private var scheme

    static func paper(_ s: ColorScheme) -> Color { s == .dark ? Color(0x14272E) : Color(0xF8F2E8) }
    private var ink: Color { scheme == .dark ? Color(0xF7F3E9) : Color(0x14272E) }
    private var soft: Color { scheme == .dark ? Color(0xA9BCC4) : Color(0x4A5A63) }
    private let orange = Color(0xEB9147), onOrange = Color(0x14272E)

    var body: some View {
        switch size {
        case .small:
            VStack(alignment: .leading, spacing: 0) { summary; Spacer(minLength: 4); letters; GeometryReader { row(streak.week, min(20, $0.size.width / 7 - 1)) }.frame(height: 20) }
        case .medium:
            HStack(spacing: 14) { summary.frame(width: 104, alignment: .leading).frame(maxHeight: .infinity, alignment: .topLeading); month(19, 1) }
        case .large:
            VStack(alignment: .leading, spacing: 10) { summary; month(38, 3) }
        }
    }

    private var summary: some View {
        VStack(alignment: .leading, spacing: 0) {
            HStack(alignment: .firstTextBaseline, spacing: 5) {
                Text("\(streak.length)").font(.system(size: 40, weight: .heavy, design: .rounded)).minimumScaleFactor(0.6)
                Text(streak.length == 1 ? "day" : "days").font(.system(size: 15, weight: .semibold, design: .rounded))
            }.lineLimit(1).foregroundStyle(ink)
            Text(streak.nudge).font(.system(size: 12, weight: .medium)).foregroundStyle(soft).fixedSize(horizontal: false, vertical: true)
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("\(streak.length) day practice streak. \(streak.nudge)")
    }
    /// Six-week months and small phones get smaller circles, so the calendar always fits.
    private func month(_ largest: CGFloat, _ gap: CGFloat) -> some View {
        VStack(spacing: gap) {
            Text(streak.monthName).font(.system(size: size == .large ? 15 : 11, weight: .semibold)).foregroundStyle(ink).frame(maxWidth: .infinity, alignment: .leading)
            letters
            GeometryReader { box in
                let weeks = streak.month, dot = min(largest, box.size.width / 7 - 1, box.size.height / CGFloat(weeks.count) - gap)
                VStack(spacing: gap) { ForEach(Array(weeks.enumerated()), id: \.offset) { row($0.element, dot) } }
            }
        }
    }
    private var letters: some View {
        HStack(spacing: 0) { ForEach(Array(streak.weekdayLetters.enumerated()), id: \.offset) { Text($0.element).font(.system(size: size == .large ? 12 : 9, weight: .medium)).foregroundStyle(soft).frame(maxWidth: .infinity) } }
            .accessibilityHidden(true)
    }
    private func row(_ days: [Date?], _ dot: CGFloat) -> some View {
        HStack(spacing: 0) { ForEach(Array(days.enumerated()), id: \.offset) { cell($0.element, dot).frame(maxWidth: .infinity) } }
    }
    @ViewBuilder private func cell(_ day: Date?, _ dot: CGFloat) -> some View {
        if let day {
            let on = streak.didPlay(day)
            Text("\(streak.calendar.component(.day, from: day))")
                .font(.system(size: dot * 0.52, weight: on || streak.isToday(day) ? .bold : .regular)).monospacedDigit()
                .foregroundStyle(on ? onOrange : day > streak.today ? soft.opacity(0.75) : ink)
                .frame(width: dot, height: dot)
                .background { if on { Circle().fill(orange) } }
                .overlay { if streak.isToday(day) { Circle().strokeBorder(ink, lineWidth: 1.5) } }
                .accessibilityLabel(day.formatted(date: .long, time: .omitted) + (on ? ", played" : ""))
        } else { Color.clear.frame(width: dot, height: dot) }
    }
}
