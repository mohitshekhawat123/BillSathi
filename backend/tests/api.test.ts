import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import type { Server } from 'node:http';
import { provider } from '../src/providers/bbps';

process.env.BBPS_PROVIDER = 'mock';
process.env.JWT_SECRET = randomBytes(32).toString('hex');
process.env.CONSUMER_NUMBER_ENCRYPTION_KEY = randomBytes(32).toString('hex');
if (!['localhost','127.0.0.1'].includes(new URL(process.env.DATABASE_URL!).hostname)) throw Error('Use local PostgreSQL');
let server: Server;
let url: string;
let db: typeof import('../src/core').db;
let owner: any;
let other: any;
const number = '1234567890';
const enrollment = { householdName: 'Test', deviceName: 'Phone', platform: 'android', ownerDisplayName: 'Owner' };
const postpaid = { localBillId: 'power', kind: 'POSTPAID', category: 'ELECTRICITY', providerName: 'Mock Power',
  consumerNumber: number };
async function call(path: string, status: number, body?: object, actor?: typeof owner, key?: string, method?: string) {
  const response = await fetch(url + path, {
    method: method ?? (body ? 'POST' : 'GET'),
    headers: { 'Content-Type': 'application/json', ...(actor && { Authorization: 'Bearer ' + actor.accessToken }),
      ...(key && { 'Idempotency-Key': key }) },
    body: JSON.stringify(body),
  });
  const text = await response.text();
  assert.equal(text.includes(number), false);
  assert.equal(response.status, status, path);
  const data = text ? JSON.parse(text) : {};
  if (status >= 400) assert.equal(data.error.requestId, response.headers.get('x-request-id'));
  return data;
}
const links = '/v1/bills/links';
const link = '/v1/bills/link';
const enroll = () => call('/v1/households/enroll', 201, enrollment);
const refresh = (refreshToken: string, status: number) => call('/v1/auth/refresh', status, { refreshToken });
before(async () => {
  const { app } = await import('../src/app.js');
  db = (await import('../src/core.js')).db;
  server = app.listen(0, '127.0.0.1');
  await new Promise(resolve => server.once('listening', () => resolve(true)));
  const address = server.address();
  assert(address && typeof address !== 'string');
  url = 'http://127.0.0.1:' + address.port;
  owner = await enroll();
  other = await enroll();
});
after(async () => { server?.close(); await db?.$disconnect(); });

