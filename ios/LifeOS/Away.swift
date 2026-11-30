import CallKit
import Foundation
import UIKit

/// Tells the web app about things that take you out of Life OS but should not end a focus flight:
/// phone calls (CallKit) and locking the screen (SpringBoard's lock notification).
final class AwayWatch: NSObject, CXCallObserverDelegate {
    static let shared = AwayWatch()
    private let calls = CXCallObserver()
    private(set) var lockAt: Double = 0
    private(set) var callStart: Double = 0
    private(set) var callEnd: Double = 0
    private var started = false

    private static func now() -> Double { Date().timeIntervalSince1970 * 1000 }

    func start() {
        guard !started else { return }
        started = true
        calls.setDelegate(self, queue: nil)
        CFNotificationCenterAddObserver(CFNotificationCenterGetDarwinNotifyCenter(), nil,
                                        { _, _, _, _, _ in AwayWatch.shared.locked() },
                                        "com.apple.springboard.lockcomplete" as CFString, nil, .deliverImmediately)
        NotificationCenter.default.addObserver(forName: UIApplication.willEnterForegroundNotification,
                                               object: nil, queue: .main) { _ in AwayWatch.shared.report() }
    }

    func locked() {
        lockAt = AwayWatch.now()
        // A lock is not leaving: drop the "flight diverted" warning.
        Notifier.shared.schedule(id: "turb", endMs: 0, title: "", body: "")
    }

    func callObserver(_ callObserver: CXCallObserver, callChanged call: CXCall) {
        let active = calls.calls.contains { !$0.hasEnded }
        if active {
            if callStart == 0 || callEnd > 0 { callStart = AwayWatch.now(); callEnd = 0 }
            Notifier.shared.schedule(id: "turb", endMs: 0, title: "", body: "")
        } else if callStart > 0 && callEnd == 0 {
            callEnd = AwayWatch.now()
        }
    }

    func report() {
        let js = "window.lifeosAway&&window.lifeosAway({lock:\(lockAt),cs:\(callStart),ce:\(callEnd)})"
        DispatchQueue.main.async { WebView.run(js) }
    }
}
