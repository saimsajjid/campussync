import Fastify from 'fastify';
import cors from '@fastify/cors';
import cookie from '@fastify/cookie';
import fastifyStatic from '@fastify/static';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';

import { runMigrations } from './db/migrate.js';
import { seedDatabase } from './db/seed.js';
import { authRoutes } from './routes/auth.js';
import { syncRoutes } from './routes/sync.js';
import { conflictRoutes } from './routes/conflicts.js';
import { studentRoutes } from './routes/students.js';
import { adminRoutes } from './routes/admin.js';
import { demoRoutes } from './routes/demo.js';

dotenv.config();

import { validateProductionSecrets, DEFAULT_JWT_SECRET, INSECURE_JWT_SECRETS, getCookieSecret } from './config/security.js';
export { validateProductionSecrets, DEFAULT_JWT_SECRET, INSECURE_JWT_SECRETS };

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const fastify = Fastify({
  logger: {
    level: process.env.LOG_LEVEL || 'info',
  },
});

async function main() {
  try {
    // 0. Production Secret Enforcement
    validateProductionSecrets();

    // 1. Database Migrations & Initial Seed
    try {
      await runMigrations();
      await seedDatabase(false);
    } catch (dbErr) {
      console.warn('Database connection warning (will retry on incoming requests):', dbErr);
    }

    // 2. Middleware Plugins
    const allowedOrigins = process.env.ALLOWED_ORIGINS
      ? process.env.ALLOWED_ORIGINS.split(',').map((o) => o.trim())
      : process.env.NODE_ENV === 'production'
      ? ['https://campussync.ourfabrica.com', 'https://150.136.103.208.sslip.io']
      : true;

    await fastify.register(cors, {
      origin: allowedOrigins,
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    });

    await fastify.register(cookie, {
      secret: getCookieSecret(),
    });

    // 3. Register API Routes
    await fastify.register(authRoutes);
    await fastify.register(syncRoutes);
    await fastify.register(conflictRoutes);
    await fastify.register(studentRoutes);
    await fastify.register(adminRoutes);
    if (process.env.DEMO_MODE === 'true') {
      await fastify.register(demoRoutes);
    }

    // 4. Serve Single-Container Built Frontend if web/dist exists
    const webDistPath = path.resolve(__dirname, '../../web/dist');
    if (fs.existsSync(webDistPath)) {
      console.log(`Serving web assets from ${webDistPath}`);
      await fastify.register(fastifyStatic, {
        root: webDistPath,
        prefix: '/',
        setHeaders: (res, pathName) => {
          if (pathName.endsWith('sw.js') || pathName.includes('workbox-')) {
            res.setHeader('Service-Worker-Allowed', '/');
            res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
          }
        },
      });

      fastify.setNotFoundHandler((req, reply) => {
        const accept = req.headers.accept || '';
        const url = req.raw.url || '';
        const isApi = url.startsWith('/sync') || url.startsWith('/auth') || url.startsWith('/conflicts') ||
                      url.startsWith('/students') || url.startsWith('/admin') || url.startsWith('/demo') ||
                      url.startsWith('/events') || url.startsWith('/health') || url.startsWith('/config');

        if (req.method === 'GET' && accept.includes('text/html') && !isApi) {
          return reply.sendFile('index.html');
        }

        return reply.status(404).send({
          error: 'Endpoint not found',
          path: req.raw.url,
          statusCode: 404,
        });
      });
    }

    // 5. Start Listening
    const port = parseInt(process.env.PORT || '3050', 10);
    const host = process.env.HOST || '0.0.0.0';

    await fastify.listen({ port, host });
    console.log(`CampusSync backend listening on http://${host}:${port}`);
  } catch (err) {
    fastify.log.error(err);
    process.exit(1);
  }
}

const isMain = process.argv[1] && (process.argv[1].endsWith('index.ts') || process.argv[1].endsWith('index.js'));
if (isMain) {
  main();
}
