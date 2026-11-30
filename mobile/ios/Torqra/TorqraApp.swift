import SwiftUI
import FirebaseCore
import FirebaseAppCheck

@main
struct TorqraApp: App {
    init() {
        // Firebase AI Logic enforces App Check. Debug builds print a debug token to the
        // Xcode console; register it in the Firebase console. Release builds use DeviceCheck.
        #if DEBUG
        AppCheck.setAppCheckProviderFactory(AppCheckDebugProviderFactory())
        #else
        AppCheck.setAppCheckProviderFactory(DeviceCheckProviderFactory())
        #endif
        FirebaseApp.configure()
    }

    var body: some Scene {
        WindowGroup { ContentView() }
    }
}
