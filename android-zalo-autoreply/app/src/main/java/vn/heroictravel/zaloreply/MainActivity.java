package vn.heroictravel.zaloreply;

import android.app.Activity;
import android.content.ComponentName;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.os.Bundle;
import android.os.PowerManager;
import android.provider.Settings;
import android.service.notification.NotificationListenerService;
import android.text.TextUtils;
import android.widget.Button;
import android.widget.CheckBox;
import android.widget.EditText;
import android.widget.Switch;
import android.widget.TextView;
import android.widget.Toast;

public class MainActivity extends Activity {

    private Prefs prefs;
    private TextView permissionStatus;
    private Switch enabledSwitch;
    private EditText messageInput;
    private EditText delayInput;
    private EditText cooldownInput;
    private CheckBox skipGroupsCheck;
    private TextView logText;
    private boolean updatingSwitch;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        setContentView(R.layout.activity_main);
        prefs = new Prefs(this);

        permissionStatus = findViewById(R.id.permissionStatus);
        enabledSwitch = findViewById(R.id.enabledSwitch);
        messageInput = findViewById(R.id.messageInput);
        delayInput = findViewById(R.id.delayInput);
        cooldownInput = findViewById(R.id.cooldownInput);
        skipGroupsCheck = findViewById(R.id.skipGroupsCheck);
        logText = findViewById(R.id.logText);

        messageInput.setText(prefs.message());
        delayInput.setText(String.valueOf(prefs.delayMinutes()));
        cooldownInput.setText(String.valueOf(prefs.cooldownHours()));
        skipGroupsCheck.setChecked(prefs.skipGroups());
        enabledSwitch.setChecked(prefs.enabled());

        ((Button) findViewById(R.id.grantButton)).setOnClickListener(v ->
                startActivity(new Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS)));

        ((Button) findViewById(R.id.batteryButton)).setOnClickListener(v -> {
            try {
                startActivity(new Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS));
            } catch (Exception e) {
                startActivity(new Intent(Settings.ACTION_SETTINGS));
            }
        });

        enabledSwitch.setOnCheckedChangeListener((b, checked) -> {
            if (updatingSwitch) return;
            if (checked && !hasListenerAccess()) {
                setSwitchQuietly(false);
                Toast.makeText(this, "Cấp quyền đọc thông báo trước (nút số 1)", Toast.LENGTH_LONG).show();
                return;
            }
            save();
            prefs.setEnabled(checked);
            Toast.makeText(this, checked ? "Đã bật tự trả lời" : "Đã tắt tự trả lời", Toast.LENGTH_SHORT).show();
        });

        ((Button) findViewById(R.id.saveButton)).setOnClickListener(v -> {
            save();
            Toast.makeText(this, "Đã lưu", Toast.LENGTH_SHORT).show();
        });

        ((Button) findViewById(R.id.clearLogButton)).setOnClickListener(v -> {
            prefs.clearLog();
            refresh();
        });
    }

    @Override
    protected void onResume() {
        super.onResume();
        refresh();
    }

    private void save() {
        prefs.setMessage(messageInput.getText().toString().trim());
        prefs.setDelayMinutes(parseInt(delayInput.getText().toString(), 2));
        prefs.setCooldownHours(parseInt(cooldownInput.getText().toString(), 6));
        prefs.setSkipGroups(skipGroupsCheck.isChecked());
        delayInput.setText(String.valueOf(prefs.delayMinutes()));
        cooldownInput.setText(String.valueOf(prefs.cooldownHours()));
    }

    private void refresh() {
        boolean access = hasListenerAccess();
        boolean zalo = isZaloInstalled();
        if (!zalo) {
            permissionStatus.setText("Chưa thấy app Zalo trên máy.");
            permissionStatus.setBackgroundColor(0xFFFBE3DC);
        } else if (!access) {
            permissionStatus.setText("Chưa có quyền đọc thông báo — bấm nút số 1 và bật \"Zalo Tự Trả Lời\".");
            permissionStatus.setBackgroundColor(0xFFFBF1D3);
        } else {
            permissionStatus.setText(prefs.enabled() ? "Đang chạy: sẽ tự trả lời sau "
                    + prefs.delayMinutes() + " phút." : "Đã có quyền. Gạt \"Bật tự trả lời\" để bắt đầu.");
            permissionStatus.setBackgroundColor(0xFFDFF3E6);
            if (prefs.enabled()) {
                NotificationListenerService.requestRebind(new ComponentName(this, ZaloReplyService.class));
            }
        }
        if (!access && prefs.enabled()) {
            prefs.setEnabled(false);
            setSwitchQuietly(false);
        }
        String log = prefs.logText();
        logText.setText(TextUtils.isEmpty(log) ? "Chưa có tin tự trả lời nào." : log);

        PowerManager pm = (PowerManager) getSystemService(POWER_SERVICE);
        findViewById(R.id.batteryButton).setEnabled(pm == null
                || !pm.isIgnoringBatteryOptimizations(getPackageName()));
    }

    private void setSwitchQuietly(boolean value) {
        updatingSwitch = true;
        enabledSwitch.setChecked(value);
        updatingSwitch = false;
    }

    private boolean hasListenerAccess() {
        String flat = Settings.Secure.getString(getContentResolver(), "enabled_notification_listeners");
        if (flat == null) return false;
        ComponentName me = new ComponentName(this, ZaloReplyService.class);
        for (String name : flat.split(":")) {
            ComponentName cn = ComponentName.unflattenFromString(name);
            if (me.equals(cn)) return true;
        }
        return false;
    }

    private boolean isZaloInstalled() {
        try {
            getPackageManager().getPackageInfo(Prefs.ZALO_PACKAGE, 0);
            return true;
        } catch (PackageManager.NameNotFoundException e) {
            return false;
        }
    }

    private static int parseInt(String s, int fallback) {
        try {
            return Integer.parseInt(s.trim());
        } catch (NumberFormatException e) {
            return fallback;
        }
    }
}
