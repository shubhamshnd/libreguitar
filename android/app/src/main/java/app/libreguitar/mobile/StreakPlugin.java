package app.libreguitar.mobile;

import com.getcapacitor.JSArray;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.util.HashSet;
import java.util.Set;
import org.json.JSONException;

/** Lets the app pass the days you played to the home screen widget. */
@CapacitorPlugin(name = "Streak")
public class StreakPlugin extends Plugin {
    @PluginMethod
    public void update(PluginCall call) {
        try {
            JSArray days = call.getArray("days", new JSArray());
            Set<String> played = new HashSet<>(days.<String>toList());
            StreakWidget.save(getContext(), played);
            call.resolve();
        } catch (JSONException e) {
            call.reject("Could not read the days", e);
        }
    }
}
