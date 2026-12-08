import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { User } from '../models/User.js';
import { dbStore } from '../store.js';

export interface AuthRequest extends Request {
  user?: any;
}

export const isAdminUser = (user: any): boolean => {
  if (!user) return false;
  return user.role === 'Admin' || user.accountType === 'admin';
};

export const isDoctorUser = (user: any): boolean => {
  if (!user) return false;
  return Boolean(user.isDoctor || user.accountType === 'doctor' || user.role === 'Medical Expert');
};

// In-memory user cache to avoid redundant remote MongoDB lookups on every parallel API call
const userCache = new Map<string, { user: any; expiresAt: number }>();
const CACHE_TTL_MS = 30 * 1000; // 30 seconds

export const invalidateUserCache = (userId?: string) => {
  if (userId) {
    userCache.delete(userId.toString());
  } else {
    userCache.clear();
  }
};

// Protect routes - Ensure user is logged in
export const protect = async (req: AuthRequest, res: Response, next: NextFunction) => {
  let token;

  if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
    token = req.headers.authorization.split(' ')[1];
  }

  if (!token || token === 'null' || token === 'undefined') {
    return res.status(401).json({ success: false, error: 'Not authorized to access this route' });
  }

  try {
    const secret = process.env.JWT_SECRET || 'ability-path-super-secret-key';
    const decoded: any = jwt.verify(token, secret);

    if (!process.env.MONGODB_URI) {
      const localUser = dbStore.data.users.find(
        u => u._id === decoded.id || u.id === decoded.id || u.email === decoded.email
      );
      if (!localUser) {
        return res.status(401).json({ success: false, error: 'The user belonging to this token no longer exists.' });
      }
      req.user = { ...localUser, id: localUser._id || localUser.id };
      return next();
    }

    const cacheKey = decoded.id?.toString();
    const cached = cacheKey ? userCache.get(cacheKey) : undefined;
    if (cached && cached.expiresAt > Date.now()) {
      req.user = cached.user;
      return next();
    }

    const user = await User.findById(decoded.id).lean();
    if (!user) {
      return res.status(401).json({ success: false, error: 'The user belonging to this token no longer exists.' });
    }
    const hydratedUser = { ...user, id: (user as any)._id?.toString() };
    if (cacheKey) {
      userCache.set(cacheKey, { user: hydratedUser, expiresAt: Date.now() + CACHE_TTL_MS });
    }
    req.user = hydratedUser;
    next();
  } catch (error) {
    return res.status(401).json({ success: false, error: 'Not authorized to access this route' });
  }
};

// Grant access to specific roles
export const authorize = (...roles: string[]) => {
  return (req: AuthRequest, res: Response, next: NextFunction) => {
    if (!req.user) {
      return res.status(401).json({ success: false, error: 'User is not authenticated' });
    }
    if (!roles.includes(req.user.role) && !isAdminUser(req.user)) {
      return res.status(403).json({
        success: false,
        error: `User role '${req.user.role}' is not authorized to access this route`
      });
    }
    next();
  };
};
