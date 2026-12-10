# BillSaathi — Product Requirements Document (PRD)

**Tagline:** Never miss a bill again.
**Version:** 1.0 (MVP)
**Date:** 10 December 2026
**Platform:** Android first (React Native + Expo)
**User:** Mohit's father, single user, on his own phone

---

## 1. Problem

Household bills (electricity, water, Wi-Fi, gas, mobile recharge, etc.) arrive on different dates, in different amounts, through different channels. Remembering all of them is hard, and missing one means late fees, disconnection risk, and stress. Daily money (cash, UPI, bank) is also tracked mentally or on paper, so balances are unclear. Important future things (insurance renewal, document expiry, a payment promised to someone) live in memory or scattered notes.

Existing finance apps are built for young, tech-comfortable users: dense dashboards, English finance jargon, bank-login demands, ads, and upsells. They are not built for a parent who wants three things done simply.

## 2. Product Summary

BillSaathi is a simple, offline-first Android app for one user (father) with four tabs:

1. **Home** — What needs attention now: overdue bills, bills due this week, paid this month.
2. **Bills** — All recurring household bills with reminders and one-tap "Paid".
3. **Khata** — Daily money in/out with cash and bank balances.
4. **Notes** — Text, voice and photo notes, each convertible to a custom reminder.

No login. No ads. No bank connection. Simple English. Big text. Works fully offline.

## 3. Goals and Non-Goals

### Goals (v1)
- Zero missed bills: every bill reminds before due date and keeps reminding if overdue.
- Marking a bill paid takes under 10 seconds.
- Adding a daily expense takes under 5 seconds.
- Cash and bank balances are always visible and roughly correct.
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
2. **Simple English only.** "Money In", "Money Out", "Pay Bill", "Due Tomorrow". No jargon ("transaction", "reconciliation", "ledger") on screen.
3. **Big and clear.** Minimum 16sp body text, amounts 24–32sp bold, tap targets at least 56dp, icons always paired with words.
4. **Color means status.** Red = overdue, amber = due soon, green = paid/done. Everything else neutral.
5. **Offline always.** Every feature works without internet. Internet is only for opening a payment page.
6. **Forgiving.** Undo instead of scary confirm dialogs. Editing/deleting is easy and safe.
7. **Setup by family, use by father.** Mohit pre-loads bills/accounts once; father only does daily actions.

## 5. Visual Design

