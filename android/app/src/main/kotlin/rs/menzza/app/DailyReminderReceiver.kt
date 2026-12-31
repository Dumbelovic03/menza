package rs.menzza.app

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

class DailyReminderReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        when (intent.action) {
            Intent.ACTION_BOOT_COMPLETED -> {
                NotificationHelper.scheduleDailyAlarm(context)
            }
            ACTION_DAILY_CHECK -> {
                NotificationHelper.runDailyChecks(context)
            }
        }
    }

    companion object {
        const val ACTION_DAILY_CHECK = "rs.menzza.app.ACTION_DAILY_CHECK"
    }
}
