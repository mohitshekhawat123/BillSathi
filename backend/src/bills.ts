import { createHmac, randomUUID } from 'node:crypto';
import { Category, Kind, type BillLink } from '@prisma/client';
import { Router, type RequestHandler } from 'express';
import { z } from 'zod';
import { ApiError, audit, db, decrypt, encrypt, jwtSecret } from './core';
import { provider } from './providers/bbps';

const bbps = provider();
const linkBody = z.strictObject({
  localBillId: z.string().regex(/^[\w:-]{1,120}$/),
  kind: z.enum(Kind), category: z.enum(Category),
  providerName: z.string().trim().min(1).max(100),
  billerId: z.string().max(100).optional(),
  consumerNumber: z.string().trim().max(64),
  currentExpiryDate: z.iso.date().optional(),
});
const day = (date: Date | null) => date?.toISOString().slice(0, 10);
function summary(row: BillLink) {
  return {
    linkId: row.id, localBillId: row.localBillId, kind: row.kind, category: row.category,
    providerName: row.providerName, billerId: row.billerId, consumerNumberMasked: row.consumerNumberMasked,
    currentExpiryDate: day(row.currentExpiryDate), status: row.status, capabilities: row.capabilities,
    lastFetchedAt: row.lastFetchedAt, lastFetchStatus: row.lastFetchStatus,
  };
}
export const bills = Router();
bills.get('/billers', async (req, res) => {
  const category = z.enum(Category).parse(req.query.category);
  res.json({ billers: await bbps.listBillers(category) });
});
bills.get('/bills/links', async (_, res) => {
  const rows = await db.billLink.findMany({
    where: { householdId: res.locals.actor.householdId, status: 'LINKED' },
  });
  res.json({ links: rows.map(summary) });
});
bills.get('/bills/links/:linkId', async (req, res) => {
  const id = z.uuid().parse(req.params.linkId);
  res.json(summary(await db.billLink.findUniqueOrThrow({ where: { id, householdId: res.locals.actor.householdId } })));
});

bills.use((_, res, next) => {
  if (res.locals.actor.role === 'VIEWER') throw new ApiError(403, 'READ_ONLY');
  next();
});
bills.post('/bills/link', async (req, res) => {
  const actor = res.locals.actor;
  const { householdId, deviceId: createdByDeviceId } = actor;
  const input = linkBody.parse(req.body);
  const { localBillId, kind, category, consumerNumber, currentExpiryDate } = input;
  if (localBillId.includes(consumerNumber) && consumerNumber.length >= 6) throw new ApiError(400, 'INVALID_LOCAL_ID');
  const header = z.string().min(1).max(128).optional().parse(req.get('Idempotency-Key'));
  const digest = (value: string) => createHmac('sha256', jwtSecret).update(value).digest('hex');
  const idempotencyKey = header && digest('link:' + header);
  const requestHash = digest(JSON.stringify(input));
  const row = await db.$transaction(async tx => {
    if (idempotencyKey) {
      // Serialize retries even before the first link exists.
      const lock = householdId + createdByDeviceId + idempotencyKey;
      await tx.$queryRaw`SELECT 1 FROM pg_advisory_xact_lock(hashtextextended(${lock}, 0))`;
      const prior = await tx.billLink.findFirst({ where: { householdId, createdByDeviceId, idempotencyKey } });
      if (prior) {
        if (prior.requestHash !== requestHash) throw new ApiError(409, 'KEY_CONFLICT');
        return prior;
      }
    }
    const biller = await bbps.validateConsumer(input);
    const id = randomUUID();
    const link = await tx.billLink.create({ data: {
      id, householdId, createdByDeviceId, localBillId, kind, category, idempotencyKey, requestHash,
      providerName: biller.providerName, billerId: biller.billerId,
      consumerNumberEncrypted: encrypt(consumerNumber, householdId + id),
      consumerNumberMasked: '****' + consumerNumber.slice(-4),
      currentExpiryDate: kind === 'PREPAID' && currentExpiryDate ? new Date(currentExpiryDate) : null,
      status: 'LINKED', capabilities: { canFetchBill: kind === 'POSTPAID', canFetchPlans: kind === 'PREPAID',
        canValidate: true, canPay: false },
    } });
    await audit(tx, actor, 'LINKED', { linkId: id });
    return link;
  });
  res.json(summary(row));
});

function lookup(kind: Kind): RequestHandler {
  return async (req, res) => {
    const id = z.uuid().parse(req.params.linkId);
    const actor = res.locals.actor;
    const { householdId } = actor;
    const output = await db.$transaction(async tx => {
      const link = await tx.billLink.update({
        where: { id, householdId, status: 'LINKED' },
        data: { lastFetchedAt: new Date(), lastFetchStatus: 'OK' },
      });
      if (link.kind !== kind) throw new ApiError(409, 'WRONG_BILL_KIND');
      const input = {
        kind, category: link.category, providerName: link.providerName, billerId: link.billerId ?? undefined,
        consumerNumber: decrypt(link.consumerNumberEncrypted, householdId + id),
      };
      if (kind === 'POSTPAID') {
        const result = await bbps.fetchBill(input);
        const quote = await tx.billQuote.create({ data: { ...result, billLinkId: id } });
        await audit(tx, actor, 'FETCHED', { linkId: id });
        return { quoteId: quote.id, amountPaise: quote.amountPaise, currency: quote.currency,
          dueDate: day(quote.dueDate), expiresAt: quote.expiresAt };
      }
      const plans = await bbps.fetchPlans(input);
      await tx.rechargePlan.createMany({ data: plans.map(plan => ({ ...plan, billLinkId: id })) });
      await audit(tx, actor, 'PLANS', { linkId: id });
      return { plans };
    });
    res.json(output);
  };
}
bills.post('/bills/links/:linkId/fetch', lookup('POSTPAID'));
bills.get('/bills/links/:linkId/plans', lookup('PREPAID'));
bills.delete('/bills/links/:linkId', async (req, res) => {
  const id = z.uuid().parse(req.params.linkId);
  const actor = res.locals.actor;
  await db.$transaction(async tx => {
    await tx.billLink.update({ where: { id, householdId: actor.householdId }, data: { status: 'UNLINKED' } });
    await audit(tx, actor, 'UNLINKED', { linkId: id });
  });
  res.sendStatus(204);
});
