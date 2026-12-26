import Capacitor
import WidgetKit

class MainViewController: CAPBridgeViewController {
    override func capacitorDidLoad() { bridge?.registerPluginInstance(StreakPlugin()) }
}

/// Lets the app pass the days you played to the home screen widget.
@objc(StreakPlugin)
class StreakPlugin: CAPPlugin, CAPBridgedPlugin {
    let identifier = "StreakPlugin"
    let jsName = "Streak"
    let pluginMethods: [CAPPluginMethod] = [CAPPluginMethod(name: "update", returnType: CAPPluginReturnPromise)]

    @objc func update(_ call: CAPPluginCall) {
        guard Streak.save(call.getArray("days", String.self) ?? []) else { return call.reject("Could not save the days for the widget") }
        WidgetCenter.shared.reloadAllTimelines()
        call.resolve()
    }
}
