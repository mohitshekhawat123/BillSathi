# Android notification reliability

## Why reminders used to stop

BillSaathi 1.3 prepared the next open bill cycle on startup or when the app returned to the foreground. Expo saved the generated notification requests. After reboot, its receiver could restore those requests from disk. It had no bill rules to compute a missing cycle. The 90-day list also ran out for date-specific overdue reminders and some repeating notes.

| Time without opening the app | What BillSaathi 1.3 scheduled |
| --- | --- |
| 30 days | The one prepared cycle of a typical monthly bill could already have passed. |
| 60 days | Later monthly cycles could be missing even while a separately scheduled daily overdue reminder continued. |
| 90 days | Date-specific overdue and repeat reminders could run out. An already scheduled daily repeat, a compatible calendar repeat or a later one-time note could still fire. |
| Reboot, time-zone change or force-stop | Reboot restored saved requests. Dated reminders kept the old timestamp until the app recalculated them. Android force-stop suspended delivery. |
| Battery optimization | Already scheduled alerts could still run while the app was closed. Android could delay the inexact fallback and rate-limit alarms while idle. Battery settings could not create a missing bill cycle. |

## Android scheduler in 1.4

The Android build saves a small set of reminder rules on the phone so Android can calculate each next alert while the React Native app is closed. The receiver posts every alert due at that time and schedules the next alarm. There is one pending BillSaathi scheduler alarm, with no fixed end date. After Android delays an alarm, the receiver catches up on reminders from the current local day. [Android scheduler](../modules/billsaathi-reminders/android/src/main/java/expo/modules/billsaathireminders/ReminderScheduler.kt) · [Recurrence rules](../modules/billsaathi-reminders/android/src/main/java/expo/modules/billsaathireminders/ReminderRules.kt)

| Behavior | How it works |
| --- | --- |
| Bill and prepaid reminders | The scheduler calculates each cycle and its selected offsets, including the default 3 days before, 1 day before and due day. It clamps dates like the 31st to the end of a shorter month and returns to the original day when possible. |
| Overdue and auto-pay | The oldest open overdue cycle for each bill gets a daily alert. Later cycles can still send advance alerts. Auto-pay alerts ask the user to check the payment and record it. |
| Paid, skipped and snoozed | Paid opens payment confirmation. Saving payment or skipping a bill cancels future alerts for that cycle. Snooze saves a reminder for tomorrow and removes earlier alerts for that cycle. A valid future cycle can be created when an action opens it. |
| Notes and backup | Notes can alert once or repeat daily, weekly, monthly or yearly. Backup reminders repeat weekly after the 30-day threshold. |
| Clock changes, reboot and upgrades | A receiver calculates the next alarm using the phone’s current date and local time after clock and time-zone changes, boot after the phone is first unlocked, and app replacement. The first upgrade from the older scheduler needs one launch to publish its rules and retire pending Expo alarms. |
| Permissions and battery | Exact alarm access enables on-time scheduling. The scheduler uses an inexact idle alarm if access is unavailable. Android can delay inexact alarms and rate-limit even exact alarms when the phone is idle. If Android revokes exact alarm access, open BillSaathi to re-arm reminders. Notifications and the reminder channel must be enabled. |
| Force-stop | Android cancels alarms when the app is force-stopped through system settings. Open BillSaathi to re-arm them. Leaving the app or swiping it from Recents normally allows alarms to run. Some manufacturers restrict background activity. |