test('health and database readiness', async () => {
  for (const route of ['/health','/ready']) assert.equal((await call(route, 200)).ok, true);
});
test('enrollment, device exchange, wrong secret and safe profile', async () => {
  const { deviceId, deviceSecret } = owner;
  const pair = await call('/v1/auth/device-token', 200, { deviceId, deviceSecret });
  assert.equal(pair.expiresIn, 900);
  const me = await call('/v1/me', 200, undefined, pair);
  assert.equal(me.household.id, owner.householdId);
  assert.equal(me.role, 'OWNER');
  assert(!JSON.stringify(me).includes('Secret'));
  await call('/v1/auth/device-token', 401, { deviceId, deviceSecret: 'bad' });
  await call('/v1/auth/logout', 204, { refreshToken: pair.refreshToken });
  await refresh(pair.refreshToken, 401);
});
test('rotation and replay revoke descendants', async () => {
  const first = await refresh(owner.refreshToken, 200);
  const second = await refresh(first.refreshToken, 200);
  await refresh(owner.refreshToken, 401);
  await refresh(second.refreshToken, 401);
});
test('concurrent replay blocks the entire family but leaves a separate login usable', async () => {
  const { deviceId, deviceSecret } = owner;
  const login = () => call('/v1/auth/device-token', 200, { deviceId, deviceSecret });
  const a = await login();
  const b = await login();
  const child = await refresh(a.refreshToken, 200);
  const [replay, next] = await Promise.all([
    refresh(a.refreshToken, 401),
    fetch(url + '/v1/auth/refresh', { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken: child.refreshToken }) }),
  ]);
  assert.equal(replay.error.code, 'UNAUTHORIZED');
  assert([200, 401].includes(next.status));
  if (next.ok) await refresh((await next.json()).refreshToken, 401);
  await refresh(child.refreshToken, 401);
  await refresh(b.refreshToken, 200);
});
test('household isolation including owner revocation', async () => {
  const row = await call(link, 200, { ...postpaid, localBillId: 'private' }, owner);
  const path = links + '/' + row.linkId;
  await call(path, 404, undefined, other);
  await call(path + '/fetch', 404, {}, other);
  await call(path, 404, undefined, other, undefined, 'DELETE');
  await call('/v1/devices/' + owner.deviceId, 404, undefined, other, undefined, 'DELETE');
  assert.deepEqual((await call(links, 200, undefined, other)).links, []);
  await call(link, 400, { ...postpaid, householdId: other.householdId }, owner);
});
test('masked encrypted postpaid link, concurrent retries and key conflict', async () => {
  const [a,b] = await Promise.all([1,2].map(() => call(link, 200, postpaid, owner, 'retry')));
  assert.deepEqual(a,b);
  assert.equal(a.consumerNumberMasked, '****7890');
  assert.equal(a.capabilities.canPay, false);
  const row = await db.billLink.findUniqueOrThrow({ where: { id: a.linkId } });
  assert(!JSON.stringify(row).includes(number));
  await call(link, 409, { ...postpaid, consumerNumber: '88888888' }, owner, 'retry');
  await call(link, 409, postpaid, owner);
  await call(links, 200, undefined, owner);
});
test('quote, unlink, history, blocked fetch and relink', async () => {
  const row = await call(link, 200, { ...postpaid, localBillId: 'quote' }, owner);
  const path = links + '/' + row.linkId;
  const quote = await call(path + '/fetch', 200, {}, owner);
  assert.equal(quote.amountPaise, 51000);
  assert(quote.dueDate && quote.quoteId && Date.parse(quote.expiresAt) > Date.now());
  await call(path + '/plans', 409, undefined, owner);
  await call(path, 204, undefined, owner, undefined, 'DELETE');
  assert.equal((await call(path, 200, undefined, owner)).status, 'UNLINKED');
  await call(path + '/fetch', 404, {}, owner);
  assert.equal(await db.billQuote.count({ where: { billLinkId: row.linkId } }), 1);
  await call(link, 200, { ...postpaid, localBillId: 'quote' }, owner);
});
test('prepaid Wi-Fi persists plans and user expiry', async () => {
  const row = await call(link, 200, { ...postpaid, localBillId: 'wifi', kind: 'PREPAID',
    category: 'BROADBAND', providerName: 'Mock Wi-Fi', currentExpiryDate: '2027-01-01' }, owner);
  assert.equal(row.currentExpiryDate, '2027-01-01');
  const path = links + '/' + row.linkId;
  const { plans } = await call(path + '/plans', 200, undefined, owner);
  assert.equal(plans[0].pricePaise, 29900);
  assert.equal(await db.rechargePlan.count({ where: { billLinkId: row.linkId } }), 2);
  await call(path + '/fetch', 409, {}, owner);
});
test('water and manual stay local, safe validation errors', async () => {
  const { billers } = await call('/v1/billers?category=WATER', 200, undefined, owner);
  assert.equal(billers[0].mode, 'MANUAL_ONLY');
  for (const fields of [{ category: 'WATER', providerName: 'Mock Water' }, { kind: 'MANUAL' }])
    assert.equal((await call(link, 422, { ...postpaid, ...fields }, owner)).error.code, 'MANUAL_ONLY');
  assert.equal((await call(link, 422, { ...postpaid, consumerNumber: 'bad' }, owner)).error.code, 'INVALID_CONSUMER');
  assert.equal((await call(link, 400, {}, owner)).error.code, 'INVALID_REQUEST');
  await call(link, 401, postpaid);
});
test('revoked device cannot use access, refresh or device secret', async () => {
  const { deviceId, deviceSecret, refreshToken } = other;
  await call('/v1/devices/' + deviceId, 204, undefined, other, undefined, 'DELETE');
  await call('/v1/me', 401, undefined, other);
  await refresh(refreshToken, 401);
  await call('/v1/auth/device-token', 401, { deviceId, deviceSecret });
});
test('live adapters fail closed', () => {
  for (const name of ['setu','razorpay']) assert.throws(() => provider(name), /not configured/);
});
