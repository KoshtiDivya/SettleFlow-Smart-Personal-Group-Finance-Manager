import express from 'express';
import { protect } from '../middleware/authMiddleware.js';
import upload from '../middleware/uploadMiddleware.js';
import { validateBody } from '../middleware/validateRequest.js';
import {
  createTransactionSchema,
  updateTransactionSchema,
  createBudgetSchema,
  updateBudgetSchema,
  createCategorySchema,
} from '../validators/personalValidators.js';

import {
  createTransaction,
  getTransactions,
  getTransactionById,
  updateTransaction,
  deleteTransaction,
} from '../controllers/personalTransactionController.js';

import {
  createBudget,
  getBudgets,
  getBudgetById,
  updateBudget,
  deleteBudget,
} from '../controllers/personalBudgetController.js';

import {
  getCategories,
  createCategory,
  deleteCategory,
} from '../controllers/personalCategoryController.js';

import { getMonthlyAnalytics } from '../controllers/personalAnalyticsController.js';

const router = express.Router();

// All routes are strictly protected by JWT authentication
router.use(protect);

// --- Transactions CRUD ---
router.post(
  '/transactions',
  upload.single('receipt'),
  validateBody(createTransactionSchema),
  createTransaction
);
router.get('/transactions', getTransactions);
router.get('/transactions/:id', getTransactionById);
router.patch(
  '/transactions/:id',
  upload.single('receipt'),
  validateBody(updateTransactionSchema),
  updateTransaction
);
router.delete('/transactions/:id', deleteTransaction);

// --- Budgets CRUD & Tracking ---
router.post('/budgets', validateBody(createBudgetSchema), createBudget);
router.get('/budgets', getBudgets);
router.get('/budgets/:id', getBudgetById);
router.patch('/budgets/:id', validateBody(updateBudgetSchema), updateBudget);
router.delete('/budgets/:id', deleteBudget);

// --- Categories ---
router.get('/categories', getCategories);
router.post('/categories', validateBody(createCategorySchema), createCategory);
router.delete('/categories/:id', deleteCategory);

// --- Monthly Analytics & Aggregations ---
router.get('/analytics/monthly', getMonthlyAnalytics);

export default router;

