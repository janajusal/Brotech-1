import { and, eq, gt } from 'drizzle-orm';
import type { Context } from 'hono';
import { deleteCookie, getCookie, setCookie } from 'hono/cookie';
import type { AppDatabase, ApiBindings } from '../db/types';
import { sessions, users } from '../db/schema';
import {
  generateOpaqueToken,
  hashPassword,
  signToken,
  verifyPassword,
  verifySignedToken,
} from './crypto';

export const SESSION_COOKIE_NAME = 'brotech.session-token';
export const GUEST_CART_COOKIE_NAME = 'brotech.cart-token';
const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 14; // 14 days
const DEFAULT_DEV_SECRET = 'brotech-local-dev-auth-secret-change-in-cloudflare-env';

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  role: 'customer' | 'admin';
  image: string | null;
  createdAt: Date;
}

export function getAuthSecret(env: ApiBindings): string {
  return env.AUTH_SECRET && env.AUTH_SECRET.length >= 16
    ? env.AUTH_SECRET
    : DEFAULT_DEV_SECRET;
}

export async function createUserSession(
  db: AppDatabase,
  userId: string,
  userAgent: string | null,
): Promise<{ sessionToken: string; expires: Date }> {
  const sessionToken = generateOpaqueToken(32);
  const expires = new Date(Date.now() + SESSION_TTL_MS);
  await db.insert(sessions).values({
    sessionToken,
    userId,
    expires,
    userAgent: userAgent ?? undefined,
  });
  return { sessionToken, expires };
}

export function setSessionCookie(
  c: Context,
  signedSessionToken: string,
  expires: Date,
) {
  const isSecure = new URL(c.req.url).protocol === 'https:';
  setCookie(c, SESSION_COOKIE_NAME, signedSessionToken, {
    httpOnly: true,
    sameSite: 'Lax',
    secure: isSecure,
    path: '/',
    expires,
  });
}

export function clearSessionCookie(c: Context) {
  deleteCookie(c, SESSION_COOKIE_NAME, { path: '/' });
}

export async function resolveSessionUser(
  c: Context,
  db: AppDatabase,
  env: ApiBindings,
): Promise<{ user: AuthUser | null; sessionToken: string | null }> {
  const rawCookie = getCookie(c, SESSION_COOKIE_NAME);
  if (!rawCookie) return { user: null, sessionToken: null };

  const verifiedToken = await verifySignedToken(rawCookie, getAuthSecret(env));
  if (!verifiedToken) return { user: null, sessionToken: null };

  const now = new Date();
  const rows = await db
    .select({
      sessionToken: sessions.sessionToken,
      expires: sessions.expires,
      id: users.id,
      name: users.name,
      email: users.email,
      phone: users.phone,
      role: users.role,
      image: users.image,
      isActive: users.isActive,
      createdAt: users.createdAt,
    })
    .from(sessions)
    .innerJoin(users, eq(sessions.userId, users.id))
    .where(and(eq(sessions.sessionToken, verifiedToken), gt(sessions.expires, now)))
    .limit(1);

  if (rows.length === 0 || !rows[0].isActive) {
    return { user: null, sessionToken: null };
  }

  const row = rows[0];
  return {
    sessionToken: row.sessionToken,
    user: {
      id: row.id,
      name: row.name,
      email: row.email,
      phone: row.phone,
      role: row.role,
      image: row.image,
      createdAt: row.createdAt,
    },
  };
}

export async function registerUserAccount(
  db: AppDatabase,
  input: { name: string; email: string; password: string; phone?: string },
): Promise<AuthUser> {
  const normalizedEmail = input.email.trim().toLowerCase();
  const passwordHash = await hashPassword(input.password);
  const [inserted] = await db
    .insert(users)
    .values({
      name: input.name.trim(),
      email: normalizedEmail,
      passwordHash,
      phone: input.phone?.trim() || null,
      role: 'customer',
      emailVerified: new Date(),
    })
    .returning();

  return {
    id: inserted.id,
    name: inserted.name,
    email: inserted.email,
    phone: inserted.phone,
    role: inserted.role,
    image: inserted.image,
    createdAt: inserted.createdAt,
  };
}

export async function verifyUserCredentials(
  db: AppDatabase,
  email: string,
  password: string,
): Promise<AuthUser | null> {
  const normalizedEmail = email.trim().toLowerCase();
  const rows = await db
    .select()
    .from(users)
    .where(eq(users.email, normalizedEmail))
    .limit(1);

  if (rows.length === 0) return null;
  const userRow = rows[0];
  if (!userRow.isActive || !userRow.passwordHash) return null;

  const valid = await verifyPassword(password, userRow.passwordHash);
  if (!valid) return null;

  return {
    id: userRow.id,
    name: userRow.name,
    email: userRow.email,
    phone: userRow.phone,
    role: userRow.role,
    image: userRow.image,
    createdAt: userRow.createdAt,
  };
}

export async function signSessionTokenForCookie(
  sessionToken: string,
  env: ApiBindings,
): Promise<string> {
  return signToken(sessionToken, getAuthSecret(env));
}
