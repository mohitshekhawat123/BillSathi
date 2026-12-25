import { randomUUID, timingSafeEqual } from 'node:crypto';
import { Router } from 'express';
import { Role, type Prisma } from '@prisma/client';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { ApiError, audit, db, hash, jwtSecret, secret, type Identity } from './core';

const issuer = 'billsaathi-api';
const audience = 'billsaathi-android';
const unauthorized = () => new ApiError(401, 'UNAUTHORIZED');
const label = z.string().trim().min(1).max(80);
const credential = z.string().min(1).max(128);
const refreshBody = z.strictObject({ refreshToken: credential });
const claims = z.object({
  householdId: z.uuid(), deviceId: z.uuid(), userId: z.uuid(), role: z.enum(Role),
});

async function identity(tx: Prisma.TransactionClient, deviceId: string, householdId: string) {
  const device = await tx.device.findFirst({ where: { id: deviceId, householdId, revokedAt: null } });
  if (!device?.userId) throw unauthorized();
  const userId = device.userId;
  const member = await tx.householdMember.findUnique({ where: { householdId_userId: { householdId, userId } } });
  if (!member) throw unauthorized();
  return { deviceId, householdId, userId, role: member.role };
}

async function issue(tx: Prisma.TransactionClient, actor: Identity, familyId: string = randomUUID(), previous?: string) {
  const { deviceId, householdId } = actor;
  const refreshToken = secret();
  const token = await tx.refreshToken.create({ data: {
    deviceId, familyId, tokenHash: hash(refreshToken), expiresAt: new Date(Date.now() + 30 * 86400000),
  } });
  if (previous) await tx.refreshToken.update({
    where: { id: previous, deviceId }, data: { revokedAt: new Date(), replacedByTokenId: token.id },
  });
  await tx.device.update({ where: { id: deviceId, householdId, revokedAt: null }, data: { lastSeenAt: new Date() } });
  const accessToken = jwt.sign(actor, jwtSecret, { issuer, audience, algorithm: 'HS256', expiresIn: '15m' });
  return { accessToken, refreshToken, expiresIn: 900 };
}

export const auth = Router();
auth.post('/households/enroll', async (req, res) => {
  const input = z.strictObject({
    householdName: label, ownerDisplayName: label, deviceName: label, platform: label,
  }).parse(req.body);
  const deviceSecret = secret();
  const result = await db.$transaction(async tx => {
    const { id: householdId } = await tx.household.create({ data: { name: input.householdName } });
    const { id: userId } = await tx.user.create({ data: { displayName: input.ownerDisplayName } });
    const role = Role.OWNER;
    await tx.householdMember.create({ data: { userId, householdId, role } });
    const { id: deviceId } = await tx.device.create({ data: {
      householdId, userId, name: input.deviceName, platform: input.platform, deviceSecretHash: hash(deviceSecret),
    } });
    const actor = { householdId, deviceId, userId, role };
    await audit(tx, actor, 'ENROLLED');
    return { ...actor, deviceSecret, ...await issue(tx, actor) };
  });
  res.status(201).json(result);
});

auth.post('/auth/device-token', async (req, res) => {
  const { deviceId, deviceSecret } = z.strictObject({ deviceId: z.uuid(), deviceSecret: credential }).parse(req.body);
  const device = await db.device.findUnique({ where: { id: deviceId } });
  if (!device || !timingSafeEqual(Buffer.from(device.deviceSecretHash), Buffer.from(hash(deviceSecret)))) throw unauthorized();
  res.json(await db.$transaction(async tx => issue(tx, await identity(tx, deviceId, device.householdId))));
});

auth.post('/auth/refresh', async (req, res) => {
  const tokenHash = hash(refreshBody.parse(req.body).refreshToken);
  const result = await db.$transaction(async tx => {
    // Lock the device first so replay cannot race a descendant rotation or device revocation.
    await tx.$queryRaw`SELECT d.id FROM "Device" d JOIN "RefreshToken" t ON t."deviceId" = d.id
      WHERE t."tokenHash" = ${tokenHash} FOR UPDATE OF d`;
    await tx.$queryRaw`SELECT id FROM "RefreshToken" WHERE "tokenHash" = ${tokenHash} FOR UPDATE`;
    const token = await tx.refreshToken.findUnique({ where: { tokenHash }, include: { device: true } });
    if (!token) throw unauthorized();
    const { familyId, deviceId, device: { householdId } } = token;
    if (token.replacedByTokenId) {
      await tx.refreshToken.updateMany({ where: { deviceId, familyId, revokedAt: null }, data: { revokedAt: new Date() } });
      await audit(tx, { householdId, deviceId }, 'REFRESH_REUSE');
      return null;
    }
    if (token.revokedAt || token.expiresAt <= new Date()) throw unauthorized();
    return issue(tx, await identity(tx, deviceId, householdId), familyId, token.id);
  });
  if (!result) throw unauthorized();
  res.json(result);
});

auth.post('/auth/logout', async (req, res) => {
  const tokenHash = hash(refreshBody.parse(req.body).refreshToken);
  await db.refreshToken.updateMany({ where: { tokenHash, revokedAt: null }, data: { revokedAt: new Date() } });
  res.sendStatus(204);
});

export const privateRoutes = Router();
privateRoutes.use(async (req, res, next) => {
  let payload;
  try {
    const token = req.get('authorization')?.match(/^Bearer (\S+)$/i)?.[1];
    payload = claims.parse(jwt.verify(token ?? '', jwtSecret, { issuer, audience, algorithms: ['HS256'] }));
  } catch { throw unauthorized(); }
  const actor = await identity(db, payload.deviceId, payload.householdId);
  if (actor.userId !== payload.userId || actor.role !== payload.role) throw unauthorized();
  res.locals.actor = actor;
  next();
});
privateRoutes.get('/me', async (_, res) => {
  const { householdId, userId, deviceId, role } = res.locals.actor;
  const device = await db.device.findFirstOrThrow({
    where: { id: deviceId, householdId, userId, revokedAt: null },
    select: { id: true, name: true, platform: true, lastSeenAt: true, household: true,
      user: { select: { id: true, displayName: true } } },
  });
  const { household, user, ...summary } = device;
  res.json({ household, user, role, device: summary });
});
privateRoutes.delete('/devices/:deviceId', async (req, res) => {
  const actor = res.locals.actor;
  if (actor.role !== 'OWNER') throw new ApiError(403, 'OWNER_REQUIRED');
  const id = z.uuid().parse(req.params.deviceId);
  await db.$transaction(async tx => {
    const data = { revokedAt: new Date() };
    await tx.device.update({ where: { id, householdId: actor.householdId }, data });
    await tx.refreshToken.updateMany({ where: { deviceId: id, revokedAt: null }, data });
    await audit(tx, actor, 'DEVICE_REVOKED', { targetDeviceId: id });
  });
  res.sendStatus(204);
});
