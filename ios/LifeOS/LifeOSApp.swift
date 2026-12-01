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
        Task { @MainActor in Live.shared.endAll() }
        return true
    }

    // Show the banner even when the app is open (the web app beeps too).
    func userNotificationCenter(_ center: UNUserNotificationCenter,
                                willPresent notification: UNNotification) async -> UNNotificationPresentationOptions {
        [.banner, .list]
    }
}
