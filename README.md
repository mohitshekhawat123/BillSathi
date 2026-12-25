# BillSaathi

BillSaathi is an Android-first household app for bills and notes. Its data lives in SQLite and private files on the phone. The app uses local notifications and opens payment links in the browser or UPI app.

## Optional mock bill lookup

Follow the [backend setup, API examples and onboarding checklist](backend/README.md) to run Express and PostgreSQL locally. Set `EXPO_PUBLIC_API_BASE_URL` only for an opt-in mock build. Enroll under Settings and use synthetic identifiers. The mock service supports postpaid quotes and prepaid plan previews. It cannot collect payments.

## Run on Android

Use Node.js 22.13 or later in the 22.x series, JDK 17, Android SDK Platform 37.0, and Build-Tools 37.0.0. Start your emulator from Android Studio's Device Manager or connect a phone with USB debugging enabled. Then run:

```sh
npm ci
npm run android
```

For a standalone APK, the EAS `preview` profile is configured for internal installation. From an authenticated EAS session, run `npx eas-cli build --platform android --profile preview`.

In first-run setup, add the bills you want to track, choose reminder permissions, set an optional lock and make a backup. Notifications default to 9 AM. Allow notifications and, where available, enable Alarms & reminders and unrestricted battery use for BillSaathi in Android settings.

See the [first-time user guide](BillSaathi_User_Guide.md) for help finding bill details and recording payments.

Choose **System**, **Light**, or **Dark** under **Home → Settings → Appearance**. System follows your phone’s display setting.

## Project structure

- `src/pages/` contains the tab screens, setup, and forms.
- `src/components/` contains shared controls, screen layout, and the floating footer.
- `src/icons/` holds the Lucide icon mappings.
- `src/utils/` contains the model, formatting, and bill helpers.
- `src/services/` handles SQLite, notifications, attachments, and backup.

## How the app works

- **Bills** generates bill cycles from the original due date and clamps the dates in shorter months. Paid records the actual amount and date with optional payment method and receipt. Auto-pay sends reminders while you confirm the result yourself.
- **Notes** stores text, compressed photos, and voice recordings on the phone. Reminders open the associated note when tapped.
- **Backup** shares a single JSON file with records and attachments. Version 2 backups contain bills, payment history, notes, attachments and app preferences. Restore also accepts version 1 backups and replaces the current bills and notes. Backup files contain readable household data. Keep them private. App locks stay in the phone’s secure storage.
- **Android reminders** use an on-device alarm that schedules the next reminder while BillSaathi is closed. Open the updated app once to set up the new scheduler. Allow notifications and **Alarms & reminders** for on-time delivery. Android force-stop pauses reminders until you reopen BillSaathi.

On upgrade, BillSaathi copies the retained data into a new SQLite snapshot and keeps the older snapshot for recovery. Previous Khata payments linked to bills supply the actual amounts, dates, modes and receipt references. BillSaathi keeps the current phone’s PIN and fingerprint settings during an upgrade.

See the [notification reliability review](docs/NOTIFICATION_RELIABILITY.md) and the proposed [Bharat Connect backend design](docs/BBPS_BACKEND_DESIGN.md).

## Verification

```sh
npm test
npm run typecheck
npm run bundle:android
```

After the first Android build, run the native reminder tests from the project root in PowerShell.

```powershell
.\android\gradlew.bat -p android :billsaathi-reminders:testDebugUnitTest
```

On a physical Android phone, check notification delivery while the app is closed and after a reboot. Also check camera and microphone permissions, notification actions, fingerprint unlock, and backup restore with photo and voice attachments.
