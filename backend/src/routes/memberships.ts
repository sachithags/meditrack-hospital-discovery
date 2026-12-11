import { Router } from 'express';
import { createMembership, listMemberships, updateMembership } from '../controllers/memberships';
import { requireAuth, requireHospitalAccess, requireRoles, requireTrustedOrigin } from '../middleware/auth';
import { asyncHandler } from '../middleware/errorHandler';

const router = Router();
router.use(requireAuth, requireHospitalAccess, requireRoles('Hospital Admin'));
router.get('/', asyncHandler(listMemberships));
router.post('/', requireTrustedOrigin, asyncHandler(createMembership));
router.patch('/:id', requireTrustedOrigin, asyncHandler(updateMembership));

export default router;
