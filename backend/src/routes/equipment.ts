import { Router } from 'express';
import {
  createEquipment,
  deleteEquipment,
  getEquipment,
  listEquipment,
  updateEquipment,
} from '../controllers/equipment';
import { asyncHandler } from '../middleware/errorHandler';

const router = Router();

router.get('/', asyncHandler(listEquipment));
router.get('/:id', asyncHandler(getEquipment));
router.post('/', asyncHandler(createEquipment));
router.put('/:id', asyncHandler(updateEquipment));
router.delete('/:id', asyncHandler(deleteEquipment));

export default router;
