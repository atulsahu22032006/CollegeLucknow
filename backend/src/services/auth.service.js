import { User } from '../models/index.js';
import { AppError } from '../utils/appError.js';
import { comparePassword, hashPassword } from '../utils/password.js';
import { signAuthToken } from '../utils/jwt.js';
import { sanitizeUser } from '../utils/sanitizeUser.js';

export const registerStudent = async ({ name, email, password, phone }) => {
  const existingUser = await User.exists({ email });
  if (existingUser) {
    throw new AppError(
      'An account with this email already exists.',
      409,
      'DUPLICATE_RESOURCE'
    );
  }

  const hashedPassword = await hashPassword(password);

  // Public registration always creates a student account; any role input is ignored.
  const user = await User.create({
    name,
    email,
    password: hashedPassword,
    phone: phone ?? null,
    role: 'student',
    isActive: true,
    lastLoginAt: new Date(),
  });

  const token = signAuthToken({ userId: user._id, role: user.role });

  return {
    user: sanitizeUser(user),
    token,
  };
};

// Valid bcrypt hash used when an email does not exist to reduce login timing differences.
const DUMMY_PASSWORD_HASH = '$2b$10$CwTycUXWue0Thq9StjUM0uJ8l1uQ0v3R0f7Q1n5s2V5e7sP0vQ1v.';

export const loginUser = async ({ email, password }) => {
  const user = await User.findOne({ email }).select('+password');

  if (!user) {
    await comparePassword(password, DUMMY_PASSWORD_HASH);
    throw new AppError('Invalid email or password.', 401, 'INVALID_CREDENTIALS');
  }

  const isPasswordValid = await comparePassword(password, user.password);
  if (!isPasswordValid) {
    throw new AppError('Invalid email or password.', 401, 'INVALID_CREDENTIALS');
  }

  if (!user.isActive) {
    throw new AppError('This account has been deactivated.', 403, 'ACCOUNT_INACTIVE');
  }

  user.lastLoginAt = new Date();
  await user.save();

  const token = signAuthToken({ userId: user._id, role: user.role });

  return {
    user: sanitizeUser(user),
    token,
  };
};

export const updateUserProfile = async (userId, updates) => {
  const allowedUpdates = {};

  if (updates.name !== undefined) {
    allowedUpdates.name = updates.name;
  }

  if (updates.phone !== undefined) {
    allowedUpdates.phone = updates.phone;
  }

  const user = await User.findByIdAndUpdate(
    userId,
    { $set: allowedUpdates },
    { returnDocument: 'after', runValidators: true }
  );

  if (!user) {
    throw new AppError('User account not found.', 404, 'NOT_FOUND');
  }

  return sanitizeUser(user);
};
