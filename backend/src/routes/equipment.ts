import { Router } from 'express';
import {
  createEquipment,
  deleteEquipment,
  getEquipment,
  listEquipment,
  updateEquipment,
} from '../controllers/equipment';
import { asyncHandler } from '../middleware/errorHandler';
import { requireAuth, requireHospitalAccess, requireRoles, requireTrustedOrigin } from '../middleware/auth';

const router = Router();

router.use(requireAuth, requireHospitalAccess);

router.get('/', asyncHandler(listEquipment));
router.get('/:id', asyncHandler(getEquipment));
router.post('/', requireTrustedOrigin, requireRoles('Hospital Admin', 'Hospital Manager', 'Department Manager'), asyncHandler(createEquipment));
router.put('/:id', requireTrustedOrigin, requireRoles('Hospital Admin', 'Hospital Manager', 'Department Manager'), asyncHandler(updateEquipment));
router.delete('/:id', requireTrustedOrigin, requireRoles('Hospital Admin', 'Hospital Manager'), asyncHandler(deleteEquipment));

export default router;
