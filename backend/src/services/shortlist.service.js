import { College, Shortlist } from '../models/index.js';
import { AppError } from '../utils/appError.js';
import { buildPaginationMeta, getPaginationSkip } from '../utils/pagination.js';
import { assertValidObjectId, toId } from '../utils/queryHelpers.js';

const formatShortlistCollege = (college) => {
  if (!college || !college._id) {
    return null;
  }

  return {
    id: toId(college._id),
    name: college.name,
    shortName: college.shortName ?? null,
    slug: college.slug,
    institutionType: college.institutionType,
    ownership: college.ownership,
    locality: college.locality ?? null,
    district: college.district,
    state: college.state,
    establishedYear: college.establishedYear ?? null,
    officialWebsite: college.officialWebsite ?? null,
    images: college.images ?? [],
    university: college.universityId
      ? {
          id: toId(college.universityId._id),
          name: college.universityId.name,
          shortName: college.universityId.shortName ?? null,
          slug: college.universityId.slug,
          type: college.universityId.type,
        }
      : null,
    verificationStatus: college.verificationStatus,
  };
};

const formatShortlistItem = (entry) => {
  const college = formatShortlistCollege(entry.collegeId);
  return {
    id: toId(entry._id),
    collegeId: college ? college.id : toId(entry.collegeId),
    isAvailable: Boolean(college),
    note: entry.note ?? null,
    college,
    createdAt: entry.createdAt,
    updatedAt: entry.updatedAt,
  };
};

export const addToShortlist = async (userId, { collegeId, note }) => {
  const college = await College.findOne({ _id: collegeId, status: 'published' })
    .select(
      'name shortName slug institutionType ownership locality district state establishedYear officialWebsite images universityId verificationStatus'
    )
    .populate({
      path: 'universityId',
      match: { status: 'published' },
      select: 'name shortName slug type',
    })
    .lean();

  if (!college) {
    throw new AppError('College not found or unavailable.', 404, 'NOT_FOUND');
  }

  const existing = await Shortlist.exists({ userId, collegeId });
  if (existing) {
    throw new AppError(
      'This college is already in your shortlist.',
      409,
      'DUPLICATE_RESOURCE'
    );
  }

  const created = await Shortlist.create({
    userId,
    collegeId,
    note: note ?? null,
  });

  return {
    id: toId(created._id),
    collegeId: toId(college._id),
    isAvailable: true,
    note: created.note ?? null,
    college: formatShortlistCollege(college),
    createdAt: created.createdAt,
    updatedAt: created.updatedAt,
  };
};

export const getStudentShortlist = async (userId, { page = 1, limit = 20 }) => {
  const filter = { userId };

  const [entries, total] = await Promise.all([
    Shortlist.find(filter)
      .select('collegeId note createdAt updatedAt')
      .populate({
        path: 'collegeId',
        match: { status: 'published' },
        select:
          'name shortName slug institutionType ownership locality district state establishedYear officialWebsite images universityId verificationStatus',
        populate: {
          path: 'universityId',
          match: { status: 'published' },
          select: 'name shortName slug type',
        },
      })
      .sort({ createdAt: -1 })
      .skip(getPaginationSkip(page, limit))
      .limit(limit)
      .lean(),
    Shortlist.countDocuments(filter),
  ]);

  return {
    items: entries.map(formatShortlistItem),
    meta: buildPaginationMeta({ page, limit, total }),
  };
};

export const removeFromShortlist = async (userId, collegeId) => {
  assertValidObjectId(collegeId, 'college ID');

  const deleted = await Shortlist.findOneAndDelete({ userId, collegeId });
  if (!deleted) {
    throw new AppError('College not found in your shortlist.', 404, 'NOT_FOUND');
  }
};
