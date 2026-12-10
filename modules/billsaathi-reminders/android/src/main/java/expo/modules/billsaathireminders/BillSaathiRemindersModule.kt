package expo.modules.billsaathireminders

import android.content.Intent
import android.net.Uri
import android.os.Build
import android.provider.Settings
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class BillSaathiRemindersModule : Module() {
  private val context get() = requireNotNull(appContext.reactContext)

  override fun definition() = ModuleDefinition {
    Name("BillSaathiReminders")
    Events("onReminderResponse")
    AsyncFunction("publish") { plan: String -> ReminderScheduler.publish(context, plan) }
    AsyncFunction("exactAllowed") { ReminderScheduler.exactAllowed(context) }
    AsyncFunction("openExactSettings") {
      if (Build.VERSION.SDK_INT >= 31) {
        context.startActivity(Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM, Uri.parse("package:" + context.packageName))
          .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
      }
    }
    AsyncFunction("pendingResponse") {
      ReminderScheduler.capture(context, appContext.currentActivity?.intent)
      ReminderScheduler.pendingResponse(context)
    }
    AsyncFunction("clearResponse") { id: String -> ReminderScheduler.clearResponse(context, id) }
    OnNewIntent { intent ->
      if (ReminderScheduler.capture(context, intent)) sendEvent("onReminderResponse")
    }
  }
}
