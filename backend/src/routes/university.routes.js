import { Router } from 'express';
import {
  getUniversityBySlug,
  listUniversities,
} from '../controllers/university.controller.js';
import { validate } from '../middleware/validate.middleware.js';
import {
  listUniversitiesQuerySchema,
  slugParamSchema,
} from '../validators/discovery.validator.js';

const router = Router();

router.get('/', validate({ query: listUniversitiesQuerySchema }), listUniversities);
router.get('/:slug', validate({ params: slugParamSchema }), getUniversityBySlug);

export default router;
