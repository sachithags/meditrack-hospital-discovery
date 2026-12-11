import { Router } from 'express';
import {
  comparePublicHospitals,
  getPublicHospitalDetails,
  listMaternityHospitals,
  listPublicEquipmentAvailability,
  listPublicHospitals,
} from '../controllers/publicDiscovery';
import { asyncHandler } from '../middleware/errorHandler';

const router = Router();

// Strictly read-only public discovery endpoints (no POST, PUT, PATCH, or DELETE).
router.get('/hospitals', asyncHandler(listPublicHospitals));
router.get('/hospitals/:idOrSlug', asyncHandler(getPublicHospitalDetails));
router.get('/maternity', asyncHandler(listMaternityHospitals));
router.get('/compare', asyncHandler(comparePublicHospitals));
router.get('/equipment', asyncHandler(listPublicEquipmentAvailability));

export default router;

