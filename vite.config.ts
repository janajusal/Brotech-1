import fs from 'node:fs';
import path from 'node:path';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import dotenv from 'dotenv';
import { defineConfig, type Plugin } from 'vite';
import type { ApiBindings } from './src/db/types';

function loadDevBindings(): ApiBindings {
  const vars: Record<string, string> = {};
  for (const fname of ['.env', '.dev.vars']) {
    const fpath = path.resolve(process.cwd(), fname);
    if (fs.existsSync(fpath)) {
      Object.assign(vars, dotenv.parse(fs.readFileSync(fpath)));
    }
  }
  return {
    DATABASE_URL: process.env.DATABASE_URL || vars.DATABASE_URL,
    AUTH_SECRET: process.env.AUTH_SECRET || vars.AUTH_SECRET,
    ADMIN_EMAIL: process.env.ADMIN_EMAIL || vars.ADMIN_EMAIL,
    ADMIN_PASSWORD: process.env.ADMIN_PASSWORD || vars.ADMIN_PASSWORD,
  };
}

function broTechLocalApiPlugin(): Plugin {
  return {
    name: 'brotech-local-api-dev',
    configureServer(server) {
      const bindings = loadDevBindings();
      const usingNeon = Boolean(bindings.DATABASE_URL);
      let apiAppPromise: Promise<{ fetch: (req: Request, env: ApiBindings) => Promise<Response> | Response }> | null = null;

      async function getApiApp() {
        if (!apiAppPromise) {
          apiAppPromise = (async () => {
            const [{ createApiApp }, { createNeonDb }, { getLocalDevDb }] = await Promise.all([
              import('./src/server/app'),
              import('./src/db/neon'),
              import('./src/db/local-pg'),
            ]);
            return createApiApp(
              async () => {
                if (bindings.DATABASE_URL) {
                  return createNeonDb(bindings.DATABASE_URL);
                }
                return getLocalDevDb({
                  dataDir: path.resolve(process.cwd(), '.local-pgdata'),
                  env: bindings,
                });
              },
              usingNeon ? 'vite-dev-neon-http' : 'vite-dev-local-postgres',
            );
          })();
        }
        return apiAppPromise;
      }

      server.middlewares.use(async (req, res, next) => {
        if (!req.url || !req.url.startsWith('/api')) {
          next();
          return;
        }

        try {
          const apiApp = await getApiApp();
          const host = req.headers.host || 'localhost:5189';
          const url = new URL(req.url, `http://${host}`);

          const headers = new Headers();
          for (const [k, v] of Object.entries(req.headers)) {
            if (typeof v === 'string') headers.set(k, v);
            else if (Array.isArray(v)) headers.set(k, v.join(', '));
          }

          let body: Buffer | undefined;
          if (req.method !== 'GET' && req.method !== 'HEAD') {
            const chunks: Buffer[] = [];
            for await (const chunk of req) {
              chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
            }
            if (chunks.length > 0) body = Buffer.concat(chunks);
          }

          const webRequest = new Request(url.toString(), {
            method: req.method,
            headers,
            body: body ? new Uint8Array(body) : undefined,
          });

          const webResponse = await apiApp.fetch(webRequest, bindings);

          res.statusCode = webResponse.status;
          const setCookies: string[] = [];
          webResponse.headers.forEach((value, key) => {
            if (key.toLowerCase() === 'set-cookie') {
              setCookies.push(value);
            } else {
              res.setHeader(key, value);
            }
          });
          if (setCookies.length > 0) {
            res.setHeader('set-cookie', setCookies);
          }

          const arrayBuf = await webResponse.arrayBuffer();
          res.end(Buffer.from(arrayBuf));
        } catch (err) {
          console.error('Dev API middleware error:', err);
          res.statusCode = 500;
          res.end(JSON.stringify({ error: 'Local API execution error' }));
        }
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), broTechLocalApiPlugin()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, 'src'),
    },
  },
  server: {
    host: true,
  },
});
