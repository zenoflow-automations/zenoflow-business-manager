import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { User, IUser } from '../models';
import { Types } from 'mongoose';

export interface AuthPayload {
  userId: string;
  orgId: string;
}

export interface AuthRequest extends Request {
  user?: IUser;
  orgId?: Types.ObjectId;
}

const JWT_SECRET = process.env.JWT_SECRET || 'dev-secret-change-me';

/**
 * Generate access token (short-lived).
 */
export function generateAccessToken(payload: AuthPayload): string {
  return jwt.sign(payload, JWT_SECRET, {
    expiresIn: (process.env.JWT_ACCESS_EXPIRY || '15m') as any,
  });
}

/**
 * Generate refresh token (longer-lived).
 */
export function generateRefreshToken(payload: AuthPayload): string {
  const secret = process.env.JWT_REFRESH_SECRET || 'dev-refresh-secret-change-me';
  return jwt.sign(payload, secret, {
    expiresIn: (process.env.JWT_REFRESH_EXPIRY || '7d') as any,
  });
}

/**
 * Verify access token.
 */
export function verifyAccessToken(token: string): AuthPayload {
  return jwt.verify(token, JWT_SECRET) as AuthPayload;
}

/**
 * Verify refresh token.
 */
export function verifyRefreshToken(token: string): AuthPayload {
  const secret = process.env.JWT_REFRESH_SECRET || 'dev-refresh-secret-change-me';
  return jwt.verify(token, secret) as AuthPayload;
}

/**
 * Authentication middleware.
 * Extracts JWT from Authorization header or cookie and attaches user to request.
 */
export async function authenticate(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    let token: string | undefined;

    // Check Authorization header first
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      token = authHeader.substring(7);
    }

    // Fallback to cookie
    if (!token && req.cookies?.accessToken) {
      token = req.cookies.accessToken;
    }

    if (!token) {
      res.status(401).json({ error: 'Authentication required' });
      return;
    }

    const payload = verifyAccessToken(token);

    const user = await User.findOne({
      _id: payload.userId,
      orgId: payload.orgId,
      isActive: true,
    }).populate('roleId');

    if (!user) {
      res.status(401).json({ error: 'User not found or deactivated' });
      return;
    }

    req.user = user;
    req.orgId = user.orgId;
    next();
  } catch (error) {
    if (error instanceof jwt.TokenExpiredError) {
      res.status(401).json({ error: 'Token expired', code: 'TOKEN_EXPIRED' });
      return;
    }
    res.status(401).json({ error: 'Invalid token' });
  }
}
