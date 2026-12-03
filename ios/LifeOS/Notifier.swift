import Foundation
import UserNotifications
import BackgroundTasks

/// Schedules local notifications on the phone. No server, no paid account.
final class Notifier {
    static let shared = Notifier()

    func requestPermission() {
        UNUserNotificationCenter.current().requestAuthorization(options: [.alert, .sound, .badge]) { _, _ in }
    }

    /// Replaces the pending notification with this id. `endMs` is a JS timestamp
    /// (milliseconds since 1970); 0 cancels it.
    func schedule(id: String, endMs: Double, title: String, body: String) {
        let center = UNUserNotificationCenter.current()
        center.removePendingNotificationRequests(withIdentifiers: [id])
        guard endMs > 0 else { return }
        let seconds = endMs / 1000 - Date().timeIntervalSince1970
        guard seconds > 0.5 else { return }

        let content = UNMutableNotificationContent()
        content.title = title
        content.body = body
        content.sound = .default
        let trigger = UNTimeIntervalNotificationTrigger(timeInterval: seconds, repeats: false)
        center.add(UNNotificationRequest(identifier: id, content: content, trigger: trigger))
    }
    /// Replaces all planned reminders (ids "lo-...") with the list from the web app.
    /// Each item: id, at (ms since 1970), title, body, r (Life OS route opened on tap).
    func plan(_ items: [[String: Any]]) {
        let center = UNUserNotificationCenter.current()
        center.getPendingNotificationRequests { reqs in
            center.removePendingNotificationRequests(withIdentifiers: reqs.map(\.identifier).filter { $0.hasPrefix("lo-") })
            let now = Date().timeIntervalSince1970
            for x in items.prefix(55) {
                guard let id = x["id"] as? String, let at = (x["at"] as? NSNumber)?.doubleValue else { continue }
                let seconds = at / 1000 - now
                guard seconds > 1 else { continue }
                let content = UNMutableNotificationContent()
                content.title = (x["title"] as? String) ?? ""
                content.body = (x["body"] as? String) ?? ""
                content.sound = .default
                content.userInfo = ["r": (x["r"] as? String) ?? "plan"]
                center.add(UNNotificationRequest(identifier: "lo-" + id, content: content,
                                                 trigger: UNTimeIntervalNotificationTrigger(timeInterval: seconds, repeats: false)))
            }
        }
    }
}

/// Background check for the Stand reminder: iOS wakes the app now and then (it decides when).
/// If Google Health already has 250+ steps this hour, the ":50 move" reminder for this hour is removed.
enum StandCheck {
    static let id = "com.jroque.lifeos.refresh"

    static func register() {
        BGTaskScheduler.shared.register(forTaskWithIdentifier: id, using: nil) { task in
            guard let t = task as? BGAppRefreshTask else { task.setTaskCompleted(success: false); return }
            schedule()
            let work = Task { await check(); t.setTaskCompleted(success: true) }
            t.expirationHandler = { work.cancel() }
        }
    }

    static func schedule() {
        let r = BGAppRefreshTaskRequest(identifier: id)
        r.earliestBeginDate = Date(timeIntervalSinceNow: 15 * 60)
        try? BGTaskScheduler.shared.submit(r)
    }

    static func check() async {
        guard let d = Shared.defaults, let proxy = d.string(forKey: "ghProxy"), let key = d.string(forKey: "ghKey"),
              !proxy.isEmpty, !key.isEmpty,
              let url = URL(string: (proxy.hasSuffix("/") ? proxy : proxy + "/") + "gh") else { return }
        let now = Date()
        guard let start = Calendar.current.dateInterval(of: .hour, for: now)?.start else { return }
        let iso = ISO8601DateFormatter()
        let body: [String: Any] = ["path": "dataTypes/steps/dataPoints:rollUp", "method": "POST",
                                   "body": ["range": ["startTime": iso.string(from: start), "endTime": iso.string(from: now)],
                                            "windowSize": "3600s"]]
        var req = URLRequest(url: url)
        req.httpMethod = "POST"
        req.setValue(key, forHTTPHeaderField: "x-key")
        req.setValue("application/json", forHTTPHeaderField: "content-type")
        req.httpBody = try? JSONSerialization.data(withJSONObject: body)
        guard let (data, _) = try? await URLSession.shared.data(for: req),
              let j = try? JSONSerialization.jsonObject(with: data) as? [String: Any] else { return }
        var steps = 0.0
        for p in (j["rollupDataPoints"] as? [[String: Any]]) ?? [] {
            guard let s = p["steps"] as? [String: Any] else { continue }
            let k = s.keys.first(where: { $0.hasSuffix("Sum") }) ?? s.keys.first
            if let k, let v = s[k] { steps += Double("\(v)") ?? 0 }
        }
        guard steps >= 250 else { return }
        let f = DateFormatter()
        f.locale = Locale(identifier: "en_US_POSIX")
        f.dateFormat = "yyyyMMddHH"
        UNUserNotificationCenter.current().removePendingNotificationRequests(withIdentifiers: ["lo-stand-" + f.string(from: now)])
    }
}
