import { College, University } from '../models/index.js';
import { AppError } from '../utils/appError.js';
import { buildPaginationMeta, getPaginationSkip } from '../utils/pagination.js';
import {
  formatSourceSummary,
  toCaseInsensitiveRegex,
  toExactCaseInsensitiveRegex,
  toId,
} from '../utils/queryHelpers.js';

const SOURCE_SELECT = 'title url sourceType publisher academicYear checkedAt';

export const listPublishedUniversities = async (query) => {
  const {
    search,
    type,
    district,
    sortBy = 'name',
    sortOrder = 'asc',
    page = 1,
    limit = 12,
  } = query;

  const filter = { status: 'published' };

  if (search) {
    const regex = toCaseInsensitiveRegex(search);
    filter.$or = [{ name: regex }, { shortName: regex }];
  }

  if (type) {
    filter.type = type;
  }

  if (district) {
    filter.district = toExactCaseInsensitiveRegex(district);
  }

  const direction = sortOrder === 'desc' ? -1 : 1;
  const sort = sortBy === 'establishedYear' ? { establishedYear: direction, name: 1 } : { name: direction };

  const [universities, total] = await Promise.all([
    University.find(filter)
      .select(
        'name shortName slug type establishedYear address district state pincode officialWebsite verificationStatus verifiedAt'
      )
      .sort(sort)
      .skip(getPaginationSkip(page, limit))
      .limit(limit)
      .lean(),
    University.countDocuments(filter),
  ]);

  const universityIds = universities.map((university) => university._id);
  const countMap = new Map();

  if (universityIds.length > 0) {
    const counts = await College.aggregate([
      { $match: { universityId: { $in: universityIds }, status: 'published' } },
      { $group: { _id: '$universityId', count: { $sum: 1 } } },
    ]);

    for (const row of counts) {
      countMap.set(row._id.toString(), row.count);
    }
  }

  return {
    items: universities.map((university) => ({
      id: toId(university._id),
      name: university.name,
      shortName: university.shortName ?? null,
      slug: university.slug,
      type: university.type,
      establishedYear: university.establishedYear ?? null,
      address: university.address ?? null,
      district: university.district,
      state: university.state,
      pincode: university.pincode ?? null,
      officialWebsite: university.officialWebsite ?? null,
      affiliatedCollegeCount: countMap.get(university._id.toString()) || 0,
      verificationStatus: university.verificationStatus,
      verifiedAt: university.verifiedAt ?? null,
    })),
    meta: buildPaginationMeta({ page, limit, total }),
  };
};

export const getPublishedUniversityBySlug = async (slug) => {
  const university = await University.findOne({ slug, status: 'published' })
    .select(
      'name shortName slug type description officialWebsite recognition establishedYear address district state pincode verificationStatus sourceId verifiedAt updatedAt'
    )
    .populate({ path: 'sourceId', select: SOURCE_SELECT })
    .populate({ path: 'recognition.sourceId', select: SOURCE_SELECT })
    .lean();

  if (!university) {
    throw new AppError('University not found.', 404, 'NOT_FOUND');
  }

  const affiliatedColleges = await College.find({
    universityId: university._id,
    status: 'published',
  })
    .select(
      'name shortName slug institutionType ownership locality district establishedYear images verificationStatus'
    )
    .sort({ name: 1 })
    .lean();

  return {
    id: toId(university._id),
    name: university.name,
    shortName: university.shortName ?? null,
    slug: university.slug,
    type: university.type,
    description: university.description ?? null,
    officialWebsite: university.officialWebsite ?? null,
    recognition: (university.recognition ?? []).map((item) => ({
      body: item.body,
      status: item.status ?? null,
      grade: item.grade ?? null,
      validUntil: item.validUntil ?? null,
      verifiedAt: item.verifiedAt ?? null,
      source: formatSourceSummary(item.sourceId),
    })),
    establishedYear: university.establishedYear ?? null,
    address: university.address ?? null,
    district: university.district,
    state: university.state,
    pincode: university.pincode ?? null,
    verificationStatus: university.verificationStatus,
    verifiedAt: university.verifiedAt ?? null,
    source: formatSourceSummary(university.sourceId),
    updatedAt: university.updatedAt,
    affiliatedCollegeCount: affiliatedColleges.length,
    affiliatedColleges: affiliatedColleges.map((college) => ({
      id: toId(college._id),
      name: college.name,
      shortName: college.shortName ?? null,
      slug: college.slug,
      institutionType: college.institutionType,
      ownership: college.ownership,
      locality: college.locality ?? null,
      district: college.district,
      establishedYear: college.establishedYear ?? null,
      images: college.images ?? [],
      verificationStatus: college.verificationStatus,
    })),
  };
};
