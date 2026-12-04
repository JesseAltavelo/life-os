import AlarmKit
import Foundation
import SwiftUI
import UIKit
import AppIntents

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

// MARK: - Wake-up alarm (Jesse, 4 Dec 2026)
// The web app sends the full list of alarm times. Stopping one alarm does not help:
// the next one in the chain rings 3 minutes later. Only the barcode scan in the app
// replaces the list (the web app then sends the wake-up check chain instead).

@available(iOS 26.0, *)
struct WakeMeta: AlarmMetadata {}

/// "Scan" button on the ringing alarm: opens Life OS on the scanner.
@available(iOS 26.0, *)
struct OpenWakeIntent: LiveActivityIntent {
    static var title: LocalizedStringResource = "Scan barcode"
    static var openAppWhenRun: Bool = true
    @Parameter(title: "Alarm") var alarmID: String
    init() { alarmID = "" }
    init(alarmID: String) { self.alarmID = alarmID }
    func perform() async throws -> some IntentResult {
        await MainActor.run { WebView.open(route: "wake/go") }
        return .result()
    }
}

final class WakeAlarm {
    static let shared = WakeAlarm()
    private let key = "wakeAlarmIDs"
    private var chain: Task<Void, Never>?

    /// times: JS timestamps (ms). Replaces every wake alarm planned before.
    func plan(_ times: [Double], title: String) {
        guard #available(iOS 26.0, *) else { return }
        let prev = chain
        chain = Task {
            await prev?.value
            let mgr = AlarmManager.shared
            for s in UserDefaults.standard.stringArray(forKey: key) ?? [] {
                guard let id = UUID(uuidString: s) else { continue }
                try? mgr.stop(id: id)
                try? mgr.cancel(id: id)
            }
            UserDefaults.standard.set([String](), forKey: key)
            let future = times.map { Date(timeIntervalSince1970: $0 / 1000) }.filter { $0.timeIntervalSinceNow > 2 }.sorted()
            guard !future.isEmpty else { return }
            if mgr.authorizationState == .notDetermined { _ = try? await mgr.requestAuthorization() }
            guard mgr.authorizationState == .authorized else { return }
            var ids: [String] = []
            for date in future.prefix(40) {
                let id = UUID()
                let alert = AlarmPresentation.Alert(
                    title: LocalizedStringResource(stringLiteral: title),
                    stopButton: AlarmButton(text: "Stop", textColor: .white, systemImageName: "xmark"),
                    secondaryButton: AlarmButton(text: "Scan", textColor: .white, systemImageName: "barcode.viewfinder"),
                    secondaryButtonBehavior: .custom)
                let attrs = AlarmAttributes<WakeMeta>(presentation: AlarmPresentation(alert: alert),
                                                      metadata: WakeMeta(), tintColor: .orange)
                do {
                    _ = try await mgr.schedule(id: id, configuration: .alarm(
                        schedule: .fixed(date), attributes: attrs,
                        secondaryIntent: OpenWakeIntent(alarmID: id.uuidString), sound: .default))
                    ids.append(id.uuidString)
                } catch {}
            }
            UserDefaults.standard.set(ids, forKey: key)
        }
    }
}

// MARK: - Barcode scanner (VisionKit). Sends the code to window.lifeosScan.
import VisionKit
import AVFoundation

final class Scanner: NSObject, DataScannerViewControllerDelegate {
    static let shared = Scanner()
    private weak var nav: UINavigationController?
    private var done = false

    private func send(_ code: String?) {
        let v: Any = code ?? NSNull()
        guard let d = try? JSONSerialization.data(withJSONObject: [v]), let s = String(data: d, encoding: .utf8) else { return }
        WebView.run("window.lifeosScan&&window.lifeosScan(\(s)[0])")
    }

    func start() {
        AVCaptureDevice.requestAccess(for: .video) { ok in
            DispatchQueue.main.async { ok ? self.present() : self.send(nil) }
        }
    }

    private func present() {
        guard DataScannerViewController.isSupported, DataScannerViewController.isAvailable else { send(nil); return }
        guard nav == nil, var top = UIApplication.shared.connectedScenes.compactMap({ ($0 as? UIWindowScene)?.keyWindow }).first?.rootViewController else { return }
        while let p = top.presentedViewController { top = p }
        let vc = DataScannerViewController(recognizedDataTypes: [.barcode()], qualityLevel: .balanced,
                                           recognizesMultipleItems: false, isHighFrameRateTrackingEnabled: false,
                                           isHighlightingEnabled: true)
        vc.delegate = self
        vc.title = "Scan the barcode"
        vc.navigationItem.leftBarButtonItem = UIBarButtonItem(systemItem: .cancel, primaryAction: UIAction { [weak self] _ in self?.close(nil) })
        let n = UINavigationController(rootViewController: vc)
        n.modalPresentationStyle = .fullScreen
        nav = n
        done = false
        top.present(n, animated: true) { try? vc.startScanning() }
    }

    private func close(_ code: String?) {
        guard !done else { return }
        done = true
        (nav?.viewControllers.first as? DataScannerViewController)?.stopScanning()
        nav?.dismiss(animated: true)
        nav = nil
        if let code { UINotificationFeedbackGenerator().notificationOccurred(.success); send(code) }
    }

    func dataScanner(_ dataScanner: DataScannerViewController, didAdd addedItems: [RecognizedItem], allItems: [RecognizedItem]) {
        for item in addedItems {
            if case .barcode(let b) = item, let p = b.payloadStringValue, !p.isEmpty { close(p); return }
        }
    }
}
