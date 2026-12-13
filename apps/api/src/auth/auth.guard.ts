import { CanActivate, ExecutionContext, Injectable, Logger, UnauthorizedException } from '@nestjs/common';
import { createHmac, timingSafeEqual } from 'crypto';
import { Request } from 'express';

interface TokenPayload {
  sub: string;
  email?: string;
  exp: number;
}

function b64urlToBuffer(input: string): Buffer {
  return Buffer.from(input.replace(/-/g, '+').replace(/_/g, '/'), 'base64');
}

/**
 * Verifies the short-lived HS256 token that the web app signs after a Better Auth
 * sign-in. The token travels in the Authorization header, or in a `token` query
 * parameter for the SSE stream (EventSource cannot set headers).
 *
 * With no API_AUTH_SECRET the guard is open for local development only; in
 * production (NODE_ENV=production or on Vercel) it rejects every request.
 */
@Injectable()
export class AuthGuard implements CanActivate {
  private readonly logger = new Logger(AuthGuard.name);
  private warned = false;

  canActivate(context: ExecutionContext): boolean {
    const secret = process.env.API_AUTH_SECRET?.trim();
    const isProd = process.env.NODE_ENV === 'production' || Boolean(process.env.VERCEL);

    if (!secret) {
      if (isProd) throw new UnauthorizedException('Server auth is not configured.');
      if (!this.warned) {
        this.logger.warn('API_AUTH_SECRET is not set: API routes are open (development only).');
        this.warned = true;
      }
      return true;
    }

    const req = context.switchToHttp().getRequest<Request>();
    const header = req.headers.authorization;
    const queryToken = typeof req.query.token === 'string' ? req.query.token : undefined;
    const token = header?.startsWith('Bearer ') ? header.slice(7).trim() : queryToken;
    if (!token) throw new UnauthorizedException('Sign in to use Threadsight.');

    const payload = this.verify(token, secret);
    if (!payload) throw new UnauthorizedException('Your session expired. Sign in again.');
    (req as Request & { user?: TokenPayload }).user = payload;
    return true;
  }

  private verify(token: string, secret: string): TokenPayload | null {
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    const [header, body, signature] = parts;
    try {
      const head = JSON.parse(b64urlToBuffer(header).toString('utf-8')) as { alg?: string };
      if (head.alg !== 'HS256') return null;

      const expected = createHmac('sha256', secret).update(`${header}.${body}`).digest();
      const actual = b64urlToBuffer(signature);
      if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) return null;

      const payload = JSON.parse(b64urlToBuffer(body).toString('utf-8')) as TokenPayload;
      if (!payload.sub || typeof payload.exp !== 'number' || payload.exp * 1000 < Date.now()) return null;
      return payload;
    } catch {
      return null;
    }
  }
}
