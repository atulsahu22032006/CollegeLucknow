import { env } from '../config/env.js';
import { User } from '../models/index.js';
import { AppError } from '../utils/appError.js';
import { clearAuthCookies } from '../utils/cookies.js';
import { verifyAuthToken } from '../utils/jwt.js';
import { sanitizeUser } from '../utils/sanitizeUser.js';

export const authenticate = async (req, res, next) => {
  try {
    const token = req.cookies?.[env.authCookieName];
    if (!token) {
      return next(new AppError('Authentication required. Please log in.', 401, 'UNAUTHORIZED'));
    }

    const decoded = verifyAuthToken(token);
    if (!decoded?.sub) {
      clearAuthCookies(res);
      return next(new AppError('Invalid authentication session.', 401, 'UNAUTHORIZED'));
    }

    const user = await User.findById(decoded.sub);
    if (!user) {
      clearAuthCookies(res);
      return next(new AppError('Authentication account no longer exists.', 401, 'UNAUTHORIZED'));
    }

    if (!user.isActive) {
      clearAuthCookies(res);
      return next(
        new AppError('This account has been deactivated.', 403, 'ACCOUNT_INACTIVE')
      );
    }

    req.user = sanitizeUser(user);
    return next();
  } catch (error) {
    if (error.name === 'TokenExpiredError' || error.name === 'JsonWebTokenError') {
      clearAuthCookies(res);
    }
    return next(error);
  }
};

export const authorize = (...allowedRoles) => {
  return (req, _res, next) => {
    if (!req.user) {
      return next(new AppError('Authentication required.', 401, 'UNAUTHORIZED'));
    }

    if (!allowedRoles.includes(req.user.role)) {
      return next(
        new AppError('You do not have permission to perform this action.', 403, 'FORBIDDEN')
      );
    }

    return next();
  };
};

export const requireStudent = authorize('student');
export const requireAdmin = authorize('admin');
