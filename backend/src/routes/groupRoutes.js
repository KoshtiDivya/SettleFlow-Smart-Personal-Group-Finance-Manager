import express from 'express';
import { protect } from '../middleware/authMiddleware.js';
import upload from '../middleware/uploadMiddleware.js';
import { validateBody } from '../middleware/validateRequest.js';
import {
  requireGroupMember,
  requireGroupAdmin,
} from '../middleware/groupMiddleware.js';
import {
  createGroupSchema,
  updateGroupSchema,
  joinGroupSchema,
  updateMemberRoleSchema,
  transferOwnershipSchema,
} from '../validators/groupValidators.js';
import {
  createGroup,
  getGroups,
  getGroupById,
  updateGroup,
  deleteGroup,
  getInviteCode,
  regenerateInviteCode,
  previewGroupByInviteCode,
  joinGroup,
  getGroupMembers,
  updateMemberRole,
  removeMember,
  leaveGroup,
  transferOwnership,
  getGroupActivityLogs,
} from '../controllers/groupController.js';

// Sub-resource routers
import expenseRoutes from './expenseRoutes.js';
import settlementRoutes from './settlementRoutes.js';
import balanceRoutes from './balanceRoutes.js';

const router = express.Router();

// All group routes require valid JWT authentication
router.use(protect);

// --- Sub-resource Routing for Expenses, Settlements, and Balances ---
// Mount both :groupId and :id parameter names so both conventions resolve seamlessly
router.use('/:groupId/expenses', expenseRoutes);
router.use('/:id/expenses', expenseRoutes);

router.use('/:groupId/settlements', settlementRoutes);
router.use('/:id/settlements', settlementRoutes);

router.use('/:groupId/balances', balanceRoutes);
router.use('/:id/balances', balanceRoutes);

// --- Group CRUD & Discovery ---
router.post(
  '/',
  upload.single('avatar'),
  validateBody(createGroupSchema),
  createGroup
);

router.get('/', getGroups);

// Preview and join via invitation code
router.get('/join/:inviteCode', previewGroupByInviteCode);
router.post('/join', validateBody(joinGroupSchema), joinGroup);

// --- Specific Group Resource Operations ---
router.get('/:id', requireGroupMember, getGroupById);

router.patch(
  '/:id',
  requireGroupMember,
  requireGroupAdmin,
  upload.single('avatar'),
  validateBody(updateGroupSchema),
  updateGroup
);

router.delete('/:id', requireGroupMember, requireGroupAdmin, deleteGroup);

// --- Invitations ---
router.get('/:id/invite', requireGroupMember, getInviteCode);
router.post('/:id/invite/regenerate', requireGroupMember, requireGroupAdmin, regenerateInviteCode);

// --- Member Management ---
router.get('/:id/members', requireGroupMember, getGroupMembers);

router.patch(
  '/:id/members/:userId/role',
  requireGroupMember,
  requireGroupAdmin,
  validateBody(updateMemberRoleSchema),
  updateMemberRole
);

router.delete(
  '/:id/members/:userId',
  requireGroupMember,
  requireGroupAdmin,
  removeMember
);

router.post('/:id/leave', requireGroupMember, leaveGroup);

router.post(
  '/:id/transfer-ownership',
  requireGroupMember,
  requireGroupAdmin,
  validateBody(transferOwnershipSchema),
  transferOwnership
);

// --- Activity Audit Logs ---
router.get('/:id/activity', requireGroupMember, getGroupActivityLogs);

export default router;
