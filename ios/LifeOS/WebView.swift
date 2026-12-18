import SwiftUI
import WebKit
import WidgetKit
import AVFoundation
import AudioToolbox

struct WebView: UIViewRepresentable {
    let url: URL

    func makeCoordinator() -> Coordinator { Coordinator() }

    /// Set by makeUIView so deep links (lifeos://focus) can change the page.
    static weak var current: WKWebView?

    /// Sends Apple Health step totals to the page.
    static func pushSteps(_ steps: [String: Int]) {
        guard let data = try? JSONSerialization.data(withJSONObject: ["steps": steps]),
              let json = String(data: data, encoding: .utf8) else { return }
        current?.evaluateJavaScript("window.lifeosHealth&&window.lifeosHealth(\(json))")
    }
    /// True once the page has loaded; until then JS calls wait in `pending`.
    static var loaded = false
    static var pending: [String] = []
    static func run(_ js: String) {
        if loaded, let w = current { w.evaluateJavaScript(js) } else { pending.append(js) }
    }

    /// Quick-add widget button: open food, steps or focus.
    static func quick(_ k: String) {
        let safe = String(k.filter { $0.isLetter })
        run("window.lifeosQuick&&window.lifeosQuick('\(safe)')")
    }

    /// Water added from the widget while the app was closed.
    /// Steps from the Shortcuts action (works even when the app has no Health access).
    static func flushSteps() {
        let q = PendingSteps.take(), h = PendingHealth.take()
        guard !q.isEmpty || !h.isEmpty, let data = try? JSONSerialization.data(withJSONObject: ["steps": q, "hk": h]),
              let json = String(data: data, encoding: .utf8) else { return }
        run("window.lifeosHealth&&window.lifeosHealth(\(json))")
    }

    static func flushWater() {
        let q = PendingWater.take()
        guard !q.isEmpty, let data = try? JSONSerialization.data(withJSONObject: q),
              let json = String(data: data, encoding: .utf8) else { return }
        run("window.lifeosWater?window.lifeosWater(\(json)):0")
    }

    static func open(route: String) {
        let allowed = Set("abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789/_-:%.@")
        let safe = String(route.filter { allowed.contains($0) })
        guard let data = try? JSONSerialization.data(withJSONObject: ["#/" + safe]),
              let arr = String(data: data, encoding: .utf8) else { return }
        run("location.hash=\(arr)[0]")
    }

    func makeUIView(context: Context) -> WKWebView {
        let config = WKWebViewConfiguration()
        config.allowsInlineMediaPlayback = true
        config.mediaTypesRequiringUserActionForPlayback = []
        config.websiteDataStore = .default()
        // The web app posts to window.webkit.messageHandlers.lifeos
        config.userContentController.add(context.coordinator, name: "lifeos")
        // Tells the web app which native build runs it (for sounds that only newer builds have).
        let build = Bundle.main.infoDictionary?["CFBundleVersion"] as? String ?? "0"
        config.userContentController.addUserScript(WKUserScript(source: "window.LIFEOS_BUILD=\(Int(build) ?? 0);", injectionTime: .atDocumentStart, forMainFrameOnly: true))

        let web = WKWebView(frame: .zero, configuration: config)
        web.navigationDelegate = context.coordinator
        web.uiDelegate = context.coordinator
        web.scrollView.contentInsetAdjustmentBehavior = .never // the page handles safe areas itself
        web.allowsBackForwardNavigationGestures = false
        if #available(iOS 16.4, *) { web.isInspectable = true } // debug from Safari on the Mac
        web.load(URLRequest(url: url))
        WebView.current = web
        return web
    }

    func updateUIView(_ uiView: WKWebView, context: Context) {}

    final class Coordinator: NSObject, WKScriptMessageHandler, WKNavigationDelegate, WKUIDelegate {
        var previewPlayer: AVAudioPlayer?
        var dingPlayer: AVAudioPlayer?
        var observing = false

