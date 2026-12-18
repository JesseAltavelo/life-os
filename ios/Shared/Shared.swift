import ActivityKit
import Foundation

/// Live Activity shown on the lock screen and in the Dynamic Island.
struct LifeOSActivity: ActivityAttributes {
    public struct ContentState: Codable, Hashable {
        var title: String
        var subtitle: String
        var start: Date
        var end: Date
        var next: String = ""
        var info: String = ""
    }
    /// "rest", "step" or "focus"
    var kind: String
}

enum Shared {
    /// SideStore rewrites the group id when it re-signs and records it in ALTAppGroups.
    static let group: String = (Bundle.main.object(forInfoDictionaryKey: "ALTAppGroups") as? [String])?.first ?? "group.com.jroque.lifeos"
    static var defaults: UserDefaults? { UserDefaults(suiteName: group) }
}

/// One calendar event for the calendar widget. `r` is the Life OS route to open.
struct CalEvent: Codable, Hashable {
    var t: String
    var s: Date
    var e: Date
    var h: Double
    var l: Bool
    var r: String
    var a: Bool? = nil   // all-day item (Google all-day event or a to-do without a time)
    var allDay: Bool { a ?? false }
}

/// Order for the widgets: an event happening now or starting within the hour comes first,
/// then today's all-day items, then the rest by start time.
func widgetOrder(_ evs: [CalEvent], at now: Date) -> [CalEvent] {
    let live = evs.filter { $0.e > now }
    let soon = now.addingTimeInterval(3600)
    let hot = live.filter { !$0.allDay && $0.s <= soon }
    let day = live.filter { $0.allDay && $0.s <= now }
    let rest = live.filter { !hot.contains($0) && !day.contains($0) }
    return hot.sorted { $0.s < $1.s } + day + rest.sorted { $0.s < $1.s }
}

/// A daily target that is not done yet, most at risk first. p = progress 0...1.
struct RiskItem: Codable, Hashable {
    var n: String
    var v: String
    var p: Double
}

/// Today's numbers, sent by the web app and shown in the widgets.
struct TodaySummary: Codable {
    var focusMin: Int
    var focusGoal: Int
    var steps: Int
    var stepsT: Int
    var water: Int
    var waterT: Int
    var kcal: Int
    var kcalT: Int
    var streak: Int
    var city: String
    var updated: Date
    var events: [CalEvent]? = nil
    var risk: [RiskItem]? = nil
    var qa: [QuickItem]? = nil

    static let sample = TodaySummary(focusMin: 80, focusGoal: 180, steps: 6200, stepsT: 10000,
                                     water: 1500, waterT: 2500, kcal: 1900, kcalT: 3300,
                                     streak: 3, city: "Amsterdam", updated: .now)

    static func load() -> TodaySummary? {
        guard let data = Shared.defaults?.data(forKey: "today") else { return nil }
        return try? JSONDecoder().decode(TodaySummary.self, from: data)
    }

    func save() {
        if let data = try? JSONEncoder().encode(self) { Shared.defaults?.set(data, forKey: "today") }
    }
}

/// One quick-add button. k = "water" (adds v ml straight from the widget) or a page
/// the app opens ("diet", "focus", "train", "todo"). Sent by the web app, so buttons change without a reinstall.
struct QuickItem: Codable, Hashable {
    var n: String
    var i: String
    var k: String
    var v: Int = 0
    var h: Double = 215

    static let defaults = [QuickItem(n: "Diet", i: "bolt.heart.fill", k: "diet", h: 25),
                           QuickItem(n: "Focus", i: "airplane", k: "focus", h: 225),
                           QuickItem(n: "Train", i: "dumbbell.fill", k: "train", h: 150),
                           QuickItem(n: "To-do", i: "checklist", k: "todo", h: 350)]
}

/// Water added from the widget while the app was closed. The app hands it to the web app when it opens.
/// Step counts handed over by the "Set steps" Shortcuts action, waiting for the web app. Keeps the highest count per day.
enum PendingSteps {
    static func set(_ day: String, _ n: Int) {
        let d = Shared.defaults
        var q = (d?.dictionary(forKey: "pendingSteps") as? [String: Int]) ?? [:]
        q[day] = max(q[day] ?? 0, n)
        d?.set(q, forKey: "pendingSteps")
    }
    static func take() -> [String: Int] {
        let d = Shared.defaults
        let q = (d?.dictionary(forKey: "pendingSteps") as? [String: Int]) ?? [:]
        d?.removeObject(forKey: "pendingSteps")
        return q
    }
}

/// Health values from the "Send health data" Shortcuts action, per day, waiting for the web app.
enum PendingHealth {
    static func merge(_ day: String, _ v: [String: Any]) {
        let d = Shared.defaults
        var q = (d?.dictionary(forKey: "pendingHealth") as? [String: [String: Any]]) ?? [:]
        q[day] = (q[day] ?? [:]).merging(v) { _, new in new }
        d?.set(q, forKey: "pendingHealth")
    }
    static func take() -> [String: [String: Any]] {
        let d = Shared.defaults
        let q = (d?.dictionary(forKey: "pendingHealth") as? [String: [String: Any]]) ?? [:]
        d?.removeObject(forKey: "pendingHealth")
        return q
    }
}

enum PendingWater {
    static func day(_ d: Date = .now) -> String {
        let f = DateFormatter(); f.locale = Locale(identifier: "en_US_POSIX"); f.dateFormat = "yyyy-MM-dd"; return f.string(from: d)
    }
    static func add(_ ml: Int) {
        let d = Shared.defaults
        var q = (d?.array(forKey: "pendingWater") as? [[String: Any]]) ?? []
        q.append(["d": day(), "ml": ml, "id": UUID().uuidString])
        d?.set(q, forKey: "pendingWater")
    }
    static func take() -> [[String: Any]] {
        let d = Shared.defaults
        let q = (d?.array(forKey: "pendingWater") as? [[String: Any]]) ?? []
        d?.removeObject(forKey: "pendingWater")
        return q
    }
}
