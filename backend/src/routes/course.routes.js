import { Router } from 'express';
import {
  getCourseBySlug,
  listCourses,
} from '../controllers/course.controller.js';
import { validate } from '../middleware/validate.middleware.js';
import {
  listCoursesQuerySchema,
  slugParamSchema,
} from '../validators/discovery.validator.js';

const router = Router();

router.get('/', validate({ query: listCoursesQuerySchema }), listCourses);
router.get('/:slug', validate({ params: slugParamSchema }), getCourseBySlug);

export default router;
