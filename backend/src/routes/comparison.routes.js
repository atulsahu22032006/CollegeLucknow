import { Router } from 'express';
import {
  createStudentComparison,
  deleteComparison,
  getComparisonById,
  listComparisons,
} from '../controllers/comparison.controller.js';
import { authenticate, requireStudent } from '../middleware/auth.middleware.js';
import { verifyCsrf } from '../middleware/csrf.middleware.js';
import { validate } from '../middleware/validate.middleware.js';
import { MAX_COMPARISON_COLLEGES } from '../models/constants.js';
import { AppError } from '../utils/appError.js';
import {
  createComparisonSchema,
  listComparisonsQuerySchema,
} from '../validators/student.validator.js';

const router = Router();

const enforceComparisonLimit = (req, _res, next) => {
  if (Array.isArray(req.body?.collegeIds) && req.body.collegeIds.length > MAX_COMPARISON_COLLEGES) {
    return next(
      new AppError(
        `You can compare a maximum of ${MAX_COMPARISON_COLLEGES} colleges at a time.`,
        400,
        'COMPARISON_LIMIT_EXCEEDED'
      )
    );
  }
  return next();
};

router.use(authenticate, requireStudent);

router.post(
  '/',
  verifyCsrf,
  enforceComparisonLimit,
  validate({ body: createComparisonSchema }),
  createStudentComparison
);
router.get('/', validate({ query: listComparisonsQuerySchema }), listComparisons);
router.get('/:id', getComparisonById);
router.delete('/:id', verifyCsrf, deleteComparison);

export default router;
