import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import {
  applyQuote, addMonths, backupAttachments, backupVersion, empty, isBackupData, migrateLegacyData,
  readBackup, recordPayment, refresh, reminderDay, reminderInstance, setBillSkipped, setupDone, status, unpay,
} from '../src/utils/model.ts';

const legacy = JSON.parse(readFileSync(new URL('./fixtures/backup-v1.json', import.meta.url), 'utf8'));
const bill = {
  id: 'rent', name: 'Rent', category: 'Rent', kind: 'Manual', provider: '', consumer: '',
  amount: 120000, fixed: true, first: '2026-01-31', cycle: 'Monthly', days: 30,
  offsets: [3, 1, 0], autopay: false, link: '', note: '', active: true,
};
const base = { ...empty, bills: [bill] };

test('approved quote keeps cycle identity, recurrence, closed records and backups intact', () => {
  const d = refresh(base, '2026-01-20');
  const key = d.instances[0].id;
  const quote = { amountPaise: 20200, dueDate: '2026-01-21' };
  const updated = refresh(applyQuote(d, key, quote), '2026-01-22');
  assert.deepEqual(updated.instances.map(i => i.due), ['2026-01-21', '2026-02-28']);
  assert.equal(reminderInstance(updated, key).amount, 20200);
  assert.equal(updated.instances[1].amount, bill.amount);
  assert.equal(isBackupData(updated), true);
  const paid = recordPayment(updated, key, { date: '2026-01-21', amount: 20200 });
  assert.equal(applyQuote(paid, key, quote), paid);
});

test('February clamps a 31st cycle and March returns to its original day', () => {
  assert.equal(addMonths('2024-01-31', 1), '2024-02-29');
  const data = refresh(base, '2026-03-01');
  assert.deepEqual(data.instances.map(i => i.due), ['2026-01-31', '2026-02-28', '2026-03-31']);
  assert.equal(status(data.instances[1], '2026-03-01'), 'Overdue');
  assert.equal(refresh(data, '2026-03-01'), data);
});

test('custom cycles use the configured number of days', () => {
  const data = refresh({ ...base, bills: [{ ...bill, cycle: 'Custom days', days: 10 }] }, '2026-02-10');
  assert.deepEqual(data.instances.map(i => i.due), ['2026-01-31', '2026-02-10', '2026-02-20']);
  assert.equal(status(data.instances[1], '2026-02-10'), 'Due today');
});

test('a notification can open a valid future bill cycle before it exists in storage', () => {
  const data = refresh(base, '2026-01-25');
  assert.equal(data.instances.length, 1);
  assert.deepEqual(reminderInstance(data, 'rent:2026-02-28'), {
    id: 'rent:2026-02-28', bill: 'rent', due: '2026-02-28', amount: bill.amount,
  });
  assert.equal(reminderInstance(data, 'rent:2026-03-30'), undefined);
  assert.equal(reminderInstance({ ...data, bills: [{ ...bill, active: false }] }, 'rent:2026-02-28'), undefined);
  assert.equal(reminderInstance({ ...data, bills: [{ ...bill, first: '2026-01-30' }] }, 'rent:2026-03-31'), undefined);
});

test('a notification preserves stored state and accepts only aligned custom cycles', () => {
  const data = refresh({ ...base, bills: [{ ...bill, cycle: 'Custom days', days: 10 }] }, '2026-02-10');
  assert.equal(reminderInstance(data, 'rent:2026-02-10'), data.instances[1]);
  assert.equal(reminderInstance(data, 'rent:2026-03-02')?.due, '2026-03-02');
  assert.equal(reminderInstance(data, 'rent:2026-03-01'), undefined);
  const skipped = setBillSkipped(data, 'rent:2026-02-10', true);
  assert.equal(reminderInstance(skipped, 'rent:2026-02-10')?.state, 'Skipped');
});

test('payment records the actual amount once, with optional mode and receipt, and can be undone', () => {
  const initial = refresh(base, '2026-01-25');
  const key = initial.instances[0].id;
  const payment = { amount: 123400, date: '2026-01-25', mode: 'UPI', receipt: 'receipt123.jpg' };
  const paid = recordPayment(initial, key, payment);
  assert.deepEqual(paid.instances[0].payment, payment);
  assert.equal(paid.instances[0].state, 'Paid');
  assert.equal(recordPayment(paid, key, { ...payment, amount: 1 }), paid);
  assert.equal(refresh(paid, '2026-01-25').instances[1].due, '2026-02-28');
  const restored = unpay(paid, key);
  assert.equal(restored.instances[0].state, undefined);
  assert.equal(restored.instances[0].payment, undefined);
  assert.equal(restored.instances[0].amount, bill.amount);
  assert.equal(unpay(restored, key), restored);
});

test('auto-pay waits for user confirmation even after its due date', () => {
  const data = refresh({ ...base, bills: [{ ...bill, autopay: true }] }, '2026-02-01');
  assert.equal(status(data.instances[0], '2026-02-01'), 'Overdue');
  assert.equal(data.instances[0].payment, undefined);
  const confirmed = recordPayment(data, data.instances[0].id, { amount: 120000, date: '2026-02-01' });
  assert.equal(confirmed.instances[0].payment.mode, undefined);
  assert.equal(refresh(unpay(confirmed, data.instances[0].id), '2026-02-01').instances[0].payment, undefined);
});

