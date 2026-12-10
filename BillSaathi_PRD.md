# BillSaathi — Product Requirements Document (PRD)

**Tagline:** Never miss a bill again.
**Version:** 1.3 (Bills and Notes)
**Date:** 10 December 2026
**Platform:** Android first (React Native + Expo)
**User:** Mohit's father, single user, on his own phone

---

## 1. Problem

Household bills (electricity, water, Wi-Fi, gas, mobile recharge, etc.) arrive on different dates, in different amounts, through different channels. Remembering all of them is hard, and missing one means late fees, disconnection risk, and stress. Important future things (insurance renewal, document expiry, a payment promised to someone) live in memory or scattered notes.

Existing finance apps are built for young, tech-comfortable users: dense dashboards, English finance jargon, bank-login demands, ads, and upsells. They are not built for a parent who wants household bills and reminders in one place.

## 2. Product Summary

BillSaathi is a simple, offline-first Android app for one user (father) with three tabs:

1. **Home** — What needs attention now: overdue bills, bills due this week, paid this month.
2. **Bills** — All recurring household bills with reminders and one-tap "Paid".
3. **Notes** — Text, voice and photo notes, each convertible to a custom reminder.

No login. No ads. No bank connection. Simple English. Big text. Works fully offline.

## 3. Goals and Non-Goals

### Goals (v1)
- Zero missed bills: every bill reminds before due date and keeps reminding if overdue.
- Marking a bill paid takes under 10 seconds.
- Notes/reminders capture future things in text, voice, or photo.
- Data is safe: one-tap backup/export.

### Non-goals (v1)
- No family sharing / multi-user / cloud sync.
- No in-app bill payment (Pay button opens official payment page/UPI app; user confirms "Paid").
- No automatic bill fetching (BBPS auto-fetch is v2; data model is ready for it).
- No bank/UPI auto-tracking (no SMS parsing, no Account Aggregator).
- No udhaar (lent/borrowed) tracking.
- No investments, loans, credit score, or financial advice.

## 4. Design Principles

1. **One job per screen.** If a screen does two things, split it or cut one.
2. **Simple English only.** "Paid", "Pay Bill", "Due Tomorrow". No jargon ("transaction", "reconciliation", "ledger") on screen.
3. **Big and clear.** Minimum 16sp body text, amounts 24–32sp bold, tap targets at least 56dp, icons always paired with words.
4. **Color means status.** Red = overdue, amber = due soon, green = paid/done. Everything else neutral.
5. **Offline always.** Every feature works without internet. Internet is only for opening a payment page.
6. **Forgiving.** Undo instead of scary confirm dialogs. Editing/deleting is easy and safe.
7. **Setup by family, use by father.** Mohit pre-loads bills once; father only does daily actions.

## 5. Visual Design

