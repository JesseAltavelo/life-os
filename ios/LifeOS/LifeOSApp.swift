import SwiftUI
import AVFoundation
import UserNotifications
import AppIntents

/// Shortcuts action: "Set steps". A personal automation can read steps from Apple Health
/// (Shortcuts has its own Health access) and hand them to Life OS without opening it.
struct SetStepsIntent: AppIntent {
    static var title: LocalizedStringResource = "Set steps"
    static var description = IntentDescription("Gives Life OS a step count for a day, for example today's steps from Apple Health.")
    static var openAppWhenRun = false
    @Parameter(title: "Steps") var steps: Int
    @Parameter(title: "Date") var date: Date?

    func perform() async throws -> some IntentResult {
        PendingSteps.set(PendingWater.day(date ?? .now), max(0, steps))
        await MainActor.run { WebView.flushSteps() }
        return .result()
    }
}

/// Shortcuts action: "Send health data". A personal automation reads Fitbit / Apple Health values
/// (sleep, heart, HRV ...) and hands them to Life OS. Every field is optional; empty ones are skipped.
struct SendHealthIntent: AppIntent {
    static var title: LocalizedStringResource = "Send health data"
    static var description = IntentDescription("Gives Life OS sleep, heart and recovery data for a day. Leave out what you do not have.")
    static var openAppWhenRun = false
    @Parameter(title: "Date") var date: Date?
    @Parameter(title: "Sleep minutes") var sleep: Double?
    @Parameter(title: "Deep sleep minutes") var deep: Double?
    @Parameter(title: "REM sleep minutes") var rem: Double?
    @Parameter(title: "Light sleep minutes") var light: Double?
    @Parameter(title: "Awake minutes") var awake: Double?
    @Parameter(title: "Bedtime") var bed: Date?
    @Parameter(title: "Wake time") var wake: Date?
    @Parameter(title: "Resting heart rate") var rhr: Double?
    @Parameter(title: "HRV (ms)") var hrv: Double?
    @Parameter(title: "Blood oxygen (%)") var spo2: Double?
    @Parameter(title: "Breathing rate") var resp: Double?
    @Parameter(title: "Skin temperature change") var temp: Double?
    @Parameter(title: "Active energy (kcal)") var kcal: Double?
    @Parameter(title: "Exercise minutes") var ex: Double?
    @Parameter(title: "Steps") var steps: Double?
    @Parameter(title: "Sleep samples", description: "One per line: stage | start | end") var sleepList: String?
    @Parameter(title: "Readiness score (Google)") var gready: Double?
    @Parameter(title: "Sleep score (Google)") var gsleep: Double?
    @Parameter(title: "Workouts", description: "One per line: name, minutes, kcal") var workouts: String?

    func perform() async throws -> some IntentResult {
        var v: [String: Any] = [:]
        let nums: [(String, Double?)] = [("sl", sleep), ("dp", deep), ("rm", rem), ("li", light), ("aw", awake),
                                         ("rhr", rhr), ("hrv", hrv), ("o2", spo2), ("br", resp), ("tp", temp),
                                         ("kc", kcal), ("ex", ex), ("rd", gready), ("gs", gsleep)]
        for (k, x) in nums { if let x, x.isFinite { v[k] = x } }
        if let bed { v["bed"] = bed.timeIntervalSince1970 * 1000 }
        if let wake { v["wk"] = wake.timeIntervalSince1970 * 1000 }
        let day = PendingWater.day(date ?? .now)
        if let steps, steps > 0 { PendingSteps.set(day, Int(steps)) }
        if let sleepList, !sleepList.isEmpty { v["sx"] = String(sleepList.prefix(20000)) }
        if let workouts, !workouts.isEmpty { v["wo"] = String(workouts.prefix(4000)) }
        if !v.isEmpty { PendingHealth.merge(day, v) }
        await MainActor.run { WebView.flushSteps() }
        return .result()
    }
}

/// Native shell around the Life OS web app.
/// The web app runs unchanged inside a WKWebView; it sends small messages
/// (timer started, flight took off) that this shell turns into local
/// notifications, and later Live Activities and widget data.
let lifeOSURL = URL(string: "https://jessealtavelo.github.io/life-os/")!

@main
struct LifeOSApp: App {
    @UIApplicationDelegateAdaptor(AppDelegate.self) var delegate

    var body: some Scene {
        WindowGroup {
            WebView(url: lifeOSURL)
                .ignoresSafeArea()
                .onOpenURL { url in
                    if url.host == "quick", let k = URLComponents(url: url, resolvingAgainstBaseURL: false)?
                        .queryItems?.first(where: { $0.name == "k" })?.value {
                        WebView.quick(k)
                    } else if url.host == "open", let h = URLComponents(url: url, resolvingAgainstBaseURL: false)?
                        .queryItems?.first(where: { $0.name == "h" })?.value {
                        WebView.open(route: h)
                    } else {
                        WebView.open(route: url.host ?? "plan")
                    }
                }
        }
    }
}

final class AppDelegate: NSObject, UIApplicationDelegate, UNUserNotificationCenterDelegate {
    func application(_ application: UIApplication,
                     didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]? = nil) -> Bool {
        UNUserNotificationCenter.current().delegate = self
        AwayWatch.shared.start()
        // Flight sounds (cabin hum, chimes, seatbelt) also play when the phone is on silent.
        try? AVAudioSession.sharedInstance().setCategory(.playback, options: [.mixWithOthers])
        Notifier.shared.requestPermission()
        StandCheck.register()
        WakeCleanup.run()
        NotificationCenter.default.addObserver(forName: UIApplication.didEnterBackgroundNotification, object: nil, queue: .main) { _ in StandCheck.schedule() }
        Task { @MainActor in Live.shared.endAll() }
        return true
    }

    // Show the banner even when the app is open (the web app beeps too).
    func userNotificationCenter(_ center: UNUserNotificationCenter,
                                willPresent notification: UNNotification) async -> UNNotificationPresentationOptions {
        [.banner, .list]
    }

    // Tapped a reminder: open its page in Life OS.
    func userNotificationCenter(_ center: UNUserNotificationCenter, didReceive response: UNNotificationResponse) async {
        if let r = response.notification.request.content.userInfo["r"] as? String {
            await MainActor.run { WebView.open(route: r) }
        }
    }
}
