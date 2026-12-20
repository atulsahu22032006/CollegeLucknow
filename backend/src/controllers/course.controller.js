import {
  getActiveCourseBySlug,
  listActiveCourses,
} from '../services/course.service.js';
import { sendSuccess } from '../utils/apiResponse.js';

export const listCourses = async (req, res, next) => {
  try {
    const { items, meta } = await listActiveCourses(req.validated.query);

    return sendSuccess(res, {
      statusCode: 200,
      message: 'Courses fetched successfully.',
      data: items,
      meta,
    });
  } catch (error) {
    return next(error);
  }
};

export const getCourseBySlug = async (req, res, next) => {
  try {
    const course = await getActiveCourseBySlug(req.validated.params.slug);

    return sendSuccess(res, {
      statusCode: 200,
      message: 'Course details fetched successfully.',
      data: course,
    });
  } catch (error) {
    return next(error);
  }
};
