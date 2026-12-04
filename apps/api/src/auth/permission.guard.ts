import {
  CanActivate,
  ExecutionContext,
  Injectable,
  ForbiddenException,
  Logger,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { db } from '@matproof/db';
import {
  RESTRICTED_ROLES,
  PRIVILEGED_ROLES,
  BUILT_IN_ROLE_PERMISSIONS,
} from './permissions-definitions';
import { PERMISSIONS_KEY, type RequiredPermission } from './require-permission.decorator';
import { AuthenticatedRequest } from './types';

/**
 * PermissionGuard - Validates user permissions against role definitions.
 *
 * This guard:
 * 1. Extracts required permissions from route metadata
 * 2. Resolves user's effective permissions from their roles (built-in + custom)
 * 3. Checks if the user has all required permissions
 *
 * Supports: session auth, API key auth (with scopes), service tokens, platform admins
 *
 * Usage:
 * ```typescript
 * @UseGuards(HybridAuthGuard, PermissionGuard)
 * @RequirePermission('control', 'delete')
 * async deleteControl() { ... }
 * ```
 */
@Injectable()
export class PermissionGuard implements CanActivate {
  private readonly logger = new Logger(PermissionGuard.name);

  constructor(private reflector: Reflector) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    // Get required permissions from route metadata
    const requiredPermissions =
      this.reflector.getAllAndOverride<RequiredPermission[]>(PERMISSIONS_KEY, [
        context.getHandler(),
        context.getClass(),
      ]);

    // No permissions required - allow access
    if (!requiredPermissions || requiredPermissions.length === 0) {
      return true;
    }

    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();

    // API key scope enforcement
    if (request.isApiKey) {
      const scopes = request.apiKeyScopes;

      // Legacy keys (empty scopes) = full access for backward compatibility
      if (!scopes || scopes.length === 0) {
        return true;
      }

      // Scoped keys: enforce permissions
      const hasAllPerms = requiredPermissions.every((perm) =>
        perm.actions.every((action) =>
          scopes.includes(`${perm.resource}:${action}`),
        ),
      );

      if (!hasAllPerms) {
        throw new ForbiddenException(
          'API key lacks required permission scope',
        );
      }
      return true;
    }

    // Service tokens: check scoped permissions
    if (request.isServiceToken) {
      // Service tokens get full access for now (can be scoped later)
      return true;
    }

    // Platform admins bypass permission checks (full access)
    if (request.isPlatformAdmin) {
      return true;
    }

    // Build required permissions map, merging actions for duplicate resources
    const permissionBody: Record<string, string[]> = {};
    for (const perm of requiredPermissions) {
      const existing = permissionBody[perm.resource];
      permissionBody[perm.resource] = existing
        ? [...new Set([...existing, ...perm.actions])]
        : perm.actions;
    }

    try {
      const hasPermission = await this.checkPermission(request, permissionBody);

      if (!hasPermission) {
        this.logger.warn(
          `[PermissionGuard] Access denied for ${request.method} ${request.url}. Required: ${JSON.stringify(permissionBody)}`,
        );
        throw new ForbiddenException('Access denied');
      }

      return true;
    } catch (error) {
      if (error instanceof ForbiddenException) {
        throw error;
      }
      this.logger.error(
        `[PermissionGuard] Error checking permissions for ${request.method} ${request.url}:`,
        error,
      );
      throw new ForbiddenException('Unable to verify permissions');
    }
  }

  /**
   * Check permissions by resolving the user's role permissions and comparing
   * against the required permissions.
   */
  private async checkPermission(
    request: AuthenticatedRequest,
    requiredPermissions: Record<string, string[]>,
  ): Promise<boolean> {
    const userRoles = request.userRoles;

    if (!userRoles || userRoles.length === 0) {
      return false;
    }

    // Resolve effective permissions from all roles
    const effectivePermissions = await this.resolveEffectivePermissions(
      userRoles,
      request.organizationId,
    );

    // Check that the user has ALL required permissions
    for (const [resource, actions] of Object.entries(requiredPermissions)) {
      const userActions = effectivePermissions[resource] || [];
      for (const action of actions) {
        if (!userActions.includes(action)) {
          return false;
        }
      }
    }

    return true;
  }

  /**
   * Resolve effective permissions from a list of role names.
   * Merges built-in role permissions with custom role permissions from the DB.
   */
  private async resolveEffectivePermissions(
    roleNames: string[],
    organizationId: string,
  ): Promise<Record<string, string[]>> {
    const combined: Record<string, string[]> = {};
    const customRoleNames: string[] = [];

    // Process built-in roles
    for (const roleName of roleNames) {
      const builtInPerms = BUILT_IN_ROLE_PERMISSIONS[roleName];
      if (builtInPerms) {
        this.mergePermissions(combined, builtInPerms);
      } else {
        customRoleNames.push(roleName);
      }
    }

    // Fetch custom role permissions from DB
    if (customRoleNames.length > 0) {
      const customRoles = await db.organizationRole.findMany({
        where: {
          organizationId,
          name: { in: customRoleNames },
        },
      });

      for (const role of customRoles) {
        const perms =
          typeof role.permissions === 'string'
            ? JSON.parse(role.permissions)
            : role.permissions;
        this.mergePermissions(combined, perms as Record<string, string[]>);
      }
    }

    return combined;
  }

  /**
   * Merge source permissions into target (union of actions per resource).
   */
  private mergePermissions(
    target: Record<string, string[]>,
    source: Record<string, string[]>,
  ): void {
    for (const [resource, actions] of Object.entries(source)) {
      if (!target[resource]) {
        target[resource] = [];
      }
      for (const action of actions) {
        if (!target[resource].includes(action)) {
          target[resource].push(action);
        }
      }
    }
  }

  /**
   * Check if user has restricted role that requires assignment filtering
   */
  static isRestrictedRole(roles: string[] | null): boolean {
    if (!roles || roles.length === 0) {
      return true; // No roles = restricted
    }

    // If user has any privileged role, they're not restricted
    const privileged: readonly string[] = PRIVILEGED_ROLES;
    const restricted: readonly string[] = RESTRICTED_ROLES;
    const hasPrivilegedRole = roles.some((role) =>
      privileged.includes(role),
    );
    if (hasPrivilegedRole) {
      return false;
    }

    // Check if all roles are restricted
    return roles.every((role) => restricted.includes(role));
  }
}
