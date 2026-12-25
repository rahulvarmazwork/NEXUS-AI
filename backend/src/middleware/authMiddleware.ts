import type { Request, Response, NextFunction } from 'express';
import type { AppRole, AuthUser } from '../../../shared/types/auth.ts';
import { isAllowedRequestOrigin } from '../config/cors.ts';
import { resolveSessionFromReq } from '../services/sessionService.ts';

export interface AuthedRequest extends Request {
  authUser?: AuthUser;
  authSessionId?: string;
}

export function requireAuth(req: AuthedRequest, res: Response, next: NextFunction) {
  const resolved = resolveSessionFromReq(req);
  if (!resolved) {
    res.status(401).json({ error: 'Authentication required. Please sign in to continue.' });
    return;
  }
  req.authUser = resolved.user;
  req.authSessionId = resolved.sessionId;
  next();
}

export function requireRole(...roles: AppRole[]) {
  return (req: AuthedRequest, res: Response, next: NextFunction) => {
    if (!req.authUser) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    if (!roles.includes(req.authUser.role)) {
      res.status(403).json({ error: 'You do not have permission to perform this action.' });
      return;
    }
    next();
  };
}

export function requireCsrfOrigin(req: Request, res: Response, next: NextFunction) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
    next();
    return;
  }
  const xrw = typeof req.headers['x-requested-with'] === 'string' ? req.headers['x-requested-with'] : undefined;
  const fwdHost = typeof req.headers['x-forwarded-host'] === 'string' ? req.headers['x-forwarded-host'] : undefined;
  if (!isAllowedRequestOrigin(req.headers.origin, req.headers.host, fwdHost, xrw)) {
    res.status(403).json({ error: 'Forbidden request origin (CSRF protection).' });
    return;
  }
  next();
}
