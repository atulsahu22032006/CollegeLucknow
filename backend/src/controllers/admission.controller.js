import { listPublicAdmissions } from '../services/admission.service.js';
import { sendSuccess } from '../utils/apiResponse.js';

export const listAdmissions = async (req, res, next) => {
  try {
    const { items, meta } = await listPublicAdmissions(req.validated.query);

    return sendSuccess(res, {
      statusCode: 200,
      message: 'Admissions fetched successfully.',
      data: items,
      meta,
    });
  } catch (error) {
    return next(error);
  }
};
