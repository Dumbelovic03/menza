package rs.menzza.app

import android.Manifest
import android.app.AlarmManager
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import java.time.LocalDate
import java.time.YearMonth
import java.time.ZoneId
import java.time.ZonedDateTime
import java.time.format.DateTimeFormatter
import java.time.temporal.ChronoUnit

object NotificationHelper {
    private const val PREFS = "menzza_reminders_prefs"
    const val CHANNEL_ID = "menzza_reminders"

    private const val KEY_ENABLED = "enabled"
    private const val KEY_CITY_CODE = "city_code"
    private const val KEY_BREAKFAST = "breakfast"
    private const val KEY_LUNCH = "lunch"
    private const val KEY_DINNER = "dinner"
    private const val KEY_ACTIVE_MONTH = "balance_month"
    private const val KEY_EXPIRY = "expiry_date"
    private const val KEY_LAST_PURCHASE = "last_purchase_iso"
    private const val KEY_LAST_END_MONTH = "last_end_month_iso"
    private const val KEY_LAST_LOW = "last_low_sig"
    private const val KEY_LAST_EXPIRY = "last_expiry_iso"

    private const val ID_PURCHASE = 1001
    private const val ID_END_MONTH = 1002
    private const val ID_LOW_MEALS = 1005
    private const val ID_EXPIRY = 1006

    private const val ALARM_REQ_CODE = 9001
    private val BELGRADE_ZONE: ZoneId = ZoneId.of("Europe/Belgrade")
    private val DATE_FMT = DateTimeFormatter.ofPattern("dd.MM.yyyy.")

    fun ensureChannel(context: Context) {
        val manager = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        if (manager.getNotificationChannel(CHANNEL_ID) != null) return
        val channel = NotificationChannel(
            CHANNEL_ID,
            "Podsetnici za menzu",
            NotificationManager.IMPORTANCE_DEFAULT,
        ).apply {
            description = "Podsetnici za kupovinu obroka, kraj meseca, nisko stanje i istek kartice."
        }
        manager.createNotificationChannel(channel)
    }

    fun isEnabled(context: Context): Boolean =
        context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getBoolean(KEY_ENABLED, true)

    fun setEnabled(context: Context, enabled: Boolean) {
        context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
            .edit()
            .putBoolean(KEY_ENABLED, enabled)
            .apply()
        if (enabled) scheduleDailyAlarm(context) else cancelDailyAlarm(context)
    }

