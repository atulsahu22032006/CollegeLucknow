import {
  getPublishedProgramById,
  listPublishedPrograms,
} from '../services/program.service.js';
import { sendSuccess } from '../utils/apiResponse.js';

export const listPrograms = async (req, res, next) => {
  try {
    const { items, meta } = await listPublishedPrograms(req.validated.query);

    return sendSuccess(res, {
      statusCode: 200,
      message: 'Programs fetched successfully.',
      data: items,
      meta,
    });
  } catch (error) {
    return next(error);
  }
};

export const getProgramById = async (req, res, next) => {
  try {
    const program = await getPublishedProgramById(req.params.id);

    return sendSuccess(res, {
      statusCode: 200,
      message: 'Program details fetched successfully.',
      data: program,
    });
  } catch (error) {
    return next(error);
  }
};
