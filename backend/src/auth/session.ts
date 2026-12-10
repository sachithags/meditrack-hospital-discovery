import { createHash, randomBytes } from 'node:crypto';
import type { Request, Response } from 'express';

export const sessionCookieName = 'meditrack_session';
export const sessionLifetimeSeconds = 60 * 60 * 12;

export const createSessionToken = (): string => randomBytes(32).toString('base64url');

export const hashSessionToken = (token: string): string =>
  createHash('sha256').update(token).digest('hex');

const readCookie = (request: Request, name: string): string | null => {
  const cookieHeader = request.headers.cookie;
  if (!cookieHeader) return null;
  for (const part of cookieHeader.split(';')) {
    const separator = part.indexOf('=');
    if (separator < 0 || part.slice(0, separator).trim() !== name) continue;
    try {
      return decodeURIComponent(part.slice(separator + 1).trim());
    } catch {
      return null;
    }
  }
  return null;
};

export const getSessionToken = (request: Request): string | null =>
  readCookie(request, sessionCookieName);

const cookieOptions = () => {
  const production = process.env.NODE_ENV === 'production';
  return [
    'Path=/',
    'HttpOnly',
    `Max-Age=${sessionLifetimeSeconds}`,
    `SameSite=${production ? 'None' : 'Lax'}`,
    ...(production ? ['Secure'] : []),
  ].join('; ');
};

export const setSessionCookie = (response: Response, token: string): void => {
  response.append('Set-Cookie', `${sessionCookieName}=${encodeURIComponent(token)}; ${cookieOptions()}`);
};

export const clearSessionCookie = (response: Response): void => {
  const production = process.env.NODE_ENV === 'production';
  response.append(
    'Set-Cookie',
    `${sessionCookieName}=; Path=/; HttpOnly; Max-Age=0; SameSite=${production ? 'None' : 'Lax'}${production ? '; Secure' : ''}`,
  );
};

