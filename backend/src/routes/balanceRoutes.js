import express from 'express';
import { protect } from '../middleware/authMiddleware.js';
import { requireGroupMember } from '../middleware/groupMiddleware.js';
import {
  getGroupBalances,
  getMemberBalance,
  getBalanceSummary,
} from '../controllers/balanceController.js';

const router = express.Router({ mergeParams: true });

// All balance routes require authenticated user and group membership
router.use(protect);
router.use(requireGroupMember);

router.get('/', getGroupBalances);
router.get('/summary', getBalanceSummary);
router.get('/:userId', getMemberBalance);

export default router;

