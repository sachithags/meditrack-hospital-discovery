import type { AuthUser, HospitalContext } from './index';

declare global {
  namespace Express {
    interface Request {
      authUser?: AuthUser;
      sessionTokenHash?: string;
      hospitalContext?: HospitalContext;
    }
  }
}

export {};
