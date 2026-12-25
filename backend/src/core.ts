import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto';
import { PrismaClient, type Prisma, type Role } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import { z } from 'zod';

const config = z.object({
  DATABASE_URL: z.string().min(1),
  JWT_SECRET: z.string().min(32),
  CONSUMER_NUMBER_ENCRYPTION_KEY: z.string().regex(/^[a-fA-F0-9]{64}$/),
}).safeParse(process.env);
if (!config.success) throw new Error('Check DATABASE_URL, JWT_SECRET and CONSUMER_NUMBER_ENCRYPTION_KEY');
export const jwtSecret = config.data.JWT_SECRET;
const key = Buffer.from(config.data.CONSUMER_NUMBER_ENCRYPTION_KEY, 'hex');
export const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: config.data.DATABASE_URL }) });
export const secret = () => randomBytes(32).toString('base64url');
export const hash = (value: string) => createHash('sha256').update(value).digest('hex');

export function encrypt(value: string, context: string) {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  cipher.setAAD(Buffer.from(context));
  const data = Buffer.concat([cipher.update(value, 'utf8'), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), data]).toString('base64');
}
export function decrypt(value: string, context: string) {
  const data = Buffer.from(value, 'base64');
  const cipher = createDecipheriv('aes-256-gcm', key, data.subarray(0, 12));
  cipher.setAAD(Buffer.from(context));
  cipher.setAuthTag(data.subarray(12, 28));
  return Buffer.concat([cipher.update(data.subarray(28)), cipher.final()]).toString();
}

export type Identity = { userId: string; deviceId: string; householdId: string; role: Role };
declare global {
  namespace Express { interface Locals { actor: Identity; requestId: string } }
}
export class ApiError extends Error {
  constructor(public status: number, code: string) { super(code); }
}
export function audit(tx: Prisma.TransactionClient, { householdId, deviceId }: Pick<Identity,'householdId'|'deviceId'>,
  action: string, metadata: { linkId?: string; targetDeviceId?: string } = {}) {
  return tx.auditLog.create({ data: { householdId, deviceId, action, metadata } });
}
