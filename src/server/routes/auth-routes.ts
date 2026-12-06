import { eq } from 'drizzle-orm';
import { Hono } from 'hono';
import { setCookie } from 'hono/cookie';
import { z } from 'zod';
import { sessions, users } from '../../db/schema';
import {
  clearSessionCookie,
  createUserSession,
  registerUserAccount,
  resolveSessionUser,
  setSessionCookie,
  signSessionTokenForCookie,
  verifyUserCredentials,
} from '../auth';
import { mergeGuestCartIntoUserCart } from '../cart-service';
import { generateOpaqueToken } from '../crypto';
import type { RouteEnv } from './public';

export function createAuthRoutes() {
  const router = new Hono<RouteEnv>();

  // Auth.js-compatible providers endpoint
  router.get('/providers', (c) => {
    return c.json({
      credentials: {
        id: 'credentials',
        name: 'Email & Password',
        type: 'credentials',
        signinUrl: '/api/auth/signin',
        callbackUrl: '/api/auth/callback/credentials',
      },
    });
  });

  // Auth.js-compatible CSRF endpoint
  router.get('/csrf', (c) => {
    const csrfToken = generateOpaqueToken(24);
    const isSecure = new URL(c.req.url).protocol === 'https:';
    setCookie(c, 'brotech.csrf-token', csrfToken, {
      httpOnly: false,
      sameSite: 'Lax',
      secure: isSecure,
      path: '/',
      maxAge: 60 * 60 * 24,
    });
    return c.json({ csrfToken });
  });

  // Auth.js-compatible current session endpoint
  router.get('/session', async (c) => {
    const db = c.get('db');
    const { user } = await resolveSessionUser(c, db, c.env);
    return c.json({ user });
  });

  // Customer Registration
  router.post('/register', async (c) => {
    const db = c.get('db');
    const body = await c.req.json().catch(() => null);
    const schema = z.object({
      name: z.string().trim().min(2, 'Name must be at least 2 characters').max(80),
      email: z.string().trim().email('Please enter a valid email address'),
      password: z.string().min(8, 'Password must be at least 8 characters').max(128),
      phone: z.string().trim().min(8).max(20).optional().or(z.literal('')),
    });

    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return c.json(
        { error: parsed.error.issues[0]?.message ?? 'Invalid registration details.' },
        400,
      );
    }

    const email = parsed.data.email.toLowerCase();
    const existing = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.email, email))
      .limit(1);

    if (existing.length > 0) {
      return c.json({ error: 'An account with this email already exists.' }, 409);
    }

    const user = await registerUserAccount(db, {
      name: parsed.data.name,
      email,
      password: parsed.data.password,
      phone: parsed.data.phone || undefined,
    });

    const { sessionToken, expires } = await createUserSession(
      db,
      user.id,
      c.req.header('user-agent') ?? null,
    );
    const signedCookie = await signSessionTokenForCookie(sessionToken, c.env);
    setSessionCookie(c, signedCookie, expires);

    await mergeGuestCartIntoUserCart(c, db, c.env, user.id);

    return c.json({ user }, 201);
  });

  // Credentials Sign-In
  router.post('/signin', async (c) => {
    const db = c.get('db');
    const body = await c.req.json().catch(() => null);
    const schema = z.object({
      email: z.string().trim().email(),
      password: z.string().min(1),
    });

    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return c.json({ error: 'Valid email and password are required.' }, 400);
    }

    const user = await verifyUserCredentials(db, parsed.data.email, parsed.data.password);
    if (!user) {
      return c.json({ error: 'Invalid email or password.' }, 401);
    }

    const { sessionToken, expires } = await createUserSession(
      db,
      user.id,
      c.req.header('user-agent') ?? null,
    );
    const signedCookie = await signSessionTokenForCookie(sessionToken, c.env);
    setSessionCookie(c, signedCookie, expires);

    await mergeGuestCartIntoUserCart(c, db, c.env, user.id);

    return c.json({ user });
  });

  // Sign-Out (destroys DB session row + cookie)
  router.post('/signout', async (c) => {
    const db = c.get('db');
    const { sessionToken } = await resolveSessionUser(c, db, c.env);
    if (sessionToken) {
      await db.delete(sessions).where(eq(sessions.sessionToken, sessionToken));
    }
    clearSessionCookie(c);
    return c.json({ signedOut: true });
  });

  return router;
}
