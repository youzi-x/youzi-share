import fastify, { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import cors from '@fastify/cors';
import helmet from '@fastify/helmet';
import cookie from '@fastify/cookie';
import jwt from '@fastify/jwt';
import multipart from '@fastify/multipart';
import rateLimit from '@fastify/rate-limit';
import fastifyStatic from '@fastify/static';
import path from 'path';
import fs from 'fs';

import { config } from './config/index.js';
import { authRoutes } from './routes/auth.routes.js';
import { uploadRoutes } from './routes/upload.routes.js';
import { fileRoutes } from './routes/file.routes.js';
import { shareRoutes } from './routes/share.routes.js';
import { statsRoutes } from './routes/stats.routes.js';
import { settingsRoutes } from './routes/settings.routes.js';
import { folderRoutes } from './routes/folder.routes.js';

declare module 'fastify' {
  interface FastifyInstance {
    authenticate: (request: FastifyRequest, reply: FastifyReply) => Promise<void>;
  }
}

export async function buildApp(): Promise<FastifyInstance> {
  const app = fastify({
    logger: {
      level: config.appEnv === 'production' ? 'info' : 'debug'
    },
    bodyLimit: 50 * 1024 * 1024 // 50MB limit per chunk/request body
  });

  // CORS
  await app.register(cors, {
    origin: true,
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS']
  });

  // Security Headers (Helmet)
  await app.register(helmet, {
    crossOriginResourcePolicy: false,
    contentSecurityPolicy: false, // Allows dynamic frontend script/style/qr code canvas
    hsts: false // Disable HSTS to allow direct HTTP access without browser HTTPS forced redirect
  });

  // Cookies
  await app.register(cookie);

  // JWT
  await app.register(jwt, {
    secret: config.jwtSecret
  });

  // Rate Limiter
  await app.register(rateLimit, {
    max: 200,
    timeWindow: '1 minute'
  });

  // Multipart for Chunk & Direct File Uploads
  await app.register(multipart, {
    limits: {
      fileSize: 50 * 1024 * 1024 // 50MB chunk size limit
    }
  });

  // Authentication Decorator
  app.decorate('authenticate', async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      // 1. Try Cookie
      const cookieToken = request.cookies.token;
      if (cookieToken) {
        const decoded = app.jwt.verify(cookieToken);
        (request as any).user = decoded;
        return;
      }

      // 2. Try Authorization Header
      const authHeader = request.headers.authorization;
      if (authHeader && authHeader.startsWith('Bearer ')) {
        const headerToken = authHeader.substring(7);
        const decoded = app.jwt.verify(headerToken);
        (request as any).user = decoded;
        return;
      }

      return reply.status(401).send({ error: '未授权访问，请先登录' });
    } catch (err) {
      return reply.status(401).send({ error: '身份凭证已过期或无效，请重新登录' });
    }
  });

  // Register API Routes
  await app.register(authRoutes, { prefix: '/api/auth' });
  await app.register(uploadRoutes, { prefix: '/api/upload' });
  await app.register(fileRoutes, { prefix: '/api/files' });
  await app.register(folderRoutes, { prefix: '/api/folders' });
  await app.register(shareRoutes, { prefix: '/api/share' });
  await app.register(statsRoutes, { prefix: '/api/stats' });
  await app.register(settingsRoutes, { prefix: '/api/settings' });

  // Serve static frontend files if production build directory exists
  const possibleDistPaths = [
    path.resolve(process.cwd(), '..', 'frontend', 'dist'),
    path.resolve(process.cwd(), 'frontend', 'dist'),
    path.resolve('/app', 'frontend', 'dist')
  ];

  for (const distPath of possibleDistPaths) {
    if (fs.existsSync(distPath)) {
      await app.register(fastifyStatic, {
        root: distPath,
        prefix: '/'
      });

      // SPA fallback
      const indexHtmlPath = path.resolve(distPath, 'index.html');
      app.setNotFoundHandler((request, reply) => {
        if (request.raw.url && request.raw.url.startsWith('/api')) {
          reply.status(404).send({ error: 'API Not Found' });
        } else if (fs.existsSync(indexHtmlPath)) {
          const html = fs.readFileSync(indexHtmlPath, 'utf8');
          reply.type('text/html').send(html);
        } else {
          reply.status(404).send({ error: 'Page Not Found' });
        }
      });
      break;
    }
  }

  return app;
}
