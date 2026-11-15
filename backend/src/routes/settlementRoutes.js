import express from 'express';
import { protect } from '../middleware/authMiddleware.js';
import upload from '../middleware/uploadMiddleware.js';
import { validateBody } from '../middleware/validateRequest.js';
import { requireGroupMember } from '../middleware/groupMiddleware.js';
import {
  recordSettlementSchema,
  reverseSettlementSchema,
} from '../validators/settlementValidators.js';
import {
  recordSettlement,
  getGroupSettlements,
  getSettlementById,
  reverseSettlement,
} from '../controllers/settlementController.js';

const router = express.Router({ mergeParams: true });

// All settlement routes require authenticated user and group membership
router.use(protect);
router.use(requireGroupMember);

router.post(
  '/',
  upload.single('proof'),
  validateBody(recordSettlementSchema),
  recordSettlement
);

router.get('/', getGroupSettlements);
router.get('/:settlementId', getSettlementById);

// Reverse settlement (supports both POST .../reverse and DELETE ...)
router.post(
  '/:settlementId/reverse',
  validateBody(reverseSettlementSchema),
  reverseSettlement
);
router.delete('/:settlementId', reverseSettlement);

export default router;

