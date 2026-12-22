import { Response, NextFunction } from 'express';
import { AuthRequest } from './auth';
import { Role, PermissionCode } from '../models';

/**
 * Require specific permissions.
 * Returns middleware that checks the user's role has all specified permissions.
 */
export function requirePermission(...requiredPermissions: PermissionCode[]) {
  return async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.user) {
        res.status(401).json({ error: 'Authentication required' });
        return;
      }

      // Get the role with permissions
      const role = await Role.findById(req.user.roleId);
      if (!role) {
        res.status(403).json({ error: 'Role not found' });
        return;
      }

      const hasPermission = requiredPermissions.every((perm) =>
        role.permissions.includes(perm)
      );

      if (!hasPermission) {
        res.status(403).json({
          error: 'Insufficient permissions',
          required: requiredPermissions,
        });
        return;
      }

      next();
    } catch (error) {
      next(error);
    }
  };
}

/**
 * Require any one of the specified permissions.
 */
export function requireAnyPermission(...permissions: PermissionCode[]) {
  return async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.user) {
        res.status(401).json({ error: 'Authentication required' });
        return;
      }

      const role = await Role.findById(req.user.roleId);
      if (!role) {
        res.status(403).json({ error: 'Role not found' });
        return;
      }

      const hasAny = permissions.some((perm) => role.permissions.includes(perm));
      if (!hasAny) {
        res.status(403).json({
          error: 'Insufficient permissions',
          required: permissions,
        });
        return;
      }

      next();
    } catch (error) {
      next(error);
    }
  };
}
