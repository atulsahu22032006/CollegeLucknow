import {
  getPublishedCollegeBySlug,
  listPublishedColleges,
} from '../services/college.service.js';
import { sendSuccess } from '../utils/apiResponse.js';

export const listColleges = async (req, res, next) => {
  try {
    const { items, meta } = await listPublishedColleges(req.validated.query);

    return sendSuccess(res, {
      statusCode: 200,
      message: 'Colleges fetched successfully.',
      data: items,
      meta,
    });
  } catch (error) {
    return next(error);
  }
};

export const getCollegeBySlug = async (req, res, next) => {
  try {
    const college = await getPublishedCollegeBySlug(req.validated.params.slug);

    return sendSuccess(res, {
      statusCode: 200,
      message: 'College details fetched successfully.',
      data: college,
    });
  } catch (error) {
    return next(error);
  }
};
