package expo.modules.billsaathireminders

import android.Manifest
import android.app.AlarmManager
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.util.Log
import org.json.JSONArray
import org.json.JSONObject
import java.util.TimeZone
import java.util.UUID

private const val CHANNEL = "reminders"
private const val PLAN = "plan"
private const val ARM = "arm"
private const val SENT = "sent"
private const val SECRET = "secret"
private const val RESPONSE = "response"
private const val PREFIX = "billsaathi.local."
private const val TICK = "${PREFIX}tick"
private const val TAG = "BillSaathiReminders"

internal object ReminderScheduler {
  private fun store(context: Context) = context.getSharedPreferences(TAG, Context.MODE_PRIVATE)
  private fun alarms(context: Context) = context.getSystemService(AlarmManager::class.java)
  private fun notifications(context: Context) = context.getSystemService(NotificationManager::class.java)
  private fun alarmIntent(context: Context) = PendingIntent.getBroadcast(
    context, 0, Intent(context, ReminderReceiver::class.java).setAction(TICK),
    PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT,
  )

  fun exactAllowed(context: Context) = Build.VERSION.SDK_INT < 31 || alarms(context).canScheduleExactAlarms()

  @Synchronized
  fun publish(context: Context, json: String) {
    val plan = parsePlan(json)
    val prefs = store(context)
    if (prefs.getString(PLAN, null) != json) check(prefs.edit().putString(PLAN, json).commit())
    if (!prefs.contains(SECRET)) check(prefs.edit().putString(SECRET, UUID.randomUUID().toString()).commit())
    reconcile(context, plan, deliverMissed = true)
    dismissIrrelevant(context, plan)
  }

  @Synchronized
  fun receive(context: Context, action: String?) {
    val current = store(context).getString(PLAN, null) ?: return
    // A clock-setting or zone change invalidates the previous epoch timestamp.
    val deliverMissed = action == TICK || action == Intent.ACTION_BOOT_COMPLETED || action == Intent.ACTION_MY_PACKAGE_REPLACED
    reconcile(context, parsePlan(current), deliverMissed)
  }

