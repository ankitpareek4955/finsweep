package com.finsweep.app;

import android.app.Notification;
import android.content.SharedPreferences;
import android.os.Bundle;
import android.service.notification.NotificationListenerService;
import android.service.notification.StatusBarNotification;
import java.util.Locale;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * Listens for payment & bank SMS notifications (PhonePe, GPay, Slice, Paytm,
 * Amazon Pay, and Indian Bank / Messaging apps) and forwards them locally into
 * FinSweep's Real Desk. Zero network requests are ever made.
 */
public class FinSweepNotificationListener extends NotificationListenerService {
    static final String PREFS_NAME = "finsweep_autocapture";
    static final String KEY_PENDING = "pending_notifications";
    private static final int MAX_QUEUE_SIZE = 100;

    private static boolean isSupportedPackage(String pkg) {
        if (pkg == null || pkg.isEmpty()) return false;
        String lower = pkg.toLowerCase(Locale.ROOT);
        return lower.contains("phonepe")
            || lower.contains("paisa")          // Google Pay
            || lower.contains("gpay")
            || lower.contains("slice")
            || lower.contains("indwin.c3.shareapp") // Slice Android package
            || lower.contains("paytm")
            || lower.contains("amazon")
            || lower.contains("bhim")
            || lower.contains("hdfc")
            || lower.contains("icici")
            || lower.contains("sbi")
            || lower.contains("axis")
            || lower.contains("kotak")
            || lower.contains("idfc")
            || lower.contains("indusind")
            || lower.contains("pnb")
            || lower.contains("bank")
            || lower.contains("messaging")
            || lower.contains("mms")
            || lower.contains("sms");
    }

    @Override
    public void onNotificationPosted(StatusBarNotification sbn) {
        if (sbn == null) return;
        String pkg = sbn.getPackageName();
        if (!isSupportedPackage(pkg)) return;

        Notification notification = sbn.getNotification();
        if (notification == null || notification.extras == null) return;

        Bundle extras = notification.extras;
        CharSequence titleCs = extras.getCharSequence(Notification.EXTRA_TITLE);
        CharSequence textCs = extras.getCharSequence(Notification.EXTRA_TEXT);
        CharSequence bigTextCs = extras.getCharSequence(Notification.EXTRA_BIG_TEXT);

        String title = titleCs != null ? titleCs.toString().trim() : "";
        String body = bigTextCs != null && bigTextCs.length() > 0
            ? bigTextCs.toString().trim()
            : (textCs != null ? textCs.toString().trim() : "");

        String combined = (title + " " + body).trim();
        if (combined.length() < 6) return;

        long postTime = sbn.getPostTime() > 0 ? sbn.getPostTime() : System.currentTimeMillis();

        // If JS bridge is live, deliver immediately; otherwise persist locally until app opens.
        boolean delivered = FinSweepAutoCapturePlugin.emitIfActive(combined, pkg, postTime);
        if (!delivered) {
            enqueuePending(combined, pkg, postTime);
        }
    }

    private void enqueuePending(String text, String pkg, long timestamp) {
        SharedPreferences prefs = getSharedPreferences(PREFS_NAME, MODE_PRIVATE);
        String raw = prefs.getString(KEY_PENDING, "[]");
        JSONArray queue;
        try {
            queue = new JSONArray(raw);
        } catch (JSONException e) {
            queue = new JSONArray();
        }

        JSONObject item = new JSONObject();
        try {
            item.put("text", text);
            item.put("packageName", pkg);
            item.put("timestamp", timestamp);
        } catch (JSONException ignored) {
            return;
        }

        queue.put(item);

        // Trim oldest entries if queue exceeds cap
        if (queue.length() > MAX_QUEUE_SIZE) {
            JSONArray trimmed = new JSONArray();
            int start = queue.length() - MAX_QUEUE_SIZE;
            for (int i = start; i < queue.length(); i++) {
                trimmed.put(queue.opt(i));
            }
            queue = trimmed;
        }

        prefs.edit().putString(KEY_PENDING, queue.toString()).apply();
    }
}
