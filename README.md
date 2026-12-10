# BillSaathi

BillSaathi is an Android-first household app for bills, daily money, and notes. Its data lives in SQLite and private files on the phone. The app uses local notifications and opens payment links in the browser or UPI app.

## Run on Android

Use Node.js 22, JDK 17, and an Android SDK with an emulator or a USB-debugging device. Then run:

```sh
npm ci
npm run android
```

For a standalone APK, the EAS `preview` profile is configured for internal installation. From an authenticated EAS session, run `npx eas-cli build --platform android --profile preview`.

In first-run setup, enter opening balances and the bills you want to track. Notifications default to 9 AM. Allow notifications and, where available, enable Alarms & reminders and unrestricted battery use for BillSaathi in Android settings.

See the [first-time user guide](BillSaathi_User_Guide.md) for help finding bill details and recording payments.

Choose **System**, **Light**, or **Dark** under **Home → Settings → Appearance**. System follows your phone’s display setting.

## Project structure

- `src/pages/` contains the tab screens, setup, and forms.
- `src/components/` contains shared controls, screen layout, and the floating footer.
- `src/icons/` holds the Lucide icon mappings.
- `src/utils/` contains the model, formatting, and bill helpers.
- `src/services/` handles SQLite, notifications, attachments, and backup.

## How the app works

- **Bills** generates bill cycles from the original due date and clamps the dates in shorter months. Paid records the amount and selected account in Khata. Auto-pay records an assumed payment from the first bank account on the next app refresh. Undo auto-pay if the debit failed.
- **Khata** derives balances from opening balances and saved entries. Transfers affect both accounts. Monthly income and expense totals exclude transfers and balance corrections.
- **Notes** stores text, compressed photos, and voice recordings on the phone. Reminders open the associated note when tapped.
- **Backup** shares a single JSON file with records and attachments. Restore replaces the current data. The backup contains readable household data and does not carry the local PIN or fingerprint settings.
- Android repeats reminders for bills already overdue when the app opens, and for note schedules that fit Android's calendar triggers. For future overdue reminders and note schedules that need individual dates, BillSaathi refreshes a rolling 90-day schedule when opened. A one-time note reminder can be scheduled beyond that window.

## Verification

```sh
npm test
npm run typecheck
npm run bundle:android
```

On a physical Android phone, check notification delivery while the app is closed and after a reboot. Also check camera and microphone permissions, notification actions, fingerprint unlock, and backup restore with photo and voice attachments.