test('skip can be undone, and a skipped cycle cannot be paid until restored', () => {
  const data = refresh(base, '2026-01-25');
  const key = data.instances[0].id;
  const skipped = setBillSkipped(data, key, true);
  assert.equal(status(skipped.instances[0]), 'Skipped');
  assert.equal(recordPayment(skipped, key, { amount: 1, date: '2026-01-25' }), skipped);
  assert.equal(refresh(skipped, '2026-01-25').instances[1].due, '2026-02-28');
  const restored = setBillSkipped(skipped, key, false);
  assert.equal(status(restored.instances[0], '2026-01-25'), 'Due soon');
  assert.equal(setBillSkipped(restored, key, false), restored);
});

test('note reminders support one-time, daily, weekly, monthly and leap-year schedules', () => {
  const note = { reminder: '2024-02-29T09:00', repeat: 'Yearly' };
  assert.equal(reminderDay(note, 1), '2025-02-28');
  assert.equal(reminderDay(note, 4), '2028-02-29');
  assert.equal(reminderDay({ ...note, repeat: 'Once' }, 1), '2024-02-29');
  assert.equal(reminderDay({ ...note, repeat: 'Daily' }, 1), '2024-03-01');
  assert.equal(reminderDay({ ...note, repeat: 'Weekly' }, 1), '2024-03-07');
  assert.equal(reminderDay({ ...note, repeat: 'Monthly', reminder: '2026-01-31T09:00' }, 1), '2026-02-28');
});

test('v1 migration preserves bills, payment history, notes, snoozes and retained settings', () => {
  const original = structuredClone(legacy.data);
  const migrated = migrateLegacyData(legacy.data);
  assert.deepEqual(Object.keys(migrated).sort(), ['bills', 'instances', 'notes', 'settings']);
  assert.deepEqual(migrated.bills, legacy.data.bills);
  assert.deepEqual(migrated.notes, legacy.data.notes);
  assert.deepEqual(migrated.instances[0].payment, {
    amount: 124050, date: '2026-02-01', mode: 'UPI', receipt: 'entry123.jpg',
  });
  assert.equal(migrated.instances[1].payment.receipt, 'receipt456.jpg');
  assert.equal(migrated.instances[1].legacyAssumed, true);
  assert.equal(migrated.instances[2].state, 'Skipped');
  assert.equal(migrated.instances[3].snooze, '2026-04-20');
  assert.deepEqual(migrated.settings, {
    setup: setupDone, time: '08:15', large: true, theme: 'dark', setupDate: '2026-01-01', backup: '2026-02-01',
  });
  assert.deepEqual(legacy.data, original);
});

test('v1 setup progress maps to the corresponding new screens', () => {
  const steps = [0, 1, 1, 2, 3, 4, setupDone];
  for (const [oldStep, newStep] of steps.entries()) {
    assert.equal(migrateLegacyData({ ...legacy.data, settings: { ...legacy.data.settings, setup: oldStep } }).settings.setup, newStep);
  }
});

test('v1 paid cycles without an old linked entry retain their amount and paid date', () => {
  const migrated = migrateLegacyData({ ...legacy.data, entries: [] });
  assert.deepEqual(migrated.instances[0].payment, {
    amount: 115000, date: '2026-02-01', mode: undefined, receipt: undefined,
  });
  assert.equal(migrated.instances[1].payment.receipt, 'receipt456.jpg');
});

test('v1 backup import copies only referenced receipt and note attachments', () => {
  const { data, files } = readBackup(legacy);
  assert.deepEqual(Object.keys(files).sort(), ['entry123.jpg', 'note123.jpg', 'receipt456.jpg', 'voice123.m4a']);
  assert.deepEqual([...backupAttachments(data)].sort(), Object.keys(files).sort());
  assert.throws(() => readBackup({ ...legacy, files: { ...legacy.files, 'entry123.jpg': undefined } }), /attachment/);
  assert.throws(() => readBackup({ ...legacy, files: { ...legacy.files, 'note123.jpg': 'bad!' } }), /attachment/);
});

test('v2 backup round-trip rejects invalid dates, references, themes and missing payments', () => {
  const { data, files } = readBackup(legacy);
  const backup = { format: 'BillSaathi', version: backupVersion, data: JSON.parse(JSON.stringify(data)), files };
  assert.deepEqual(readBackup(backup), { data: backup.data, files });
  assert.equal(isBackupData({ ...data, settings: { ...data.settings, theme: 'unknown' } }), false);
  assert.equal(isBackupData({ ...data, bills: [{ ...data.bills[0], first: '2026-02-30' }] }), false);
  assert.equal(isBackupData({ ...data, bills: [] }), false);
  assert.equal(isBackupData({ ...data, instances: data.instances.map(i => ({ ...i, payment: undefined })) }), false);
  assert.throws(() => readBackup({ ...backup, version: 99 }), /Choose a BillSaathi backup/);
});
