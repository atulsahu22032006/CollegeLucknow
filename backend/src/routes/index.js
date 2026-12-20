import { Router } from 'express';
import healthRoutes from './health.routes.js';
import authRoutes from './auth.routes.js';
import collegeRoutes from './college.routes.js';
import universityRoutes from './university.routes.js';
import courseRoutes from './course.routes.js';
import programRoutes from './program.routes.js';
import admissionRoutes from './admission.routes.js';
import userRoutes from './user.routes.js';
import comparisonRoutes from './comparison.routes.js';
import adminRoutes from './admin.routes.js';

const router = Router();

router.use('/health', healthRoutes);
router.use('/auth', authRoutes);
router.use('/colleges', collegeRoutes);
router.use('/universities', universityRoutes);
router.use('/courses', courseRoutes);
router.use('/programs', programRoutes);
router.use('/admissions', admissionRoutes);
router.use('/users', userRoutes);
router.use('/comparisons', comparisonRoutes);
router.use('/admin', adminRoutes);

export default router;
