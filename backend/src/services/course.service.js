import { Course, Program } from '../models/index.js';
import { AppError } from '../utils/appError.js';
import { buildPaginationMeta, getPaginationSkip } from '../utils/pagination.js';
import {
  toCaseInsensitiveRegex,
  toExactCaseInsensitiveRegex,
  toId,
} from '../utils/queryHelpers.js';

export const listActiveCourses = async (query) => {
  const {
    search,
    category,
    level,
    sortBy = 'name',
    sortOrder = 'asc',
    page = 1,
    limit = 20,
  } = query;

  const filter = { isActive: true };

  if (search) {
    const regex = toCaseInsensitiveRegex(search);
    filter.$or = [{ name: regex }, { shortName: regex }];
  }

  if (category) {
    filter.category = toExactCaseInsensitiveRegex(category);
  }

  if (level) {
    filter.level = level;
  }

  const direction = sortOrder === 'desc' ? -1 : 1;
  const sort = sortBy === 'level' ? { level: direction, name: 1 } : { name: direction };

  const [courses, total] = await Promise.all([
    Course.find(filter)
      .select('name shortName slug category level description typicalDuration')
      .sort(sort)
      .skip(getPaginationSkip(page, limit))
      .limit(limit)
      .lean(),
    Course.countDocuments(filter),
  ]);

  const courseIds = courses.map((course) => course._id);
  const countMap = new Map();

  if (courseIds.length > 0) {
    const counts = await Program.aggregate([
      { $match: { courseId: { $in: courseIds }, status: 'published' } },
      {
        $lookup: {
          from: 'colleges',
          localField: 'collegeId',
          foreignField: '_id',
          pipeline: [{ $match: { status: 'published' } }, { $project: { _id: 1 } }],
          as: 'publishedCollege',
        },
      },
      { $match: { 'publishedCollege.0': { $exists: true } } },
      { $group: { _id: '$courseId', count: { $sum: 1 } } },
    ]);

    for (const row of counts) {
      countMap.set(row._id.toString(), row.count);
    }
  }

  return {
    items: courses.map((course) => ({
      id: toId(course._id),
      name: course.name,
      shortName: course.shortName ?? null,
      slug: course.slug,
      category: course.category,
      level: course.level,
      description: course.description ?? null,
      typicalDuration: course.typicalDuration ?? null,
      programCount: countMap.get(course._id.toString()) || 0,
    })),
    meta: buildPaginationMeta({ page, limit, total }),
  };
};

export const getActiveCourseBySlug = async (slug) => {
  const course = await Course.findOne({ slug, isActive: true })
    .select('name shortName slug category level description typicalDuration updatedAt')
    .lean();

  if (!course) {
    throw new AppError('Course not found.', 404, 'NOT_FOUND');
  }

  const rawPrograms = await Program.find({ courseId: course._id, status: 'published' })
    .select('collegeId degree specialization duration studyMode seats verificationStatus')
    .populate({
      path: 'collegeId',
      match: { status: 'published' },
      select: 'name shortName slug locality district ownership institutionType',
    })
    .sort({ degree: 1, specialization: 1 })
    .lean();

  const publishedPrograms = rawPrograms.filter((program) => program.collegeId);

  return {
    id: toId(course._id),
    name: course.name,
    shortName: course.shortName ?? null,
    slug: course.slug,
    category: course.category,
    level: course.level,
    description: course.description ?? null,
    typicalDuration: course.typicalDuration ?? null,
    updatedAt: course.updatedAt,
    programCount: publishedPrograms.length,
    programs: publishedPrograms.map((program) => ({
      id: toId(program._id),
      degree: program.degree,
      specialization: program.specialization ?? null,
      duration: program.duration ?? null,
      studyMode: program.studyMode,
      seats: program.seats ?? null,
      verificationStatus: program.verificationStatus,
      college: {
        id: toId(program.collegeId._id),
        name: program.collegeId.name,
        shortName: program.collegeId.shortName ?? null,
        slug: program.collegeId.slug,
        locality: program.collegeId.locality ?? null,
        district: program.collegeId.district,
        ownership: program.collegeId.ownership,
        institutionType: program.collegeId.institutionType,
      },
    })),
  };
};
