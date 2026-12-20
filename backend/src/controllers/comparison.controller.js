import {
  createComparison,
  deleteStudentComparison,
  getStudentComparisonById,
  listStudentComparisons,
} from '../services/comparison.service.js';
import { sendSuccess } from '../utils/apiResponse.js';

export const createStudentComparison = async (req, res, next) => {
  try {
    const comparison = await createComparison(req.user.id, req.body);

    return sendSuccess(res, {
      statusCode: 201,
      message: 'Comparison saved successfully.',
      data: comparison,
    });
  } catch (error) {
    return next(error);
  }
};

export const listComparisons = async (req, res, next) => {
  try {
    const { items, meta } = await listStudentComparisons(
      req.user.id,
      req.validated.query
    );

    return sendSuccess(res, {
      statusCode: 200,
      message: 'Saved comparisons fetched successfully.',
      data: items,
      meta,
    });
  } catch (error) {
    return next(error);
  }
};

export const getComparisonById = async (req, res, next) => {
  try {
    const comparison = await getStudentComparisonById(req.user.id, req.params.id);

    return sendSuccess(res, {
      statusCode: 200,
      message: 'Comparison fetched successfully.',
      data: comparison,
    });
  } catch (error) {
    return next(error);
  }
};

export const deleteComparison = async (req, res, next) => {
  try {
    await deleteStudentComparison(req.user.id, req.params.id);

    return sendSuccess(res, {
      statusCode: 200,
      message: 'Comparison deleted successfully.',
      data: null,
    });
  } catch (error) {
    return next(error);
  }
};
