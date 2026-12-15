package vn.heroictravel.zaloreply;

import android.app.Notification;
import android.app.PendingIntent;
import android.app.RemoteInput;
import android.content.Intent;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.service.notification.NotificationListenerService;
import android.service.notification.StatusBarNotification;

import java.util.HashMap;
import java.util.Map;

/**
 * Watches Zalo message notifications. If a chat stays unanswered (its notification
 * is still showing) for the configured delay, sends one canned reply through the
 * notification's own "Reply" action — the same mechanism smartwatches use.
 *
 * Only reacts to messages someone sent to the owner; it never starts conversations.
 * Each chat gets at most one auto-reply per cooldown window.
 */
public class ZaloReplyService extends NotificationListenerService {

    /** Grace period before treating a removed notification as "owner read it". */
    private static final long REMOVAL_GRACE_MS = 4_000L;

    private static final class Pending {
        final String conversation;
        final String title;
        Notification.Action action;
        final Runnable fire;

        Pending(String conversation, String title, Notification.Action action, Runnable fire) {
            this.conversation = conversation;
            this.title = title;
            this.action = action;
            this.fire = fire;
        }
    }

    private final Handler handler = new Handler(Looper.getMainLooper());
    private final Map<String, Pending> pending = new HashMap<>();
    private Prefs prefs;

    @Override
    public void onCreate() {
        super.onCreate();
        prefs = new Prefs(this);
    }

    @Override
    public void onListenerDisconnected() {
        for (Pending p : pending.values()) handler.removeCallbacks(p.fire);
        pending.clear();
        super.onListenerDisconnected();
    }

    @Override
    public void onNotificationPosted(StatusBarNotification sbn) {
        if (!Prefs.ZALO_PACKAGE.equals(sbn.getPackageName()) || !prefs.enabled()) return;

        Notification n = sbn.getNotification();
        if ((n.flags & Notification.FLAG_GROUP_SUMMARY) != 0) return;

        Bundle extras = n.extras;
        if (prefs.skipGroups() && extras.getBoolean(Notification.EXTRA_IS_GROUP_CONVERSATION, false)) {
            return;
        }

        Notification.Action reply = findReplyAction(n);
        if (reply == null) return; // calls, system notices, etc. have no reply box

        String conversation = conversationKey(sbn);
        String title = String.valueOf(extras.getCharSequence(Notification.EXTRA_TITLE, "Khách"));
        long now = System.currentTimeMillis();
        if (prefs.inCooldown(conversation, now)) return;

        Pending existing = pending.get(conversation);
        if (existing != null) {
            // New message in a chat that is already waiting: keep the original timer,
            // just use the freshest reply action.
            existing.action = reply;
            return;
        }

        Runnable fire = () -> sendReply(conversation);
        pending.put(conversation, new Pending(conversation, title, reply, fire));
        handler.postDelayed(fire, prefs.delayMinutes() * 60_000L);
    }

    @Override
    public void onNotificationRemoved(StatusBarNotification sbn) {
        if (!Prefs.ZALO_PACKAGE.equals(sbn.getPackageName())) return;
        final String conversation = conversationKey(sbn);
        if (!pending.containsKey(conversation)) return;
        // Zalo sometimes cancels and re-posts a chat's notification on each new message.
        // Only cancel the timer if the chat is really gone (owner opened or answered it).
        handler.postDelayed(() -> {
            if (!isConversationStillShowing(conversation)) {
                Pending p = pending.remove(conversation);
                if (p != null) handler.removeCallbacks(p.fire);
            }
        }, REMOVAL_GRACE_MS);
    }

    private void sendReply(String conversation) {
        Pending p = pending.remove(conversation);
        if (p == null || !prefs.enabled()) return;
        long now = System.currentTimeMillis();
        if (prefs.inCooldown(conversation, now)) return;
        if (!isConversationStillShowing(conversation)) return; // owner already handled it

        RemoteInput[] inputs = p.action.getRemoteInputs();
        if (inputs == null || inputs.length == 0) return;

        String message = prefs.message();
        Intent intent = new Intent();
        Bundle results = new Bundle();
        for (RemoteInput input : inputs) {
            results.putCharSequence(input.getResultKey(), message);
        }
        RemoteInput.addResultsToIntent(inputs, intent, results);
        try {
            p.action.actionIntent.send(this, 0, intent);
            prefs.markReplied(conversation, now);
            prefs.log("Đã tự trả lời: " + p.title);
        } catch (PendingIntent.CanceledException e) {
            prefs.log("Không gửi được cho " + p.title + " (thông báo đã hết hạn)");
        }
    }

    private boolean isConversationStillShowing(String conversation) {
        StatusBarNotification[] active;
        try {
            active = getActiveNotifications();
        } catch (RuntimeException e) {
            return false;
        }
        if (active == null) return false;
        for (StatusBarNotification s : active) {
            if (Prefs.ZALO_PACKAGE.equals(s.getPackageName())
                    && conversation.equals(conversationKey(s))
                    && findReplyAction(s.getNotification()) != null) {
                return true;
            }
        }
        return false;
    }

    private static Notification.Action findReplyAction(Notification n) {
        Notification.Action found = pickReply(n.actions);
        if (found != null) return found;
        // Some apps only expose the reply action to wearables.
        Notification.WearableExtender wearable = new Notification.WearableExtender(n);
        return pickReply(wearable.getActions().toArray(new Notification.Action[0]));
    }

    private static Notification.Action pickReply(Notification.Action[] actions) {
        if (actions == null) return null;
        for (Notification.Action a : actions) {
            RemoteInput[] inputs = a.getRemoteInputs();
            if (inputs == null) continue;
            for (RemoteInput input : inputs) {
                if (input.getAllowFreeFormInput()) return a;
            }
        }
        return null;
    }

    /** Stable id for one chat: the shortcut id when Zalo provides one, else the sender name. */
    private static String conversationKey(StatusBarNotification sbn) {
        Notification n = sbn.getNotification();
        String shortcut = n.getShortcutId();
        if (shortcut != null && !shortcut.isEmpty()) return "s:" + shortcut;
        CharSequence conv = n.extras.getCharSequence(Notification.EXTRA_CONVERSATION_TITLE);
        if (conv != null && conv.length() > 0) return "c:" + conv;
        CharSequence title = n.extras.getCharSequence(Notification.EXTRA_TITLE);
        return "t:" + (title == null ? sbn.getKey() : title);
    }
}