Android references for delays and stopped apps. [Schedule alarms](https://developer.android.com/develop/background-work/services/alarms) · [Stopped app state](https://developer.android.com/about/versions/15/behavior-changes-all#package-stopped-state)

## Options evaluated

| Option | Assessment |
| --- | --- |
| Schedule 12 months at once | Ten monthly bills × 12 cycles × 4 reminders = 480 alarms before notes, backups, snoozes or additional daily overdue alerts. The AOSP default limit is 500 per app UID. The schedule still ends after a year. |
| Refresh with an Expo background task | Android decides when background tasks run. A refresh may arrive too late to meet a bill or note reminder time. |
| Keep one Android alarm | Chosen. One small local Expo module covers long-lived schedules and boot rescheduling without a backend, a periodic refresh or a runtime dependency. Changes to this module need a new native Android build. Expo scheduling remains available for builds without the module. |

[AOSP alarm limit](https://android.googlesource.com/platform/frameworks/base/%2B/37169d9adb45f3e88828c06ec86c6f322b90992a/apex/jobscheduler/service/java/com/android/server/alarm/AlarmManagerService.java) · [Expo background task interval](https://docs.expo.dev/versions/latest/sdk/background-task/#backgroundtaskoptions)

The app keeps bills, payments, notes and backups in their existing formats. App locks remain in Android secure storage. The scheduler stores only the information it needs to post reminders in private app storage.

## Verification

Device tests used Android 16 (API 36) emulators and synthetic data. Physical phone behavior under manufacturer battery rules still needs a pilot test.

| Check | Result |
| --- | --- |
| `npm test` | Pass. 13 tests. |
| `npm run typecheck` | Pass. TypeScript reported no errors. |
| `npm run bundle:android` | Pass. Expo exported the Android bundle. |
| Gradle `:billsaathi-reminders:testReleaseUnitTest` | Pass. 7 tests, covering later cycles, overdue alerts, snooze, paid and skipped cycles, recurring notes, time-zone arithmetic, same-day catch-up, leap dates and month-end clamping. |
| Gradle `:app:assembleRelease` | Pass. Android release APK built for ARM64 and x86-64, and its signature verified. It uses the local test key. |

### Standalone build tested on 23 December 2026

The 1.4.0 APK for ARM64 and x86-64 passed signature verification with the same local test certificate as the previous build. The 13 model tests, TypeScript check, Android export and 7 native tests passed. The current Android project exposes the native tests through `:billsaathi-reminders:testDebugUnitTest`. The device checks below used the standalone release APK on a separate Android 16 emulator with synthetic data.

- A new electricity bill retained its amount and 31 December due date after a cold start.
- A note captured a simulated camera photo and a voice recording. The exported JSON contained JPEG and M4A data. After restoring it, the photo appeared and audio playback started.
- With exact alarms allowed, a one-time note arrived during forced deep idle with no BillSaathi process running. After a reboot, both the due-today and overdue notifications arrived before the app was opened.
- Paid opened the confirmation form. The exported backup contained the saved payment and the next-day snooze from Remind Tomorrow.
- With exact alarms disabled, the emulator clock was advanced to 20 seconds before the next day's reminder and Android was forced into deep idle. The snoozed alert was observed 16 seconds after its scheduled time. The paid bill stayed clear. This single run does not establish a delivery bound on physical phones.
- The saved app PIN and a simulated fingerprint each unlocked the app after separate cold starts.

### Earlier end-to-end results

| Scenario | Result |
| --- | --- |
| Fresh install and setup | Pass. Opened 1.4.0 with empty data in a separate Android profile, added an electricity bill, allowed notifications and finished setup. The due-today, overdue, prepaid and note delivery checks used a separate synthetic backup so the alert times could be controlled. |
| Delivery with the app closed | Pass. Android posted a one-time note after leaving BillSaathi and killing its background process. |
| Reboot and deliver without opening BillSaathi | Pass. Android re-armed the alarm after boot. Due-today, overdue and prepaid-expiry notifications posted on the emulator before the app was launched. |
| Paid and Snooze from the notification shade | Pass. Paid opened the payment form and saved the amount and date. Remind Tomorrow confirmed the snooze. Both changes appeared in the backup. Advancing the emulator to the next day delivered the snoozed alert while the paid cycle stayed clear. |
| Upgrade an install containing old Khata data | Pass. Restored a synthetic Khata-era backup in 1.2.1, set a PIN and upgraded directly to 1.4.0. The old PIN unlocked the app. The exported data contained the legacy bill, paid amounts, dates, payment methods, saved preferences and the Warranty note. Both bill receipt images and the note photo and voice files matched the original bytes. A separate APK replacement test restored the pending alarm without opening BillSaathi. |
| Backup and restore photo and voice | Pass. Saved a voice recording on the emulator, shared a backup to a local QA target and checked the JPEG and M4A bytes. Imported that same file, opened the restored photo preview and started playback from the restored voice note. |
| PIN unlock | Pass. Set an app PIN during clean setup, restarted BillSaathi and unlocked it with the saved PIN. |
| Fingerprint unlock | Pass. Enrolled a simulated fingerprint in the emulator’s Android settings, confirmed activation through the system biometric prompt, then unlocked BillSaathi with the fingerprint after restarting it. |
| Time-zone and manual clock changes | Pass. Moving between Kolkata and Kathmandu shifted the pending Android alarm timestamps by 15 minutes while preserving the local reminder times. Changing the emulator clock kept the alarm at its configured local time. |
| Exact-alarm access unavailable | Partial. Android reported an inexact reminder alarm when the app lacked exact access. Delivery timing under Android idle and battery restrictions remains unverified. |
| Physical phone under manufacturer battery restrictions | Unverified. No physical Android phone was available. |
