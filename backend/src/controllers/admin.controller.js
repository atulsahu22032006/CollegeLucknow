import {
  adminCreateCollege,
  adminCreateCourse,
  adminCreateUniversity,
  adminDeleteCollege,
  adminDeleteCourse,
  adminDeleteUniversity,
  adminGetCollegeById,
  adminGetCourseById,
  adminGetUniversityById,
  adminListColleges,
  adminListCourses,
  adminListUniversities,
  adminUpdateCollege,
  adminUpdateCollegeStatus,
  adminUpdateCourse,
  adminUpdateCourseActive,
  adminUpdateUniversity,
  adminUpdateUniversityStatus,
} from '../services/admin/adminInstitution.service.js';
import {
  adminCreateAdmission,
  adminCreateFee,
  adminCreatePlacement,
  adminCreateProgram,
  adminDeleteAdmission,
  adminDeleteFee,
  adminDeletePlacement,
  adminDeleteProgram,
  adminGetAdmissionById,
  adminGetFeeById,
  adminGetPlacementById,
  adminGetProgramById,
  adminListAdmissions,
  adminListFees,
  adminListPlacements,
  adminListPrograms,
  adminUpdateAdmission,
  adminUpdateFee,
  adminUpdatePlacement,
  adminUpdateProgram,
  adminUpdateProgramStatus,
} from '../services/admin/adminAcademic.service.js';
import {
  adminCreateSource,
  adminDeleteReview,
  adminDeleteSource,
  adminGetEnquiryById,
  adminGetReviewById,
  adminGetSourceById,
  adminListEnquiries,
  adminListReviews,
  adminListSources,
  adminModerateReview,
  adminUpdateEnquiry,
  adminUpdateSource,
} from '../services/admin/adminOperations.service.js';
import { getAuditLogById, listAuditLogs } from '../services/auditLog.service.js';
import { sendSuccess } from '../utils/apiResponse.js';

const listHandler = (serviceFn, message) => async (req, res, next) => {
  try {
    const { items, meta } = await serviceFn(req.validated.query);
    return sendSuccess(res, { statusCode: 200, message, data: items, meta });
  } catch (error) {
    return next(error);
  }
};

const getHandler = (serviceFn, message) => async (req, res, next) => {
  try {
    const data = await serviceFn(req.params.id);
    return sendSuccess(res, { statusCode: 200, message, data });
  } catch (error) {
    return next(error);
  }
};

const createHandler = (serviceFn, message) => async (req, res, next) => {
  try {
    const data = await serviceFn(req, req.body);
    return sendSuccess(res, { statusCode: 201, message, data });
  } catch (error) {
    return next(error);
  }
};

const updateHandler = (serviceFn, message) => async (req, res, next) => {
  try {
    const data = await serviceFn(req, req.params.id, req.body);
    return sendSuccess(res, { statusCode: 200, message, data });
  } catch (error) {
    return next(error);
  }
};

const statusHandler = (serviceFn, field, message) => async (req, res, next) => {
  try {
    const data = await serviceFn(req, req.params.id, req.body[field]);
    return sendSuccess(res, { statusCode: 200, message, data });
  } catch (error) {
    return next(error);
  }
};

const deleteHandler = (serviceFn, message) => async (req, res, next) => {
  try {
    await serviceFn(req, req.params.id);
    return sendSuccess(res, { statusCode: 200, message, data: null });
  } catch (error) {
    return next(error);
  }
};

// Colleges
export const listColleges = listHandler(adminListColleges, 'Colleges fetched successfully.');
export const getCollege = getHandler(adminGetCollegeById, 'College fetched successfully.');
export const createCollege = createHandler(adminCreateCollege, 'College created successfully.');
export const updateCollege = updateHandler(adminUpdateCollege, 'College updated successfully.');
export const updateCollegeStatus = statusHandler(adminUpdateCollegeStatus, 'status', 'College status updated successfully.');
export const deleteCollege = deleteHandler(adminDeleteCollege, 'College deleted successfully.');

