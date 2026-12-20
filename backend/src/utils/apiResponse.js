export const sendSuccess = (res, { statusCode = 200, message = 'Success', data = null, meta } = {}) => {
  const payload = {
    success: true,
    message,
    data,
  };

  if (meta !== undefined) {
    payload.meta = meta;
  }

  return res.status(statusCode).json(payload);
};

export const sendError = (
  res,
  { statusCode = 500, code = 'INTERNAL_SERVER_ERROR', message = 'Internal server error', details, stack } = {}
) => {
  const error = {
    code,
    message,
  };

  if (details !== undefined) {
    error.details = details;
  }

  if (stack !== undefined) {
    error.stack = stack;
  }

  return res.status(statusCode).json({
    success: false,
    error,
  });
};
