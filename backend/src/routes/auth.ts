import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { currentUser, login, logout, registerHospitalAdmin } from '../controllers/auth';
import { requireAuth, requireTrustedOrigin } from '../middleware/auth';
import { asyncHandler, AppError } from '../middleware/errorHandler';

const router = Router();

const authenticationLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  handler: (_req, _res, next) => {
    next(new AppError('RATE_LIMITED', 429, 'Too many authentication attempts. Try again later.'));
  },
});

router.post('/register', requireTrustedOrigin, authenticationLimiter, asyncHandler(registerHospitalAdmin));
router.post('/login', requireTrustedOrigin, authenticationLimiter, asyncHandler(login));
router.post('/logout', requireTrustedOrigin, requireAuth, asyncHandler(logout));
router.get('/me', requireAuth, asyncHandler(currentUser));

export default router;
