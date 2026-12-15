package vn.heroictravel.zaloreply;

import android.content.Context;
import android.content.SharedPreferences;

import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;

/** Settings and the small activity log, stored in SharedPreferences. */
final class Prefs {
    static final String ZALO_PACKAGE = "com.zing.zalo";

    static final String DEFAULT_MESSAGE =
            "Heroic Travel xin chào! Tài xế đang lái xe nên chưa trả lời ngay được, "
            + "sẽ phản hồi anh/chị trong ít phút. Đặt xe nhanh: https://heroictravel.com.vn "
            + "hoặc gọi 0918 870 019.";

    private static final String FILE = "settings";
    private static final String KEY_ENABLED = "enabled";
    private static final String KEY_MESSAGE = "message";
    private static final String KEY_DELAY_MIN = "delay_minutes";
    private static final String KEY_COOLDOWN_H = "cooldown_hours";
    private static final String KEY_SKIP_GROUPS = "skip_groups";
    private static final String KEY_LOG = "log";
    private static final String LAST_PREFIX = "last_";
    private static final int MAX_LOG_LINES = 40;

    private final SharedPreferences sp;

    Prefs(Context context) {
        sp = context.getApplicationContext().getSharedPreferences(FILE, Context.MODE_PRIVATE);
    }

    boolean enabled() { return sp.getBoolean(KEY_ENABLED, false); }
    void setEnabled(boolean v) { sp.edit().putBoolean(KEY_ENABLED, v).apply(); }

    String message() {
        String m = sp.getString(KEY_MESSAGE, DEFAULT_MESSAGE);
        return m == null || m.trim().isEmpty() ? DEFAULT_MESSAGE : m;
    }
    void setMessage(String v) { sp.edit().putString(KEY_MESSAGE, v).apply(); }

    int delayMinutes() { return sp.getInt(KEY_DELAY_MIN, 2); }
    void setDelayMinutes(int v) { sp.edit().putInt(KEY_DELAY_MIN, clamp(v, 1, 60)).apply(); }

    int cooldownHours() { return sp.getInt(KEY_COOLDOWN_H, 6); }
    void setCooldownHours(int v) { sp.edit().putInt(KEY_COOLDOWN_H, clamp(v, 1, 72)).apply(); }

    boolean skipGroups() { return sp.getBoolean(KEY_SKIP_GROUPS, true); }
    void setSkipGroups(boolean v) { sp.edit().putBoolean(KEY_SKIP_GROUPS, v).apply(); }

    /** True if this conversation already got an auto-reply within the cooldown window. */
    boolean inCooldown(String conversation, long now) {
        long last = sp.getLong(LAST_PREFIX + conversation, 0L);
        return last > 0 && now - last < cooldownHours() * 3_600_000L;
    }

    void markReplied(String conversation, long now) {
        sp.edit().putLong(LAST_PREFIX + conversation, now).apply();
    }

    void log(String line) {
        String stamp = new SimpleDateFormat("dd/MM HH:mm", Locale.getDefault()).format(new Date());
        String old = sp.getString(KEY_LOG, "");
        StringBuilder sb = new StringBuilder(stamp).append("  ").append(line);
        if (old != null && !old.isEmpty()) {
            String[] lines = old.split("\n");
            for (int i = 0; i < lines.length && i < MAX_LOG_LINES - 1; i++) {
                sb.append('\n').append(lines[i]);
            }
        }
        sp.edit().putString(KEY_LOG, sb.toString()).apply();
    }

    String logText() { return sp.getString(KEY_LOG, ""); }
    void clearLog() { sp.edit().remove(KEY_LOG).apply(); }

    private static int clamp(int v, int lo, int hi) { return Math.max(lo, Math.min(hi, v)); }
}
