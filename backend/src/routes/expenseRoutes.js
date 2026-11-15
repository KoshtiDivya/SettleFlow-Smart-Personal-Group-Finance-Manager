import express from 'express';
import { protect } from '../middleware/authMiddleware.js';
import upload from '../middleware/uploadMiddleware.js';
import { validateBody } from '../middleware/validateRequest.js';
import { requireGroupMember } from '../middleware/groupMiddleware.js';
import {
  createExpenseSchema,
  updateExpenseSchema,
} from '../validators/expenseValidators.js';
import {
  createExpense,
  getGroupExpenses,
  getExpenseById,
  updateExpense,
  deleteExpense,
} from '../controllers/expenseController.js';

const router = express.Router({ mergeParams: true });

// All routes require authenticated user and group membership
router.use(protect);
router.use(requireGroupMember);

router.post(
  '/',
  upload.single('receipt'),
  validateBody(createExpenseSchema),
  createExpense
);

router.get('/', getGroupExpenses);
router.get('/:expenseId', getExpenseById);

router.patch(
  '/:expenseId',
  upload.single('receipt'),
  validateBody(updateExpenseSchema),
  updateExpense
);

router.delete('/:expenseId', deleteExpense);

export default router;