- **Colors:** Deep green primary (#1B5E3B), warm off-white background (#FAF7F0), white cards, dark charcoal text (#1F2937). Status: red #C62828, amber #E65100, green #2E7D32.
- **Shape:** Cards with 16dp rounded corners, soft shadow, generous padding.
- **Typography:** System font (Roboto) or Inter; amounts tabular/bold.
- **Navigation:** Bottom tab bar — Home, Bills, Notes — icon + label, large.
- **Add button:** Home has an Add button for “Add Bill” and “Add Note”. Bills has a fixed Add bill action in its header.
- **App icon:** Receipt/bill shape with green checkmark, deep green on cream.

## 6. Features in Detail

### 6.1 Bills

**Bill types:**
- **Linked bills:** Electricity, water, Wi-Fi/broadband, gas, mobile postpaid, DTH. Store biller name + consumer/account/subscriber number (ready for BBPS auto-fetch in v2).
- **Manual bills:** Rent, maid, society maintenance, school fees, subscriptions, insurance, EMI. Fixed or usual amount set by user.
- **Prepaid plans:** Wi-Fi, mobile and DTH recharge reminders use a plan expiry date.

**Bill fields:** Name, category icon, type (linked/manual/prepaid), biller/provider, consumer number (optional), usual amount, amount type (fixed / changes every month), due day/date, cycle (monthly / every 2 months / quarterly / half-yearly / yearly / custom days), reminder offsets, auto-pay flag, payment link (optional), note.

**Bill instance (each cycle):** The app auto-creates the next instance when a cycle starts: amount (usual amount pre-filled, editable), due date, status (upcoming / due soon / due today / overdue / paid / skipped), paid date, paid amount, optional payment mode (Cash/UPI/Bank/Card) and optional receipt photo.

**Actions:**
- **Pay** (if payment link exists): opens official biller payment page or UPI app.
- **Paid:** Confirm the amount and paid date. Optionally add a payment mode and receipt photo.
- **Remind tomorrow:** snooze.
- **Skip this cycle:** for a bill that is not due this cycle, with undo.
- **History:** all past payments for that bill, with amounts, dates, payment modes and receipt photos where provided.

**Reminders (local notifications):**
- Default: 3 days before, 1 day before, on due date (morning, e.g. 9 AM), then daily while overdue.
- Customizable per bill.
- Notification actions: **Paid** opens the confirmation form. **Remind Tomorrow** snoozes the bill until tomorrow.
- Notification text in simple English: "Electricity bill ₹1,240 due tomorrow."

**Prepaid plans (e.g. Wi-Fi recharge):** Tracked as a bill with plan expiry date; reminder says "Wi-Fi plan ends in 3 days. Recharge needed." No amount fetch expected.

### 6.2 Notes + Custom Reminders

- **Capture:** Text note, voice note (record/play, stored on phone), photo note (camera/gallery — bill, receipt, document, card).
- **Reminder:** Any note can have date + time + repeat (once / daily / weekly / monthly / yearly). Notification opens that note.
- **Pin** important notes to top. **Search** by words.
- **Convert:** Note → Reminder (one tap).
- Voice-to-text is v2; v1 records and plays back reliably offline.

### 6.3 Home

- Greeting + date.
- **Overdue** section (red) if any — bill name, amount, days late, Paid button.
- **Due this week** section (amber) — bill name, amount, due in X days, Pay/Paid.
- **Paid this month** summary (green tick + count + total).
- **Today's reminders** from Notes, a notification-permission warning, and a backup reminder when due.
- Empty state is a positive message: "All bills paid. Nothing due this week."

### 6.4 Backup and Safety

- One-tap **Backup** exports a single file (data + attachments) that can be shared (WhatsApp/Drive) or saved.
- **Restore** accepts current and older backups. Backup files contain readable household data, including media. Keep them private.
- Optional app PIN / fingerprint lock.
- Backup reminder if no backup in 30 days.
- All data stored locally (SQLite + app-private files). No account, no tracking, no ads.

### 6.5 Setup (done by Mohit with father)

Guided first-run setup:
1. Add bills from templates (Electricity, Water, Wi-Fi, Gas, Mobile, DTH, Rent, Maintenance, Maid, Insurance, Other) with due dates and usual amounts; consumer numbers where available.
2. Allow notifications; guide to disable battery optimization for BillSaathi (critical on many Android phones).
3. Optional PIN or fingerprint.
4. First backup taken together, then finish setup.

## 7. Screen List

| Screen | Purpose |
| --- | --- |
| Welcome | Start setup or restore a backup |
| Setup | Add bills, allow notifications, choose an app lock, and back up |
| Home | Overdue, due this week, paid this month, and today’s reminders |
| Bills | Browse bills by status and add a bill |
| Bill details | Due date, amount, consumer number, Pay, Paid, snooze, skip, edit and payment history |
| Add or edit bill | Provider, amount, category, cycle, due date, reminders and payment link |
| Mark paid | Amount and date with optional payment mode and receipt photo |
| Notes | Find, pin and open text, voice and photo notes |
| Add or edit note | Capture content and choose an optional repeating reminder |
| Settings | Appearance, text size, reminder time, app lock, backup and restore |

## 8. Key User Flows

**Flow A — Bill reminder to paid:**
Notification "Electricity bill ₹1,240 due tomorrow" → tap Paid in notification (or open app → Home → Paid) → confirm amount and date → bill saved as paid and the next cycle prepared.



**Flow B — Future reminder:**
Notes → + → photo of insurance paper → Remind me → date next March, yearly repeat → Save. Notification arrives on that date and opens the note.

**Flow C — Overdue recovery:**
Bill overdue → daily morning notification + red section on Home → Paid → overdue clears, history shows paid late by X days.

## 9. Data Model (local SQLite)

- **BillTemplate:** id, name, category, type (linked/manual/prepaid), provider, consumer_number, usual_amount, amount_fixed (bool), cycle_type, cycle_value, due_day, reminder_offsets (JSON), auto_pay (bool), payment_link, note, is_active
- **BillInstance:** cycle ID, bill ID, due date, expected amount, paid or skipped status, and optional snooze date. A paid cycle includes the actual amount and paid date, with optional payment mode and receipt photo.
- **Note:** ID, title, text, voice and photo files, pin status, and optional reminder date, time and repeat.
- **Settings:** setup progress, appearance, text size, reminder time and backup date. The phone’s secure storage holds the app lock.


## 10. Technical design

- Expo, React Native and TypeScript. App state is stored in SQLite and attachments live in app-private storage.
- The Android app schedules the next local alarm and calculates later bill and note reminders while the app is closed. It restores the schedule after reboot once the phone is unlocked. See the [notification reliability review](docs/NOTIFICATION_RELIABILITY.md).
- Upgrades copy bills, payment history, notes and app preferences into a new SQLite snapshot. A linked legacy payment supplies the actual amount, mode and receipt where available. The old snapshot stays available for recovery. The existing on-device app lock stays in SecureStore.
- The [proposed Bharat Connect backend](docs/BBPS_BACKEND_DESIGN.md) is a separate opt-in service for a future release. The current Pay action opens the saved payment link.

## 11. Edge Cases

- Bill amount changes monthly → usual amount pre-filled, editable at Paid time; history shows real amounts.
- Due date on 29/30/31 in short months → clamp to last day of month.
- Bill paid outside app (cash at counter) → Paid button still records it.
- Auto-pay bills receive a reminder on the due date. The user checks that payment went through and marks the bill Paid.
- Wrong amount → Undo payment, then record the corrected amount.
- Phone change → restore from backup file.
- Notification permission denied → Home shows clear warning card with one-tap fix.
- Very large photo/voice files → compress photos; backup shows file size.

## 12. Success Metrics

- Zero bills paid late after first full month of use.
- Father opens app / acts on notifications at least 4 days a week without help.
- Marking a bill paid takes under 10 seconds in real use.

## 13. Roadmap

- **v1 (MVP):** This PRD. Recurring bills, notes with voice/photo/reminders, and backup.
- **v2:** BBPS auto-fetch of bill amount/due date via small backend; in-app payment if merchant onboarding is worthwhile; voice-to-text notes; Hindi language option.
- **v3 (only if father/family asks):** Family sharing with overdue escalation to Mohit, cloud sync, reports/export PDF, OCR from bill photo.

## 14. Open Questions

1. Father's exact bill list: providers, consumer numbers, due dates, usual amounts (needed at setup).
2. Is Wi-Fi prepaid (recharge/expiry) or postpaid (bill)?
3. Preferred reminder time (default 9 AM)?
4. PIN lock wanted, or keep it open for simplicity?