// Universities
export const listUniversities = listHandler(adminListUniversities, 'Universities fetched successfully.');
export const getUniversity = getHandler(adminGetUniversityById, 'University fetched successfully.');
export const createUniversity = createHandler(adminCreateUniversity, 'University created successfully.');
export const updateUniversity = updateHandler(adminUpdateUniversity, 'University updated successfully.');
export const updateUniversityStatus = statusHandler(adminUpdateUniversityStatus, 'status', 'University status updated successfully.');
export const deleteUniversity = deleteHandler(adminDeleteUniversity, 'University deleted successfully.');

// Courses
export const listCourses = listHandler(adminListCourses, 'Courses fetched successfully.');
export const getCourse = getHandler(adminGetCourseById, 'Course fetched successfully.');
export const createCourse = createHandler(adminCreateCourse, 'Course created successfully.');
export const updateCourse = updateHandler(adminUpdateCourse, 'Course updated successfully.');
export const updateCourseStatus = statusHandler(adminUpdateCourseActive, 'isActive', 'Course status updated successfully.');
export const deleteCourse = deleteHandler(adminDeleteCourse, 'Course deleted successfully.');

// Programs
export const listPrograms = listHandler(adminListPrograms, 'Programs fetched successfully.');
export const getProgram = getHandler(adminGetProgramById, 'Program fetched successfully.');
export const createProgram = createHandler(adminCreateProgram, 'Program created successfully.');
export const updateProgram = updateHandler(adminUpdateProgram, 'Program updated successfully.');
export const updateProgramStatus = statusHandler(adminUpdateProgramStatus, 'status', 'Program status updated successfully.');
export const deleteProgram = deleteHandler(adminDeleteProgram, 'Program deleted successfully.');

// Fees
export const listFees = listHandler(adminListFees, 'Fees fetched successfully.');
export const getFee = getHandler(adminGetFeeById, 'Fee record fetched successfully.');
export const createFee = createHandler(adminCreateFee, 'Fee record created successfully.');
export const updateFee = updateHandler(adminUpdateFee, 'Fee record updated successfully.');
export const deleteFee = deleteHandler(adminDeleteFee, 'Fee record deleted successfully.');

// Admissions
export const listAdmissions = listHandler(adminListAdmissions, 'Admissions fetched successfully.');
export const getAdmission = getHandler(adminGetAdmissionById, 'Admission record fetched successfully.');
export const createAdmission = createHandler(adminCreateAdmission, 'Admission record created successfully.');
export const updateAdmission = updateHandler(adminUpdateAdmission, 'Admission record updated successfully.');
export const deleteAdmission = deleteHandler(adminDeleteAdmission, 'Admission record deleted successfully.');

// Placements
export const listPlacements = listHandler(adminListPlacements, 'Placements fetched successfully.');
export const getPlacement = getHandler(adminGetPlacementById, 'Placement record fetched successfully.');
export const createPlacement = createHandler(adminCreatePlacement, 'Placement record created successfully.');
export const updatePlacement = updateHandler(adminUpdatePlacement, 'Placement record updated successfully.');
export const deletePlacement = deleteHandler(adminDeletePlacement, 'Placement record deleted successfully.');

// Reviews
export const listReviews = listHandler(adminListReviews, 'Reviews fetched successfully.');
export const getReview = getHandler(adminGetReviewById, 'Review fetched successfully.');
export const moderateReview = updateHandler(adminModerateReview, 'Review moderated successfully.');
export const deleteReview = deleteHandler(adminDeleteReview, 'Review deleted successfully.');

// Enquiries
export const listEnquiries = listHandler(adminListEnquiries, 'Enquiries fetched successfully.');
export const getEnquiry = getHandler(adminGetEnquiryById, 'Enquiry fetched successfully.');
export const updateEnquiry = updateHandler(adminUpdateEnquiry, 'Enquiry updated successfully.');

// Sources
export const listSources = listHandler(adminListSources, 'Sources fetched successfully.');
export const getSource = getHandler(adminGetSourceById, 'Source fetched successfully.');
export const createSource = createHandler(adminCreateSource, 'Source created successfully.');
export const updateSource = updateHandler(adminUpdateSource, 'Source updated successfully.');
export const deleteSource = deleteHandler(adminDeleteSource, 'Source deleted successfully.');

// Audit Logs (read-only)
export const listAdminAuditLogs = listHandler(listAuditLogs, 'Audit logs fetched successfully.');
export const getAdminAuditLog = getHandler(getAuditLogById, 'Audit log fetched successfully.');