- **Colors:** Deep green primary (#1B5E3B), warm off-white background (#FAF7F0), white cards, dark charcoal text (#1F2937). Status: red #C62828, amber #E65100, green #2E7D32.
- **Shape:** Cards with 16dp rounded corners, soft shadow, generous padding.
- **Typography:** System font (Roboto) or Inter; amounts tabular/bold.
- **Navigation:** Bottom tab bar — Home, Bills, Khata, Notes — icon + label, large.
- **Add button:** One big "+" floating button; tapping asks "Add Bill / Add Money / Add Note" in plain words.
- **App icon:** Receipt/bill shape with green checkmark, deep green on cream.

## 6. Features in Detail

### 6.1 Bills

**Two bill types:**
- **Linked bills:** Electricity, water, Wi-Fi/broadband, gas, mobile postpaid, DTH. Store biller name + consumer/account/subscriber number (ready for BBPS auto-fetch in v2).
- **Manual bills:** Rent, maid, society maintenance, school fees, subscriptions, insurance, EMI. Fixed or usual amount set by user.

**Bill fields:** Name, category icon, type (linked/manual), biller/provider, consumer number (optional), usual amount, amount type (fixed / changes every month), due day/date, cycle (monthly / every 2 months / quarterly / half-yearly / yearly / custom days), reminder offsets, auto-pay flag, payment link (optional), note.

**Bill instance (each cycle):** The app auto-creates the next instance when a cycle starts: amount (usual amount pre-filled, editable), due date, status (upcoming / due soon / due today / overdue / paid / skipped), paid date, paid amount, payment mode (Cash/UPI/Bank/Card), linked Khata entry, receipt photo (optional).

**Actions:**
- **Pay** (if payment link exists): opens official biller payment page or UPI app.
- **Paid:** one tap → confirm amount + mode (pre-filled) → done. Creates Khata entry automatically, balance updates.
- **Remind tomorrow:** snooze.
- **Skip this month:** for bills not applicable this cycle (with undo).
- **History:** all past payments for that bill, with amounts and dates.

**Reminders (local notifications):**
- Default: 3 days before, 1 day before, on due date (morning, e.g. 9 AM), then daily while overdue.
- Customizable per bill.
- Notification actions: **Paid** and **Remind Tomorrow** directly from the notification.
- Notification text in simple English: "Electricity bill ₹1,240 due tomorrow."

**Prepaid plans (e.g. Wi-Fi recharge):** Tracked as a bill with plan expiry date; reminder says "Wi-Fi plan ends in 3 days. Recharge needed." No amount fetch expected.

### 6.2 Khata (Daily Money)

**Accounts:**
- **Cash** wallet and one or more **Bank** accounts, each with opening balance and live balance.
- UPI/card/net-banking are payment modes, not separate balances (UPI money leaves the bank). Monthly UPI total shown separately.

**Entry types:**
- **Money In:** Salary, pension, rent received, other income. Optional monthly repeat.
- **Money Out:** Expense with category chips (Grocery, Vegetables, Milk, Petrol, Medicine, Bills, Travel, Food, House Help, Other — editable).
- **Transfer:** Bank → Cash (ATM withdrawal), Cash → Bank (deposit). Does not affect monthly in/out totals.

**Quick add flow:** Amount (big number pad) → Money In/Out → category chips → account (defaults to last used) → Save. Optional note/photo. Target under 5 seconds.

**Views:**
- Today: total in, total out, list of entries.
- This month: Money In, Money Out, Left (in − out), category-wise simple bars, UPI total.
- Account balances always visible on Khata top: Cash ₹X · Bank ₹Y.
- Search/filter by word, category, account, month.

**Balance correction:**
- Weekly gentle prompt: "How much cash do you have now?" Entering actual cash creates an adjustment entry ("Cash corrected") so balance matches reality.
- Manual "Correct balance" option per account with reason note.

**Bill connection:** Paying a bill auto-creates a Money Out entry (category: Bills) from the chosen account. Deleting/editing that entry warns it is linked to a bill payment.

### 6.3 Notes + Custom Reminders

- **Capture:** Text note, voice note (record/play, stored on phone), photo note (camera/gallery — bill, receipt, document, card).
- **Reminder:** Any note can have date + time + repeat (once / daily / weekly / monthly / yearly). Notification opens that note.
- **Pin** important notes to top. **Search** by words.
- **Convert:** Note → Reminder (one tap). (Note → Bill/Khata conversion is v2.)
- Voice-to-text is v2; v1 records and plays back reliably offline.

### 6.4 Home

- Greeting + date.
- **Overdue** section (red) if any — bill name, amount, days late, Paid button.
- **Due this week** section (amber) — bill name, amount, due in X days, Pay/Paid.
- **Paid this month** summary (green tick + count + total).
- **Money snapshot:** Cash balance, Bank balance, this month Money In/Out (tap → Khata).
- **Today's reminders** from Notes, if any.
- Empty state is a positive message: "All bills paid. Nothing due this week."

### 6.5 Backup and Safety

- One-tap **Backup** exports a single file (data + attachments) that can be shared (WhatsApp/Drive) or saved.
- **Restore** from backup file on a new phone.
- Optional app PIN / fingerprint lock.
- Backup reminder if no backup in 30 days.
- All data stored locally (SQLite + app-private files). No account, no tracking, no ads.

### 6.6 Setup (done by Mohit with father)

Guided first-run setup:
1. Add accounts + opening balances (Cash, Bank).
2. Add bills from templates (Electricity, Water, Wi-Fi, Gas, Mobile, DTH, Rent, Maintenance, Maid, Insurance, Other) with due dates and usual amounts; consumer numbers where available.
3. Allow notifications; guide to disable battery optimization for BillSaathi (critical on many Android phones).
4. Optional PIN.
5. First backup taken together.

## 7. Screen List

| # | Screen | Purpose | Key elements / actions |
|---|--------|---------|------------------------|
| 1 | Splash | Brand, quick load | Logo, tagline |
| 2 | Setup: Welcome | Start first-run setup | "Set up in 5 minutes", Start button |
| 3 | Setup: Accounts | Add Cash/Bank + opening balance | Account name, balance, Add another |
| 4 | Setup: Bills | Add bills from templates | Template grid, due date, usual amount, consumer no. |
| 5 | Setup: Notifications | Permission + battery guide | Allow button, step-by-step battery whitelist |
| 6 | Home | Attention dashboard | Overdue, Due this week, Paid this month, money snapshot, today's reminders |
| 7 | Bills List | All bills by status | Sections: Overdue / Due soon / Upcoming / Paid this month; add bill |
| 8 | Bill Detail | One bill, current + history | Amount, due date, consumer no., Pay, Paid, Remind tomorrow, history list, edit |
| 9 | Add/Edit Bill | Create or change a bill | Name, category, type, provider, consumer no., amount, cycle, due date, reminders, payment link |
| 10 | Mark Paid (sheet) | Confirm payment | Amount (pre-filled), date, mode (Cash/UPI/Bank), account, receipt photo, Save |
| 11 | Khata Home | Balances + entries | Cash/Bank balances, month In/Out/Left, today list, add entry |
| 12 | Add Money (sheet/screen) | Quick entry | Big amount pad, In/Out/Transfer, category chips, account, note, Save |
| 13 | Entry Detail | View/edit one entry | Amount, category, account, date, note/photo, edit/delete (undo) |
| 14 | Month Summary | Monthly picture | In/Out/Left, category bars, UPI total, month switcher |
| 15 | Accounts | Manage balances | Each account balance, correct balance, add account |
| 16 | Cash Check (prompt) | Weekly correction | "How much cash now?", amount, Save/skip |
| 17 | Notes List | All notes | Pinned first, search, note cards (text/voice/photo/reminder badge), add note |
| 18 | Note Detail | View/edit note | Text, voice play, photo, reminder setting, pin, delete |
| 19 | Add Note | Capture | Type / Record voice / Take photo tabs, title, remind me |
| 20 | Reminder Picker (sheet) | Set custom reminder | Date, time, repeat |
| 21 | Add Menu (sheet) | Global + button | Add Bill / Add Money / Add Note |
| 22 | Settings | App options | Text size, notification time, PIN lock, backup, restore, about |
| 23 | Backup / Restore | Data safety | Backup now (share/save), restore from file, last backup date |

## 8. Key User Flows

**Flow A — Bill reminder to paid:**
Notification "Electricity bill ₹1,240 due tomorrow" → tap Paid in notification (or open app → Home → Paid) → confirm amount/mode → green tick, Khata entry created, next month's instance scheduled.

**Flow B — Daily expense:**
Khata → + → type 250 → Money Out → Vegetables → Cash (default) → Save. Balance updates.

**Flow C — ATM withdrawal:**
Khata → + → 5,000 → Transfer → Bank → Cash → Save. Monthly totals unchanged.

**Flow D — Future reminder:**
Notes → + → photo of insurance paper → Remind me → date next March, yearly repeat → Save. Notification arrives on that date and opens the note.

**Flow E — Overdue recovery:**
Bill overdue → daily morning notification + red section on Home → Paid → overdue clears, history shows paid late by X days.

## 9. Data Model (local SQLite)

- **Account:** id, name, type (cash/bank), opening_balance, created_at
- **Category:** id, name, icon, type (in/out), is_default
- **Transaction (Khata entry):** id, type (in/out/transfer/adjustment), amount, account_id, to_account_id (transfer), category_id, mode (cash/upi/bank/card), note, photo_path, date, linked_bill_instance_id, created_at, updated_at
- **BillTemplate:** id, name, category, type (linked/manual/prepaid), provider, consumer_number, usual_amount, amount_fixed (bool), cycle_type, cycle_value, due_day, reminder_offsets (JSON), auto_pay (bool), payment_link, note, is_active
- **BillInstance:** id, template_id, period_label, amount, due_date, status, paid_date, paid_amount, mode, transaction_id, receipt_photo_path, snoozed_until
- **Note:** id, title, body, voice_path, photo_path, is_pinned, created_at, updated_at
- **Reminder:** id, note_id (nullable), bill_instance_id (nullable), title, remind_at, repeat_type, is_done
- **Settings:** key-value (notification time, text size, pin enabled, last_backup_at)

Balances are computed from opening balance + transactions (single source of truth), cached for speed.

## 10. Tech / HLD (v1)

```
┌──────────────────────────────────┐
│ BillSaathi App (Expo + RN + TS)  │
│  UI: Home · Bills · Khata · Notes│
│  State: Zustand / TanStack Query │
│  DB: expo-sqlite (+ Drizzle ORM) │
│  Files: app-private storage      │
│  Notifications: expo-notifications│
│   (local scheduled, with actions)│
└──────────────────────────────────┘
        │  (only when user taps Pay)
        ▼
  Official biller payment page / UPI app
```

- **No backend in v1.** Fully offline. This is deliberate: faster to build, zero running cost, zero privacy risk.
- **v2 backend (when auto-fetch is added):** Small Node + Express service holding BBPS aggregator (e.g. Razorpay/Setu) API keys; app sends biller + consumer number, backend fetches bill via Bharat Connect (BBPS), returns amount/due date; optional in-app payment with status polling and receipt. App data model already stores biller + consumer number, so no redesign needed.
- **Reminder reliability:** Schedule local notifications for all upcoming bill instances and note reminders; reschedule on app open and after reboot (boot receiver via Expo config). Setup flow guides battery-optimization whitelist.

## 11. Edge Cases

- Bill amount changes monthly → usual amount pre-filled, editable at Paid time; history shows real amounts.
- Due date on 29/30/31 in short months → clamp to last day of month.
- Bill paid outside app (cash at counter) → Paid button still records it.
- Auto-pay bills → reminder becomes "Auto-pay on [date], keep balance ready"; auto-mark paid on due date with option to undo.
- Duplicate entry / wrong amount → edit or delete with undo; balances recompute.
- Phone change → restore from backup file.
- Notification permission denied → Home shows clear warning card with one-tap fix.
- Very large photo/voice files → compress photos; backup shows file size.

## 12. Success Metrics

- Zero bills paid late after first full month of use.
- Father opens app / acts on notifications at least 4 days a week without help.
- Mark-paid and add-expense each completed in under 10 seconds in real use.
- Balances match reality within a small margin at weekly cash check.

## 13. Roadmap

- **v1 (MVP):** This PRD. Manual-but-smart bills, Khata with balances, notes with voice/photo/reminders, backup.
- **v2:** BBPS auto-fetch of bill amount/due date via small backend; in-app payment if merchant onboarding is worthwhile; voice-to-text notes; Hindi language option.
- **v3 (only if father/family asks):** Family sharing with overdue escalation to Mohit, cloud sync, reports/export PDF, OCR from bill photo.

## 14. Open Questions

1. Father's exact bill list: providers, consumer numbers, due dates, usual amounts (needed at setup).
2. Is Wi-Fi prepaid (recharge/expiry) or postpaid (bill)?
3. How many bank accounts to track — one or more?
4. Preferred reminder time (default 9 AM)?
5. PIN lock wanted, or keep it open for simplicity?
