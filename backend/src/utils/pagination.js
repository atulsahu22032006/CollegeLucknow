export const getPaginationSkip = (page, limit) => (page - 1) * limit;

export const buildPaginationMeta = ({ page, limit, total }) => {
  const totalPages = total === 0 ? 0 : Math.ceil(total / limit);

  return {
    page,
    limit,
    total,
    totalPages,
    hasNextPage: page < totalPages,
    hasPrevPage: page > 1 && totalPages > 0,
  };
};

export const emptyPaginatedResult = ({ page, limit }) => ({
  items: [],
  meta: buildPaginationMeta({ page, limit, total: 0 }),
});
