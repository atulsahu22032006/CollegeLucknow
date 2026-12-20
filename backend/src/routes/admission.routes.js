import { Router } from 'express';
import { listAdmissions } from '../controllers/admission.controller.js';
import { validate } from '../middleware/validate.middleware.js';
import { listAdmissionsQuerySchema } from '../validators/discovery.validator.js';

const router = Router();

router.get('/', validate({ query: listAdmissionsQuerySchema }), listAdmissions);

export default router;
