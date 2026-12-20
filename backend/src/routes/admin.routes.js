import { Router } from 'express';
import * as ctrl from '../controllers/admin.controller.js';
import { authenticate, requireAdmin } from '../middleware/auth.middleware.js';
import { verifyCsrf } from '../middleware/csrf.middleware.js';
import { validate } from '../middleware/validate.middleware.js';
import * as v from '../validators/admin.validator.js';

const router = Router();

// Every admin route requires an authenticated admin session; mutating methods also require CSRF.
router.use(authenticate, requireAdmin);

// 1. Colleges
router.get('/colleges', validate({ query: v.adminListCollegesQuery }), ctrl.listColleges);
router.get('/colleges/:id', ctrl.getCollege);
router.post('/colleges', verifyCsrf, validate({ body: v.adminCreateCollegeSchema }), ctrl.createCollege);
router.patch('/colleges/:id', verifyCsrf, validate({ body: v.adminUpdateCollegeSchema }), ctrl.updateCollege);
router.patch('/colleges/:id/status', verifyCsrf, validate({ body: v.adminStatusSchema }), ctrl.updateCollegeStatus);
router.delete('/colleges/:id', verifyCsrf, ctrl.deleteCollege);

// 2. Universities
router.get('/universities', validate({ query: v.adminListUniversitiesQuery }), ctrl.listUniversities);
router.get('/universities/:id', ctrl.getUniversity);
router.post('/universities', verifyCsrf, validate({ body: v.adminCreateUniversitySchema }), ctrl.createUniversity);
router.patch('/universities/:id', verifyCsrf, validate({ body: v.adminUpdateUniversitySchema }), ctrl.updateUniversity);
router.patch('/universities/:id/status', verifyCsrf, validate({ body: v.adminStatusSchema }), ctrl.updateUniversityStatus);
router.delete('/universities/:id', verifyCsrf, ctrl.deleteUniversity);

// 3. Courses
router.get('/courses', validate({ query: v.adminListCoursesQuery }), ctrl.listCourses);
router.get('/courses/:id', ctrl.getCourse);
router.post('/courses', verifyCsrf, validate({ body: v.adminCreateCourseSchema }), ctrl.createCourse);
router.patch('/courses/:id', verifyCsrf, validate({ body: v.adminUpdateCourseSchema }), ctrl.updateCourse);
router.patch('/courses/:id/status', verifyCsrf, validate({ body: v.adminActiveStatusSchema }), ctrl.updateCourseStatus);
router.delete('/courses/:id', verifyCsrf, ctrl.deleteCourse);

// 4. Programs
router.get('/programs', validate({ query: v.adminListProgramsQuery }), ctrl.listPrograms);
router.get('/programs/:id', ctrl.getProgram);
router.post('/programs', verifyCsrf, validate({ body: v.adminCreateProgramSchema }), ctrl.createProgram);
router.patch('/programs/:id', verifyCsrf, validate({ body: v.adminUpdateProgramSchema }), ctrl.updateProgram);
router.patch('/programs/:id/status', verifyCsrf, validate({ body: v.adminStatusSchema }), ctrl.updateProgramStatus);
router.delete('/programs/:id', verifyCsrf, ctrl.deleteProgram);

// 5. Fees
router.get('/fees', validate({ query: v.adminListFeesQuery }), ctrl.listFees);
router.get('/fees/:id', ctrl.getFee);
router.post('/fees', verifyCsrf, validate({ body: v.adminCreateFeeSchema }), ctrl.createFee);
router.patch('/fees/:id', verifyCsrf, validate({ body: v.adminUpdateFeeSchema }), ctrl.updateFee);
router.delete('/fees/:id', verifyCsrf, ctrl.deleteFee);

// 6. Admissions
router.get('/admissions', validate({ query: v.adminListAdmissionsQuery }), ctrl.listAdmissions);
router.get('/admissions/:id', ctrl.getAdmission);
router.post('/admissions', verifyCsrf, validate({ body: v.adminCreateAdmissionSchema }), ctrl.createAdmission);
router.patch('/admissions/:id', verifyCsrf, validate({ body: v.adminUpdateAdmissionSchema }), ctrl.updateAdmission);
router.delete('/admissions/:id', verifyCsrf, ctrl.deleteAdmission);

// 7. Placements
router.get('/placements', validate({ query: v.adminListPlacementsQuery }), ctrl.listPlacements);
router.get('/placements/:id', ctrl.getPlacement);
router.post('/placements', verifyCsrf, validate({ body: v.adminCreatePlacementSchema }), ctrl.createPlacement);
router.patch('/placements/:id', verifyCsrf, validate({ body: v.adminUpdatePlacementSchema }), ctrl.updatePlacement);
router.delete('/placements/:id', verifyCsrf, ctrl.deletePlacement);

// 8. Reviews
router.get('/reviews', validate({ query: v.adminListReviewsQuery }), ctrl.listReviews);
router.get('/reviews/:id', ctrl.getReview);
router.patch('/reviews/:id/moderate', verifyCsrf, validate({ body: v.adminModerateReviewSchema }), ctrl.moderateReview);
router.delete('/reviews/:id', verifyCsrf, ctrl.deleteReview);

// 9. Enquiries
router.get('/enquiries', validate({ query: v.adminListEnquiriesQuery }), ctrl.listEnquiries);
router.get('/enquiries/:id', ctrl.getEnquiry);
router.patch('/enquiries/:id', verifyCsrf, validate({ body: v.adminUpdateEnquirySchema }), ctrl.updateEnquiry);

// 10. Sources
router.get('/sources', validate({ query: v.adminListSourcesQuery }), ctrl.listSources);
router.get('/sources/:id', ctrl.getSource);
router.post('/sources', verifyCsrf, validate({ body: v.adminCreateSourceSchema }), ctrl.createSource);
router.patch('/sources/:id', verifyCsrf, validate({ body: v.adminUpdateSourceSchema }), ctrl.updateSource);
router.delete('/sources/:id', verifyCsrf, ctrl.deleteSource);

// 11. Audit Logs (read-only)
router.get('/audit-logs', validate({ query: v.adminListAuditLogsQuery }), ctrl.listAdminAuditLogs);
router.get('/audit-logs/:id', ctrl.getAdminAuditLog);

export default router;
