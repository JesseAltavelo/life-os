import AlarmKit
import Foundation
import SwiftUI
import UIKit

@available(iOS 26.0, *)
struct RestMeta: AlarmMetadata {}

/// Rest-timer alarm like the Clock app's timer: rings even in silent mode.
final class Alarms {
    static let shared = Alarms()
    private var currentID: UUID?
    /// The wanted alarm. It is only scheduled while the app is in the background:
    /// in the foreground the web app plays a short sound mixed over music instead.
    private var want: (end: Double, title: String, sound: String)?

    init() {
        let nc = NotificationCenter.default
        nc.addObserver(forName: UIApplication.didEnterBackgroundNotification, object: nil, queue: .main) { [weak self] _ in
            guard let self, let w = self.want, w.end > Date().timeIntervalSince1970 * 1000 + 1500 else { return }
            let bg = UIApplication.shared.beginBackgroundTask(expirationHandler: nil)
            self.schedule(endMs: w.end, title: w.title, sound: w.sound)
            DispatchQueue.main.asyncAfter(deadline: .now() + 4) { UIApplication.shared.endBackgroundTask(bg) }
        }
        nc.addObserver(forName: UIApplication.willEnterForegroundNotification, object: nil, queue: .main) { [weak self] _ in
            guard let self, self.want != nil else { return }
            self.schedule(endMs: 0, title: "")
        }
    }

    func set(endMs: Double, title: String, sound: String = "") {
        want = endMs > 0 ? (endMs, title, sound) : nil
        if UIApplication.shared.applicationState == .active { schedule(endMs: 0, title: ""); return }
        schedule(endMs: endMs, title: title, sound: sound)
    }

    private func schedule(endMs: Double, title: String, sound: String = "") {
        guard #available(iOS 26.0, *) else { return }
        if let id = currentID { try? AlarmManager.shared.cancel(id: id); currentID = nil }
        guard endMs > 0 else { return }
        let date = Date(timeIntervalSince1970: endMs / 1000)
        guard date.timeIntervalSinceNow > 1 else { return }
        let id = UUID()
        currentID = id
        Task {
            do {
                let mgr = AlarmManager.shared
                if mgr.authorizationState == .notDetermined { _ = try await mgr.requestAuthorization() }
                guard mgr.authorizationState == .authorized, self.currentID == id else { return }
                let alert = AlarmPresentation.Alert(
                    title: LocalizedStringResource(stringLiteral: title),
                    stopButton: AlarmButton(text: "Done", textColor: .white, systemImageName: "checkmark"))
                let attrs = AlarmAttributes<RestMeta>(presentation: AlarmPresentation(alert: alert),
                                                      metadata: RestMeta(), tintColor: .blue)
                _ = try await mgr.schedule(id: id, configuration: .alarm(schedule: .fixed(date), attributes: attrs,
                                                                         sound: sound.isEmpty ? .default : .named("\(sound).caf")))
            } catch {}
        }
    }
}

/// Build 11 had a wake-up alarm (removed 4 Dec 2026). Cancel any alarms it left behind.
enum WakeCleanup {
    static func run() {
        guard #available(iOS 26.0, *) else { return }
        let ids = UserDefaults.standard.stringArray(forKey: "wakeAlarmIDs") ?? []
        guard !ids.isEmpty else { return }
        for s in ids {
            guard let id = UUID(uuidString: s) else { continue }
            try? AlarmManager.shared.stop(id: id)
            try? AlarmManager.shared.cancel(id: id)
        }
        UserDefaults.standard.removeObject(forKey: "wakeAlarmIDs")
    }
}
