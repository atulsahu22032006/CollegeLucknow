import {
  getPublishedUniversityBySlug,
  listPublishedUniversities,
} from '../services/university.service.js';
import { sendSuccess } from '../utils/apiResponse.js';

export const listUniversities = async (req, res, next) => {
  try {
    const { items, meta } = await listPublishedUniversities(req.validated.query);

    return sendSuccess(res, {
      statusCode: 200,
      message: 'Universities fetched successfully.',
      data: items,
      meta,
    });
  } catch (error) {
    return next(error);
  }
};

export const getUniversityBySlug = async (req, res, next) => {
  try {
    const university = await getPublishedUniversityBySlug(req.validated.params.slug);

    return sendSuccess(res, {
      statusCode: 200,
      message: 'University details fetched successfully.',
      data: university,
    });
  } catch (error) {
    return next(error);
  }
};
