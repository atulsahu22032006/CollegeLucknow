import { AppError } from '../utils/appError.js';

const formatZodIssues = (issues) =>
  issues.map((issue) => ({
    field: issue.path.length ? issue.path.join('.') : 'body',
    message: issue.message,
  }));

export const validate = ({ body, query, params } = {}) => {
  return (req, _res, next) => {
    const errors = [];
    req.validated = req.validated || {};

    const targets = [
      ['body', body, req.body ?? {}],
      ['query', query, req.query ?? {}],
      ['params', params, req.params ?? {}],
    ];

    for (const [key, schema, value] of targets) {
      if (!schema) continue;

      const result = schema.safeParse(value);
      if (!result.success) {
        errors.push(...formatZodIssues(result.error.issues));
      } else {
        req.validated[key] = result.data;
        if (key === 'body') {
          req.body = result.data;
        }
      }
    }

    if (errors.length > 0) {
      return next(new AppError('Validation failed.', 400, 'VALIDATION_ERROR', errors));
    }

    return next();
  };
};
