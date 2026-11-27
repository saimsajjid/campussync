import type { FastifyRequest, FastifyReply } from 'fastify';
import jwt from 'jsonwebtoken';
import type { CurrentUser } from '@campussync/shared';
import { getJwtSecret } from '../config/security.js';

declare module 'fastify' {
  interface FastifyRequest {
    user?: CurrentUser;
  }
}

export async function authenticateUser(request: FastifyRequest, reply: FastifyReply) {
  const token = request.cookies.campussync_token ||
    (request.headers.authorization?.replace('Bearer ', ''));

  if (!token) {
    return reply.status(401).send({ error: 'Authentication required' });
  }

  try {
    const decoded = jwt.verify(token, getJwtSecret()) as CurrentUser;
    request.user = decoded;
  } catch (err) {
    return reply.status(401).send({ error: 'Invalid or expired token' });
  }
}
