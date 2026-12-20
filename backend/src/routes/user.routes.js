import { Router } from 'express';
import {
  addShortlistItem,
  deleteShortlistItem,
  listShortlist,
} from '../controllers/shortlist.controller.js';
import { authenticate, requireStudent } from '../middleware/auth.middleware.js';
import { verifyCsrf } from '../middleware/csrf.middleware.js';
import { validate } from '../middleware/validate.middleware.js';
import {
  addShortlistSchema,
  listShortlistQuerySchema,
} from '../validators/student.validator.js';

const router = Router();

router.use(authenticate, requireStudent);

router.post(
  '/me/shortlist',
  verifyCsrf,
  validate({ body: addShortlistSchema }),
  addShortlistItem
);
router.get(
  '/me/shortlist',
  validate({ query: listShortlistQuerySchema }),
  listShortlist
);
router.delete('/me/shortlist/:collegeId', verifyCsrf, deleteShortlistItem);

export default router;
