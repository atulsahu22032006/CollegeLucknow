import { Router } from 'express';
import {
  getCollegeBySlug,
  listColleges,
} from '../controllers/college.controller.js';
import { validate } from '../middleware/validate.middleware.js';
import {
  listCollegesQuerySchema,
  slugParamSchema,
} from '../validators/discovery.validator.js';

const router = Router();

router.get('/', validate({ query: listCollegesQuerySchema }), listColleges);
router.get('/:slug', validate({ params: slugParamSchema }), getCollegeBySlug);

export default router;
