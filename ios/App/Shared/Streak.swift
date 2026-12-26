import Foundation
import Security

/// The days someone practised, shared between the app and its widget.
struct Streak {
    var played: Set<String>
    var today: Date
    var calendar: Calendar

    init(played: Set<String>, today: Date = Date(), firstWeekday: Int = Calendar.current.firstWeekday, timeZone: TimeZone = .current) {
        self.played = played
        self.today = today
        calendar = Calendar(identifier: .gregorian) // the app writes ordinary dates, whatever calendar the phone shows
        calendar.firstWeekday = firstWeekday
        calendar.timeZone = timeZone
        calendar.locale = .current
    }

    // The app and the widget keep the days in the keychain group they share (App.entitlements). Unlike an app group, it needs no setup with Apple.
    private static let item: [CFString: Any] = [kSecClass: kSecClassGenericPassword, kSecAttrService: "streak", kSecAttrAccount: "days"]
    @discardableResult static func save(_ days: [String]) -> Bool {
        let value: [CFString: Any] = [kSecValueData: Data(days.joined(separator: ",").utf8), kSecAttrAccessible: kSecAttrAccessibleAfterFirstUnlock]
        let status = SecItemUpdate(item as CFDictionary, value as CFDictionary)
        return (status == errSecItemNotFound ? SecItemAdd(item.merging(value) { $1 } as CFDictionary, nil) : status) == errSecSuccess
    }
    static func saved() -> [String] {
        var out: CFTypeRef?
        guard SecItemCopyMatching(item.merging([kSecReturnData: true]) { $1 } as CFDictionary, &out) == errSecSuccess, let data = out as? Data else { return [] }
        return String(decoding: data, as: UTF8.self).split(separator: ",").map(String.init)
    }
    static func load(on day: Date = Date()) -> Streak { Streak(played: Set(saved()), today: day) }

    func key(_ d: Date) -> String {
        let c = calendar.dateComponents([.year, .month, .day], from: d)
        return String(format: "%04d-%02d-%02d", c.year!, c.month!, c.day!)
    }
    func didPlay(_ d: Date) -> Bool { played.contains(key(d)) }
    func isToday(_ d: Date) -> Bool { key(d) == key(today) }
    var playedToday: Bool { didPlay(today) }

    /// Days in a row. Today is not over yet, so missing it does not break the streak.
    var length: Int {
        var d = playedToday ? today : calendar.date(byAdding: .day, value: -1, to: today)!
        var n = 0
        while didPlay(d) { n += 1; d = calendar.date(byAdding: .day, value: -1, to: d)! }
        return n
    }

    /// This month in weeks, with nil before the 1st and after the last day.
    var month: [[Date?]] {
        let first = calendar.date(from: calendar.dateComponents([.year, .month], from: today))!
        let lead = (calendar.component(.weekday, from: first) - calendar.firstWeekday + 7) % 7
        var cells: [Date?] = Array(repeating: nil, count: lead)
        for i in 0..<calendar.range(of: .day, in: .month, for: today)!.count { cells.append(calendar.date(byAdding: .day, value: i, to: first)) }
        while cells.count % 7 != 0 { cells.append(nil) }
        return stride(from: 0, to: cells.count, by: 7).map { Array(cells[$0..<$0 + 7]) }
    }
    var week: [Date] { let start = calendar.dateInterval(of: .weekOfYear, for: today)!.start; return (0..<7).map { calendar.date(byAdding: .day, value: $0, to: start)! } }
    var weekdayLetters: [String] { let s = calendar.veryShortStandaloneWeekdaySymbols, k = calendar.firstWeekday - 1; return Array(s[k...] + s[..<k]) }
    var monthName: String { let f = DateFormatter(); f.calendar = calendar; f.timeZone = calendar.timeZone; f.setLocalizedDateFormatFromTemplate("MMMM"); return f.string(from: today) }
    var nudge: String { playedToday ? "Played today" : length > 0 ? "Play today to keep it" : "Play today to start" }
}
