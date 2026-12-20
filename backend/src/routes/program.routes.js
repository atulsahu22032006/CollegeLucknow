import { Router } from 'express';
import {
  getProgramById,
  listPrograms,
} from '../controllers/program.controller.js';
import { validate } from '../middleware/validate.middleware.js';
import { listProgramsQuerySchema } from '../validators/discovery.validator.js';

const router = Router();

router.get('/', validate({ query: listProgramsQuerySchema }), listPrograms);
router.get('/:id', getProgramById);

export default router;