  private fun reconcile(context: Context, plan: ReminderPlan, deliverMissed: Boolean) {
    val prefs = store(context)
    val zone = TimeZone.getDefault()
    val now = System.currentTimeMillis()
    val armed = prefs.getLong(ARM, 0)
    val packed = JSONArray(prefs.getString(SENT, "[]"))
    val daysAgo = (Day.local(now, zone) + -30).toString()
    val sent = (0 until packed.length()).map(packed::getString)
      .filter { it.takeLast(10) >= daysAgo }.toMutableSet()

    if (deliverMissed && armed in 1..now && canPost(context)) {
      for (reminder in dueReminders(plan, armed, now, zone, sent)) {
        post(context, reminder)
        sent.add(reminder.key)
      }
    }
    val next = nextReminders(plan, now + 1, zone, sent).firstOrNull()
    val pending = alarmIntent(context)
    val alarm = alarms(context)
    if (next == null) {
      alarm.cancel(pending)
    } else {
      // Reusing the same PendingIntent replaces the previous alarm.
      try {
        if (exactAllowed(context)) alarm.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, next.whenMillis, pending)
        else alarm.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, next.whenMillis, pending)
      } catch (_: SecurityException) {
        alarm.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, next.whenMillis, pending)
      }
    }
    check(prefs.edit().putLong(ARM, next?.whenMillis ?: 0).putString(SENT, JSONArray(sent.toList().takeLast(2000)).toString()).commit())
  }

  private fun canPost(context: Context): Boolean {
    if (Build.VERSION.SDK_INT >= 33 && context.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) return false
    return notifications(context).areNotificationsEnabled()
  }

  private fun post(context: Context, reminder: Reminder) {
    val manager = notifications(context)
    val builder = if (Build.VERSION.SDK_INT >= 26) {
      manager.createNotificationChannel(NotificationChannel(CHANNEL, "Bill and note reminders", NotificationManager.IMPORTANCE_HIGH))
      Notification.Builder(context, CHANNEL)
    } else Notification.Builder(context).setPriority(Notification.PRIORITY_HIGH).setDefaults(Notification.DEFAULT_ALL)
    builder.setSmallIcon(R.drawable.billsaathi_reminder_icon)
      .setContentTitle(reminder.title).setContentText(reminder.body)
      .setStyle(Notification.BigTextStyle().bigText(reminder.body)).setAutoCancel(true)
      .setCategory(Notification.CATEGORY_REMINDER)
      .setContentIntent(actionIntent(context, reminder, "open"))
    if (reminder.kind == "bill") {
      builder.addAction(0, "Paid", actionIntent(context, reminder, "paid"))
      builder.addAction(0, "Remind Tomorrow", actionIntent(context, reminder, "snooze"))
    }
    builder.extras.putString("${PREFIX}bill", if (reminder.kind == "bill") reminder.target else null)
    // Repeat deliveries replace the previous notice for that bill cycle or note.
    manager.notify(PREFIX + reminder.kind + ":" + reminder.target, 0, builder.build())
  }

  private fun dismissIrrelevant(context: Context, plan: ReminderPlan) {
    val manager = notifications(context)
    val today = Day.local(System.currentTimeMillis(), TimeZone.getDefault())
    val bills = plan.bills.associateBy { it.id }
    for (posted in manager.activeNotifications) {
      if (posted.tag?.startsWith(PREFIX) != true) continue
      val target = posted.notification.extras.getString("${PREFIX}bill") ?: continue
      val bill = bills[target.substringBeforeLast(':')]
      val due = Day.parse(target.substringAfterLast(':'))
      val state = bill?.exceptions?.get(due)
      val dateFits = bill?.cycle?.run { date(onOrAfter(due)) == due } == true
      if (bill == null || state?.closed == true || state?.snooze?.let { it > today } == true || (!dateFits && state == null)) {
        manager.cancel(posted.tag, posted.id)
      }
    }
  }

  private fun actionIntent(context: Context, reminder: Reminder, action: String): PendingIntent {
    val payload = JSONObject().put("id", reminder.key + ":" + action).put("action", action)
      .put("kind", reminder.kind).put("target", reminder.target).toString()
    val launch = checkNotNull(context.packageManager.getLaunchIntentForPackage(context.packageName))
      .setAction("${PREFIX}open")
      .setData(Uri.Builder().scheme("billsaathi-local").authority("reminder").appendPath(reminder.key).appendPath(action).build())
      .addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_CLEAR_TOP)
      .putExtra("${PREFIX}secret", store(context).getString(SECRET, null))
      .putExtra("${PREFIX}payload", payload)
    return PendingIntent.getActivity(context, 0, launch, PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
  }

  @Synchronized
  fun capture(context: Context, intent: Intent?): Boolean {
    if (intent?.action != "${PREFIX}open") return false
    val prefs = store(context)
    val secret = prefs.getString(SECRET, null) ?: return false
    if (intent.getStringExtra("${PREFIX}secret") != secret) return false
    val payload = intent.getStringExtra("${PREFIX}payload") ?: return false
    intent.removeExtra("${PREFIX}secret")
    return prefs.edit().putString(RESPONSE, payload).commit()
  }

  fun pendingResponse(context: Context) = store(context).getString(RESPONSE, null)

  @Synchronized
  fun clearResponse(context: Context, id: String) {
    val prefs = store(context)
    val payload = prefs.getString(RESPONSE, null) ?: return
    if (JSONObject(payload).optString("id") == id) prefs.edit().remove(RESPONSE).apply()
  }
}

class ReminderReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    try {
      ReminderScheduler.receive(context, intent.action)
    } catch (error: Exception) {
      Log.e(TAG, "Could not update the reminder alarm", error)
    }
  }
}

private fun parsePlan(raw: String): ReminderPlan {
  val json = JSONObject(raw)
  require(json.getInt("version") == 1)
  fun JSONObject.date(key: String) = if (isNull(key)) null else Day.parse(getString(key))
  fun JSONArray.objects() = (0 until length()).map(::getJSONObject)
  val bills = json.getJSONArray("bills").objects().map { bill ->
    val exceptions = bill.getJSONArray("exceptions").objects().associate { row ->
      Day.parse(row.getString("due")) to ExceptionDate(row.getBoolean("closed"), row.getLong("amount"), row.date("snooze"), row.date("adjustedDue"))
    }
    val offsets = bill.getJSONArray("offsets")
    BillRule(
      bill.getString("id"), bill.getString("name"), bill.getString("kind"), bill.getLong("amount"),
      bill.getBoolean("autoPay"), Cycle(Day.parse(bill.getString("first")), bill.getInt("months"), bill.getInt("days")),
      (0 until offsets.length()).map(offsets::getInt).toSet(), exceptions,
    )
  }
  val notes = json.getJSONArray("notes").objects().map { note ->
    NoteRule(note.getString("id"), note.getString("title"), note.getString("body"),
      Day.parse(note.getString("first")), note.getInt("time"), note.getString("repeat"))
  }
  return ReminderPlan(json.getInt("time"), bills, notes, json.date("backup"))
}