        // MARK: messages from the web app
        func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
            guard let msg = message.body as? [String: Any], let type = msg["t"] as? String else { return }
            let end = (msg["end"] as? NSNumber)?.doubleValue ?? 0
            switch type {
            case "timer":
                let label = (msg["label"] as? String) ?? ""
                let kind = (msg["kind"] as? String) ?? "rest"
                let start = (msg["start"] as? NSNumber)?.doubleValue ?? Date().timeIntervalSince1970 * 1000
                let useAlarm = (msg["alarm"] as? Bool) ?? (kind == "rest")
                if useAlarm {
                    // Rings like the Clock timer, also in silent mode
                    Alarms.shared.set(endMs: end, title: label.isEmpty ? "Time is up" : label,
                                      sound: (msg["snd"] as? String) ?? "")
                    Notifier.shared.schedule(id: "timer", endMs: 0, title: "", body: "")
                } else {
                    Alarms.shared.set(endMs: 0, title: "")
                    Notifier.shared.schedule(id: "timer", endMs: end, title: "Next step",
                                             body: label.isEmpty ? "Your timer finished." : "\(label) finished.")
                }
                Task { @MainActor in
                    Live.shared.set(slot: "timer", kind: kind, title: label.isEmpty ? "Timer" : label,
                                    subtitle: (msg["sub"] as? String) ?? "", startMs: start, endMs: end,
                                    next: (msg["next"] as? String) ?? "", info: (msg["info"] as? String) ?? "")
                }
            case "focus":
                let to = (msg["to"] as? String) ?? ""
                let from = (msg["from"] as? String) ?? ""
                let start = (msg["start"] as? NSNumber)?.doubleValue ?? 0
                Notifier.shared.schedule(id: "focus", endMs: end, title: "You landed",
                                         body: to.isEmpty ? "Your focus flight is done." : "Welcome to \(to). Open Life OS to collect your stamp.")
                Task { @MainActor in
                    Live.shared.set(slot: "focus", kind: "focus", title: "\(from) to \(to)",
                                    subtitle: "Focus flight", startMs: start, endMs: end,
                                    next: (msg["next"] as? String) ?? "", info: (msg["info"] as? String) ?? "")
                }
            case "turb":
                // Left the app mid-flight: nudge back before the grace period ends.
                Notifier.shared.schedule(id: "turb", endMs: end > 0 ? end : (msg["at"] as? NSNumber)?.doubleValue ?? 0,
                                         title: "Flight diverted",
                                         body: "You left Life OS during a flight. Only allowed apps, calls and locking the screen are free.")
            case "meal":
                // Meal break: its own Live Activity, a seatbelt warning 30 s before the end, and a "break over" ping.
                let start = (msg["start"] as? NSNumber)?.doubleValue ?? Date().timeIntervalSince1970 * 1000
                Notifier.shared.schedule(id: "seatbelt", endMs: end - 30_000, title: "Seatbelt sign on",
                                         body: "30 seconds left of your break. Head back to your seat.")
                Notifier.shared.schedule(id: "mealend", endMs: end, title: "Break over",
                                         body: "The flight continues. Back to work.")
                Task { @MainActor in
                    Live.shared.set(slot: "meal", kind: "meal", title: "Meal break",
                                    subtitle: (msg["sub"] as? String) ?? "", startMs: start, endMs: end,
                                    next: (msg["next"] as? String) ?? "", info: "Flight clock paused")
                }
            case "mealx":
                Notifier.shared.schedule(id: "seatbelt", endMs: 0, title: "", body: "")
                Notifier.shared.schedule(id: "mealend", endMs: 0, title: "", body: "")
                Task { @MainActor in Live.shared.set(slot: "meal", kind: "meal", title: "", subtitle: "", startMs: 0, endMs: 0) }
            case "turbx":
                Notifier.shared.schedule(id: "turb", endMs: 0, title: "", body: "")
            case "summary":
                if let d = msg["d"] as? [String: Any] {
                    func num(_ v: Any?) -> Double { (v as? NSNumber)?.doubleValue ?? Double((v as? String) ?? "") ?? 0 }
                    func n(_ k: String) -> Int { Int(num(d[k])) }
                    let evs: [CalEvent] = ((d["ev"] as? [[String: Any]]) ?? []).compactMap { x in
                        guard let t = x["t"] as? String else { return nil }
                        let s = num(x["s"]), e = num(x["e"])
                        guard s > 0, e > 0 else { return nil }
                        return CalEvent(t: t, s: Date(timeIntervalSince1970: s / 1000), e: Date(timeIntervalSince1970: e / 1000),
                                        h: x["h"] == nil ? 215 : num(x["h"]), l: (x["l"] as? NSNumber)?.boolValue ?? false,
                                        r: (x["r"] as? String) ?? "plan", a: (x["a"] as? NSNumber)?.boolValue ?? false)
                    }
                    TodaySummary(focusMin: n("fm"), focusGoal: n("fg"), steps: n("st"), stepsT: n("stT"),
                                 water: n("w"), waterT: n("wT"), kcal: n("k"), kcalT: n("kT"),
                                 streak: n("sk"), city: (d["city"] as? String) ?? "", updated: .now, events: evs,
                                 risk: ((d["risk"] as? [[String: Any]]) ?? []).map {
                                     RiskItem(n: ($0["n"] as? String) ?? "", v: ($0["v"] as? String) ?? "", p: num($0["p"]))
                                 },
                                 qa: ((d["qa"] as? [[String: Any]]) ?? []).compactMap {
                                     guard let n = $0["n"] as? String, let i = $0["i"] as? String, let k = $0["k"] as? String else { return nil }
                                     return QuickItem(n: n, i: i, k: k, v: Int(num($0["v"])), h: $0["h"] == nil ? 215 : num($0["h"]))
                                 }).save()
                    WidgetCenter.shared.reloadAllTimelines()
                }
            case "notify":
                if let p = msg["proxy"] as? String { Shared.defaults?.set(p, forKey: "ghProxy") }
                if let k = msg["key"] as? String { Shared.defaults?.set(k, forKey: "ghKey") }
                Notifier.shared.plan((msg["list"] as? [[String: Any]]) ?? [])
            case "ding":
                // Timer ended while the app is open: a short sound mixed over music (music only dips).
                let snd = (msg["snd"] as? String) ?? ""
                let s = AVAudioSession.sharedInstance()
                try? s.setCategory(.playback, options: [.mixWithOthers, .duckOthers])
                try? s.setActive(true)
                if let url = Bundle.main.url(forResource: snd.isEmpty ? "chime" : snd, withExtension: "caf") {
                    dingPlayer = try? AVAudioPlayer(contentsOf: url)
                    dingPlayer?.play()
                }
                DispatchQueue.main.asyncAfter(deadline: .now() + 2.5) { [weak self] in
                    self?.dingPlayer?.stop(); self?.dingPlayer = nil
                    try? s.setActive(false, options: .notifyOthersOnDeactivation)
                    try? s.setCategory(.playback, options: [.mixWithOthers])
                }
            case "preview":
                let snd = (msg["snd"] as? String) ?? ""
                if snd.isEmpty {
                    AudioServicesPlayAlertSound(1005)
                } else if let url = Bundle.main.url(forResource: snd, withExtension: "caf") {
                    try? AVAudioSession.sharedInstance().setCategory(.playback, options: [.mixWithOthers])
                    try? AVAudioSession.sharedInstance().setActive(true)
                    previewPlayer = try? AVAudioPlayer(contentsOf: url)
                    previewPlayer?.play()
                    DispatchQueue.main.asyncAfter(deadline: .now() + 3) { [weak self] in self?.previewPlayer?.stop() }
                }
            case "export":
                guard let name = msg["name"] as? String, let data = msg["data"] as? String else { return }
                let url = FileManager.default.temporaryDirectory.appendingPathComponent(name)
                try? data.write(to: url, atomically: true, encoding: .utf8)
                present(UIActivityViewController(activityItems: [url], applicationActivities: nil))
            default:
                break
            }
        }