    fun hasPermission(context: Context): Boolean =
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            context.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED
        } else {
            NotificationManagerCompat.from(context).areNotificationsEnabled()
        }

    fun saveCardSnapshot(context: Context, card: ParsedStudentCard, today: LocalDate = LocalDate.now(BELGRADE_ZONE)) {
        context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().apply {
            putInt(KEY_CITY_CODE, card.cityCode ?: 1)
            putInt(KEY_BREAKFAST, card.meals.breakfast)
            putInt(KEY_LUNCH, card.meals.lunch)
            putInt(KEY_DINNER, card.meals.dinner)
            // card.meals is already normalized to `today`'s active month
            putString(KEY_ACTIVE_MONTH, YearMonth.from(today).toString())
            putString(KEY_EXPIRY, card.expiryDate ?: card.renewalOrExpiryDate ?: "")
            apply()
        }
    }

    fun checkLowMealsOnScan(context: Context, card: ParsedStudentCard, today: LocalDate = LocalDate.now(BELGRADE_ZONE)) {
        if (!isEnabled(context) || !hasPermission(context)) return
        val lowMessage = buildLowMealsMessage(card.meals) ?: return
        val sig = "${today}:${card.meals.breakfast}-${card.meals.lunch}-${card.meals.dinner}"
        val prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
        if (prefs.getString(KEY_LAST_LOW, null) == sig) return
        prefs.edit().putString(KEY_LAST_LOW, sig).apply()
        showNotification(context, ID_LOW_MEALS, "Nisko stanje obroka", lowMessage)
    }

    fun runDailyChecks(context: Context, today: LocalDate = LocalDate.now(BELGRADE_ZONE)) {
        if (!isEnabled(context) || !hasPermission(context)) return
        val prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
        val cityCode = prefs.getInt(KEY_CITY_CODE, 1)
        val todayIso = today.toString()

        // #1 — Purchase reminders (Belgrade)
        if (cityCode == 1 && prefs.getString(KEY_LAST_PURCHASE, null) != todayIso) {
            val purchaseMsg = buildPurchaseReminder(today)
            if (purchaseMsg != null) {
                prefs.edit().putString(KEY_LAST_PURCHASE, todayIso).apply()
                showNotification(context, ID_PURCHASE, purchaseMsg.first, purchaseMsg.second)
            }
        }

        // #2 — End-of-month unused meals reminder (Belgrade only; NS carries meals over)
        val savedYm = prefs.getString(KEY_ACTIVE_MONTH, null)
        if (cityCode == 1 && savedYm == YearMonth.from(today).toString() &&
            prefs.getString(KEY_LAST_END_MONTH, null) != todayIso
        ) {
            val meals = MealCounts(
                prefs.getInt(KEY_BREAKFAST, 0),
                prefs.getInt(KEY_LUNCH, 0),
                prefs.getInt(KEY_DINNER, 0),
            )
            val endMsg = buildEndOfMonthMessage(meals, today)
            if (endMsg != null) {
                prefs.edit().putString(KEY_LAST_END_MONTH, todayIso).apply()
                showNotification(context, ID_END_MONTH, "Obroci važe do kraja meseca", endMsg)
            }
        }

        // #6 — Card expiry / renewal reminder (14 days and 3 days before)
        val expiryStr = prefs.getString(KEY_EXPIRY, null).orEmpty()
        if (expiryStr.isNotEmpty() && prefs.getString(KEY_LAST_EXPIRY, null) != todayIso) {
            val expMsg = buildExpiryMessage(expiryStr, today)
            if (expMsg != null) {
                prefs.edit().putString(KEY_LAST_EXPIRY, todayIso).apply()
                showNotification(context, ID_EXPIRY, "Važenje studentske kartice", expMsg)
            }
        }
    }

    fun scheduleDailyAlarm(context: Context) {
        if (!isEnabled(context)) return
        runCatching {
            val alarmManager = context.getSystemService(Context.ALARM_SERVICE) as AlarmManager
            val pi = alarmPendingIntent(context)
            val nowZdt = ZonedDateTime.now(BELGRADE_ZONE)
            var next = nowZdt.withHour(9).withMinute(30).withSecond(0).withNano(0)
            if (!next.isAfter(nowZdt)) {
                next = next.plusDays(1)
            }
            alarmManager.setInexactRepeating(
                AlarmManager.RTC_WAKEUP,
                next.toInstant().toEpochMilli(),
                AlarmManager.INTERVAL_DAY,
                pi,
            )
        }
    }

    fun cancelDailyAlarm(context: Context) {
        runCatching {
            val alarmManager = context.getSystemService(Context.ALARM_SERVICE) as AlarmManager
            alarmManager.cancel(alarmPendingIntent(context))
        }
    }

    private fun alarmPendingIntent(context: Context): PendingIntent {
        val intent = Intent(context, DailyReminderReceiver::class.java).apply {
            action = DailyReminderReceiver.ACTION_DAILY_CHECK
        }
        return PendingIntent.getBroadcast(
            context,
            ALARM_REQ_CODE,
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
        )
    }

    private fun showNotification(context: Context, id: Int, title: String, text: String) {
        ensureChannel(context)
        val openIntent = Intent(context, MainActivity::class.java).apply {
            flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP
        }
        val tapPending = PendingIntent.getActivity(
            context,
            id,
            openIntent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
        )
        val notification = NotificationCompat.Builder(context, CHANNEL_ID)
            .setSmallIcon(R.drawable.ic_stat_menzza)
            .setContentTitle(title)
            .setContentText(text)
            .setStyle(NotificationCompat.BigTextStyle().bigText(text))
            .setPriority(NotificationCompat.PRIORITY_DEFAULT)
            .setAutoCancel(true)
            .setContentIntent(tapPending)
            .build()

        runCatching {
            NotificationManagerCompat.from(context).notify(id, notification)
        }
    }

    internal fun buildPurchaseReminder(today: LocalDate): Pair<String, String>? = when (today.dayOfMonth) {
        21 -> "Pojedinačna kupovina obroka" to
            "Od danas (21. u mesecu) možeš kupovati obroke i pojedinačno, ne mora po 10, 20 ili 30."
        27 -> "Kupovina obroka za sledeći mesec" to
            "Od danas (27. u mesecu) možeš kupiti obroke i za sledeći mesec na infokiosku ili blagajni."
        else -> null
    }

    internal fun buildEndOfMonthMessage(meals: MealCounts, today: LocalDate): String? {
        if (!meals.hasAny()) return null
        val daysLeft = ChronoUnit.DAYS.between(today, YearMonth.from(today).atEndOfMonth()).toInt()
        if (daysLeft !in 1..2) return null
        val summary = formatRemainingMeals(meals)
        return "Ostalo ti je još $summary — iskoristi ih do kraja meseca da ne propadnu."
    }

    internal fun buildLowMealsMessage(meals: MealCounts): String? {
        val total = meals.breakfast + meals.lunch + meals.dinner
        if (total == 0) {
            return "Nemaš više nijedan obrok na kartici — podsetnik za dopunu."
        }
        val lowParts = mutableListOf<String>()
        if (meals.breakfast == 1) lowParts.add("1 doručak")
        if (meals.lunch == 1) lowParts.add("1 ručak")
        if (meals.dinner == 1) lowParts.add("1 večera")
        if (lowParts.isEmpty()) return null
        return "Ostalo ti je malo obroka (${lowParts.joinToString(", ")}) — podsetnik za dopunu."
    }

    internal fun buildExpiryMessage(expiryStr: String, today: LocalDate): String? {
        val expiry = runCatching { LocalDate.parse(expiryStr.trim(), DATE_FMT) }.getOrNull() ?: return null
        val daysUntil = ChronoUnit.DAYS.between(today, expiry)
        return when (daysUntil) {
            14L -> "Studentska kartica važi do $expiryStr (još 2 nedelje) — podsetnik za overu ili zamenu."
            3L -> "Studentska kartica važi do $expiryStr (još 3 dana) — proveri overu ili zamenu."
            else -> null
        }
    }

    internal fun formatRemainingMeals(meals: MealCounts): String {
        val parts = mutableListOf<String>()
        if (meals.breakfast > 0) parts.add("${meals.breakfast} doručka")
        if (meals.lunch > 0) parts.add("${meals.lunch} ručka")
        if (meals.dinner > 0) parts.add("${meals.dinner} večere")
        return parts.joinToString(", ")
    }
}
