import assert from 'node:assert/strict';
import test from 'node:test';
import { addMonths, balance, deleteEntry, empty, isBackupData, recordPayment, refresh, reminderDay, status, unpay } from '../src/utils/model.ts';

const bill = {
  id: 'rent', name: 'Rent', category: 'Rent', kind: 'Manual', provider: '', consumer: '',
  amount: 120000, fixed: true, first: '2026-01-31', cycle: 'Monthly', days: 30,
  offsets: [3, 1, 0], autopay: false, link: '', note: '', active: true,
};
const bank = { id: 'bank', name: 'Bank', kind: 'Bank', opening: 600000 };
const base = { ...empty, bills: [bill], accounts: [...empty.accounts, bank] };

test('February clamps a 31st cycle and March returns to its original day', () => {
  assert.equal(addMonths('2024-01-31', 1), '2024-02-29');
  const data = refresh(base, '2026-03-01');
  assert.deepEqual(data.instances.map(i => i.due), ['2026-01-31', '2026-02-28', '2026-03-31']);
  assert.equal(status(data.instances[1], '2026-03-01'), 'Overdue');
  assert.deepEqual(refresh(data, '2026-03-01'), data);
});

test('a payment changes the linked balance exactly once and can be undone', () => {
  const initial = refresh(base, '2026-01-25');
  const key = initial.instances[0].id;
  const paid = recordPayment(initial, key, 123400, '2026-01-25', 'UPI', bank.id);
  assert.equal(balance(paid, bank), 476600);
  assert.equal(paid.entries[0].bill, key);
  assert.equal(paid.instances[0].state, 'Paid');
  assert.equal(recordPayment(paid, key, 123400, '2026-01-25', 'UPI', bank.id), paid);
  assert.equal(refresh(paid, '2026-01-25').instances[1].due, '2026-02-28');
  assert.equal(balance(unpay(paid, key), bank), bank.opening);
});

test('auto-pay applies once and an explicit undo stays undone', () => {
  const data = refresh({ ...base, bills: [{ ...bill, autopay: true }] }, '2026-01-31');
  assert.equal(data.instances[0].automatic, true);
  assert.equal(balance(data, bank), 480000);
  assert.equal(refresh(data, '2026-01-31').entries.length, 1);
  assert.equal(refresh(unpay(data, data.instances[0].id), '2026-01-31').entries.length, 0);
});

test('transfers update both accounts and a removed repeat stays removed', () => {
  const transfer = { id: 'atm', kind: 'Transfer', amount: 50000, account: bank.id, to: 'cash', category: 'Other', mode: 'Bank', date: '2026-01-01', note: '' };
  const income = { ...transfer, id: 'salary', kind: 'Money In', repeat: true, amount: 100000, to: undefined, date: '2026-01-31' };
  const data = refresh({ ...base, entries: [transfer, income] }, '2026-02-28');
  assert.equal(balance(data, empty.accounts[0]), 50000);
  assert.equal(balance(data, bank), 750000);
  const duplicate = data.entries.find(e => e.date === '2026-02-28');
  assert.ok(duplicate);
  assert.equal(refresh(deleteEntry(data, duplicate), '2026-02-28').entries.length, 2);
});

test('yearly note reminders clamp leap day and return to it on leap years', () => {
  const note = { reminder: '2024-02-29T09:00', repeat: 'Yearly' };
  assert.equal(reminderDay(note, 1), '2025-02-28');
  assert.equal(reminderDay(note, 4), '2028-02-29');
});

test('backup validation accepts a snapshot and rejects bad dates or broken references', () => {
  const data = refresh(base, '2026-01-31');
  const paid = recordPayment(data, data.instances[0].id, 120000, '2026-01-31', 'Bank', bank.id);
  assert.equal(isBackupData(JSON.parse(JSON.stringify(paid))), true);
  assert.equal(isBackupData({ ...paid, settings: { ...paid.settings, theme: 'dark' } }), true);
  assert.equal(isBackupData({ ...paid, settings: { ...paid.settings, theme: 'unknown' } }), false);
  assert.equal(isBackupData({ ...paid, bills: [{ ...bill, first: '2026-02-30' }] }), false);
  assert.equal(isBackupData({ ...paid, accounts: empty.accounts }), false);
});
