import * as SecureStore from 'expo-secure-store';

const base = process.env.EXPO_PUBLIC_API_BASE_URL?.replace(/\/+$/, '');
export const configured = !!base && (/^https:\/\//.test(base) ||
  (__DEV__ && /^http:\/\/(localhost|127\.0\.0\.1|10\.0\.2\.2)(:\d+)?$/.test(base)));
const storageKey = 'billsaathi.online.v1';
type Credentials = { deviceId: string; deviceSecret: string; refreshToken: string; base: string };
type Tokens = { accessToken: string; refreshToken: string; expiresIn: number };
export type Biller = { billerId: string; providerName: string; category: string; kinds: string[]; mode: string };
export type BillLink = {
  linkId: string; localBillId: string; providerName: string; consumerNumberMasked: string;
  kind: string; status: string; currentExpiryDate?: string;
};
export type Quote = { amountPaise: number; dueDate: string; expiresAt: string };
export type Plan = { providerPlanId: string; pricePaise: number; validityDays: number; benefits: string };

class ApiFailure extends Error {
  constructor(public status: number, message: string) { super(message); }
}
export const failureMessage = (error: unknown) => error instanceof ApiFailure ? error.message :
  'Could not connect. Try again later. Local reminders still work.';

async function request<T>(path: string, method: string, body?: object, token?: string, key?: string): Promise<T> {
  if (!configured) throw new ApiFailure(0, 'Set up the mock server first.');
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10000);
  try {
    const response = await fetch(base + '/v1' + path, {
      method, signal: controller.signal, headers: {
        'Content-Type': 'application/json',
        ...(token && { Authorization: 'Bearer ' + token }),
        ...(key && { 'Idempotency-Key': key }),
      }, body: body ? JSON.stringify(body) : undefined,
    });
    if (!response.ok) {
      const messages: Record<number, string> = {
        400: 'Check the details and try again.', 401: 'Device access unavailable. Check online setup.',
        404: 'Link unavailable. Reopen the bill to check its status.',
        409: 'This bill may already be linked. Reopen it to check.',
        422: 'Use a valid test number with 6 to 16 digits.', 429: 'Too many requests. Try again in a minute.',
      };
      throw new ApiFailure(response.status, messages[response.status] ?? 'Bill lookup is unavailable. Try again later.');
    }
    return response.status === 204 ? undefined as T : await response.json();
  } finally { clearTimeout(timer); }
}

async function credentials(): Promise<Credentials | undefined> {
  const saved = await SecureStore.getItemAsync(storageKey);
  if (!saved) return;
  const record: Credentials = JSON.parse(saved);
  if (record.base !== base) throw new ApiFailure(0, 'Restore the original server address for this device.');
  return record;
}
export const enrolled = async () => !!await credentials();
let access: { token: string; until: number } | undefined;
async function save(device: Pick<Credentials, 'deviceId' | 'deviceSecret'>, tokens: Tokens) {
  await SecureStore.setItemAsync(storageKey, JSON.stringify({
    base, deviceId: device.deviceId, deviceSecret: device.deviceSecret, refreshToken: tokens.refreshToken,
  }));
  access = { token: tokens.accessToken, until: Date.now() + (tokens.expiresIn - 30) * 1000 };
  return access.token;
}
export async function enroll(householdName: string, ownerDisplayName: string) {
  if (await enrolled()) return;
  const result = await request<Tokens & Credentials>('/households/enroll', 'POST', {
    householdName, ownerDisplayName, deviceName: 'Android phone', platform: 'android',
  });
  await save(result, result);
}
async function rotate() {
  const device = await credentials();
  if (!device) throw new ApiFailure(0, 'Enable bill lookup in Settings.');
  const { deviceId, deviceSecret, refreshToken } = device;
  let pair: Tokens;
  try { pair = await request<Tokens>('/auth/refresh', 'POST', { refreshToken }); }
  catch (error) {
    if (!(error instanceof ApiFailure) || error.status !== 401) throw error;
    pair = await request<Tokens>('/auth/device-token', 'POST', { deviceId, deviceSecret });
  }
  return save(device, pair);
}
// Share one rotation across screens to avoid replaying a single-use refresh token.
let rotating: Promise<string> | undefined;
export async function api<T>(path: string, method = 'GET', body?: object, key?: string) {
  const token = access && access.until > Date.now() ? access.token :
    await (rotating ??= rotate().finally(() => { rotating = undefined; }));
  try { return await request<T>(path, method, body, token, key); }
  catch (error) {
    if (error instanceof ApiFailure && error.status === 401 && access?.token === token) access = undefined;
    throw error;
  }
}
