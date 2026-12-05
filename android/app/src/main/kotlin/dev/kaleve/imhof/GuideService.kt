package dev.kaleve.imhof

import android.annotation.SuppressLint
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.os.IBinder
import android.os.PowerManager

/** Keeps the app alive and the processor awake while it guides. The guiding itself happens in the page. */
class GuideService : Service() {
    private var lock: PowerManager.WakeLock? = null

    override fun onBind(i: Intent?): IBinder? = null

    @SuppressLint("WakelockTimeout") // released when guiding ends; a drive has no upper limit
    override fun onStartCommand(i: Intent?, flags: Int, id: Int): Int {
        val text = i?.getStringExtra("text") ?: run { stopSelf(); return START_NOT_STICKY }
        active = true
        startForeground(1, note(this, text), ServiceInfo.FOREGROUND_SERVICE_TYPE_LOCATION)
        if (lock == null) lock = getSystemService(PowerManager::class.java).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "imhof:guide").apply { acquire() }
        return START_NOT_STICKY
    }

    override fun onDestroy() { active = false; lock?.release(); lock = null; super.onDestroy() }

    // swiped away from the recent apps: the page is gone, so there is nothing left to guide
    override fun onTaskRemoved(i: Intent?) { stopSelf() }

    companion object {
        /** The notification belongs to the service: updating it after the service is gone, or when it never started, would leave one nothing removes. */
        @Volatile private var active = false
        private const val CH = "guide"
        private fun note(c: Context, text: String): Notification {
            c.getSystemService(NotificationManager::class.java).createNotificationChannel(NotificationChannel(CH, c.getString(R.string.channel_navigation), NotificationManager.IMPORTANCE_LOW))
            val open = PendingIntent.getActivity(c, 0, Intent(c, MainActivity::class.java), PendingIntent.FLAG_IMMUTABLE)
            return Notification.Builder(c, CH).setSmallIcon(R.drawable.ic_stat).setContentTitle(text).setContentIntent(open).setOngoing(true).setOnlyAlertOnce(true)
                .setCategory(Notification.CATEGORY_NAVIGATION).setVisibility(Notification.VISIBILITY_PUBLIC).setForegroundServiceBehavior(Notification.FOREGROUND_SERVICE_IMMEDIATE).build()
        }
        fun start(c: Context, text: String) { c.startForegroundService(Intent(c, GuideService::class.java).putExtra("text", text)) }
        fun update(c: Context, text: String) { if (!active) return; c.getSystemService(NotificationManager::class.java).notify(1, note(c, text)) }
        fun stop(c: Context) { c.stopService(Intent(c, GuideService::class.java)) }
    }
}
