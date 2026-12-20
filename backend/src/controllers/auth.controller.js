import { env } from '../config/env.js';
import {
  loginUser,
  registerStudent,
  updateUserProfile,
} from '../services/auth.service.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { clearAuthCookies, setAuthCookies, setCsrfCookie } from '../utils/cookies.js';

export const register = async (req, res, next) => {
  try {
    const { user, token } = await registerStudent(req.body);
    const csrfToken = setAuthCookies(res, token);

    return sendSuccess(res, {
      statusCode: 201,
      message: 'Registration successful.',
      data: { user, csrfToken },
    });
  } catch (error) {
    return next(error);
  }
};

export const login = async (req, res, next) => {
  try {
    const { user, token } = await loginUser(req.body);
    const csrfToken = setAuthCookies(res, token);

    return sendSuccess(res, {
      statusCode: 200,
      message: 'Login successful.',
      data: { user, csrfToken },
    });
  } catch (error) {
    return next(error);
  }
};

export const logout = (_req, res) => {
  clearAuthCookies(res);

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Logout successful.',
    data: null,
  });
};

export const getMe = (req, res) => {
  const existingCsrfToken = req.cookies?.[env.csrfCookieName];
  const csrfToken = existingCsrfToken || setCsrfCookie(res);

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Current user fetched successfully.',
    data: {
      user: req.user,
      csrfToken,
    },
  });
};

export const updateProfile = async (req, res, next) => {
  try {
    const user = await updateUserProfile(req.user.id, req.body);

    return sendSuccess(res, {
      statusCode: 200,
      message: 'Profile updated successfully.',
      data: { user },
    });
  } catch (error) {
    return next(error);
  }
};
