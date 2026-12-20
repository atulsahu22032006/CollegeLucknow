import {
  addToShortlist,
  getStudentShortlist,
  removeFromShortlist,
} from '../services/shortlist.service.js';
import { sendSuccess } from '../utils/apiResponse.js';

export const addShortlistItem = async (req, res, next) => {
  try {
    const item = await addToShortlist(req.user.id, req.body);

    return sendSuccess(res, {
      statusCode: 201,
      message: 'College added to shortlist.',
      data: item,
    });
  } catch (error) {
    return next(error);
  }
};

export const listShortlist = async (req, res, next) => {
  try {
    const { items, meta } = await getStudentShortlist(req.user.id, req.validated.query);

    return sendSuccess(res, {
      statusCode: 200,
      message: 'Shortlist fetched successfully.',
      data: items,
      meta,
    });
  } catch (error) {
    return next(error);
  }
};

export const deleteShortlistItem = async (req, res, next) => {
  try {
    await removeFromShortlist(req.user.id, req.params.collegeId);

    return sendSuccess(res, {
      statusCode: 200,
      message: 'College removed from shortlist.',
      data: null,
    });
  } catch (error) {
    return next(error);
  }
};
