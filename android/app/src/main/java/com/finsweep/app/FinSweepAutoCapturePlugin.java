package com.finsweep.app;

import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.provider.Settings;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.lang.ref.WeakReference;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

@CapacitorPlugin(name = "FinSweepAutoCapture")
public class FinSweepAutoCapturePlugin extends Plugin {
    private static WeakReference<FinSweepAutoCapturePlugin> instanceRef;

    @Override
    public void load() {
        super.load();
        instanceRef = new WeakReference<>(this);
    }

    @Override
    protected void handleOnDestroy() {
        super.handleOnDestroy();
        if (instanceRef != null && instanceRef.get() == this) {
            instanceRef.clear();
        }
    }

    static boolean emitIfActive(String text, String packageName, long timestamp) {
        if (instanceRef == null) return false;
        FinSweepAutoCapturePlugin plugin = instanceRef.get();
        if (plugin == null) return false;

        JSObject data = new JSObject();
        data.put("text", text);
        data.put("packageName", packageName);
        data.put("timestamp", timestamp);
        plugin.notifyListeners("paymentNotification", data, true);
        return true;
    }

    @PluginMethod
    public void getPermissionStatus(PluginCall call) {
        Context ctx = getContext();
        String enabled = Settings.Secure.getString(
            ctx.getContentResolver(),
            "enabled_notification_listeners"
        );
        boolean granted = enabled != null && enabled.contains(ctx.getPackageName());

        JSObject ret = new JSObject();
        ret.put("granted", granted);
        call.resolve(ret);
    }

    @PluginMethod
    public void openNotificationSettings(PluginCall call) {
        Intent intent = new Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS);
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        getContext().startActivity(intent);
        call.resolve();
    }

    @PluginMethod
    public void drainPendingNotifications(PluginCall call) {
        SharedPreferences prefs = getContext().getSharedPreferences(
            FinSweepNotificationListener.PREFS_NAME,
            Context.MODE_PRIVATE
        );
        String raw = prefs.getString(FinSweepNotificationListener.KEY_PENDING, "[]");
        prefs.edit().putString(FinSweepNotificationListener.KEY_PENDING, "[]").apply();

        JSArray items = new JSArray();
        try {
            JSONArray parsed = new JSONArray(raw);
            for (int i = 0; i < parsed.length(); i++) {
                JSONObject obj = parsed.optJSONObject(i);
                if (obj != null) {
                    JSObject item = new JSObject();
                    item.put("text", obj.optString("text", ""));
                    item.put("packageName", obj.optString("packageName", ""));
                    item.put("timestamp", obj.optLong("timestamp", System.currentTimeMillis()));
                    items.put(item);
                }
            }
        } catch (JSONException ignored) {
            // Return empty array if corrupted
        }

        JSObject ret = new JSObject();
        ret.put("items", items);
        call.resolve(ret);
    }
}