        // MARK: page loaded: start Apple Health sync
        func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
            Health.shared.start { WebView.pushSteps($0) }
            WebView.loaded = true
            WebView.flushWater()
            WebView.flushSteps()
            let js = WebView.pending; WebView.pending = []
            js.forEach { webView.evaluateJavaScript($0) }
            if !observing {
                observing = true
                NotificationCenter.default.addObserver(forName: UIApplication.didBecomeActiveNotification,
                                                       object: nil, queue: .main) { _ in Health.shared.fetch(); WebView.flushWater(); WebView.flushSteps() }
            }
        }

        // MARK: links: app links (whatsapp://) and other sites open outside
        func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction,
                     decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
            guard let url = action.request.url else { return decisionHandler(.allow) }
            let scheme = url.scheme?.lowercased() ?? ""
            if !["http", "https", "about", "data", "blob"].contains(scheme) {
                UIApplication.shared.open(url)
                return decisionHandler(.cancel)
            }
            if action.navigationType == .linkActivated, url.host != lifeOSURL.host {
                UIApplication.shared.open(url)
                return decisionHandler(.cancel)
            }
            decisionHandler(.allow)
        }

        // target=_blank links
        func webView(_ webView: WKWebView, createWebViewWith configuration: WKWebViewConfiguration,
                     for action: WKNavigationAction, windowFeatures: WKWindowFeatures) -> WKWebView? {
            if let url = action.request.url { UIApplication.shared.open(url) }
            return nil
        }

        // MARK: alert / confirm / prompt (the web app uses all three)
        private func present(_ alert: UIViewController) {
            let scene = UIApplication.shared.connectedScenes.first as? UIWindowScene
            var top = scene?.windows.first(where: { $0.isKeyWindow })?.rootViewController
            while let next = top?.presentedViewController { top = next }
            top?.present(alert, animated: true)
        }

        func webView(_ webView: WKWebView, runJavaScriptAlertPanelWithMessage message: String,
                     initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping () -> Void) {
            let a = UIAlertController(title: nil, message: message, preferredStyle: .alert)
            a.addAction(UIAlertAction(title: "OK", style: .default) { _ in completionHandler() })
            present(a)
        }

        func webView(_ webView: WKWebView, runJavaScriptConfirmPanelWithMessage message: String,
                     initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping (Bool) -> Void) {
            let a = UIAlertController(title: nil, message: message, preferredStyle: .alert)
            a.addAction(UIAlertAction(title: "Cancel", style: .cancel) { _ in completionHandler(false) })
            a.addAction(UIAlertAction(title: "OK", style: .default) { _ in completionHandler(true) })
            present(a)
        }

        func webView(_ webView: WKWebView, runJavaScriptTextInputPanelWithPrompt prompt: String,
                     defaultText: String?, initiatedByFrame frame: WKFrameInfo,
                     completionHandler: @escaping (String?) -> Void) {
            let a = UIAlertController(title: nil, message: prompt, preferredStyle: .alert)
            a.addTextField { $0.text = defaultText }
            a.addAction(UIAlertAction(title: "Cancel", style: .cancel) { _ in completionHandler(nil) })
            a.addAction(UIAlertAction(title: "OK", style: .default) { _ in completionHandler(a.textFields?.first?.text) })
            present(a)
        }
    }
}
