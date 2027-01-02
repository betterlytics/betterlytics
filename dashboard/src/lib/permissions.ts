import { DashboardRole } from '@prisma/client';

export const ROLE_HIERARCHY: readonly DashboardRole[] = ['owner', 'admin', 'editor', 'viewer'];

export const ROLE_PERMISSIONS = {
  canInviteMembers: ['owner', 'admin'],
  canChangeMemberRole: ['owner', 'admin'],
  canRemoveMembers: ['owner', 'admin'],
  canDeleteDashboard: ['owner'],
  canManageSettings: ['owner', 'admin'],
  canManageStatusPages: ['owner', 'admin', 'editor'],
  canPublishStatusPages: ['owner', 'admin'],
  canDeleteStatusPages: ['owner', 'admin'],
  canCaptureHeatmaps: ['owner', 'admin', 'editor'],
} satisfies Record<string, readonly DashboardRole[]>;

export type Permission = keyof typeof ROLE_PERMISSIONS;

function getRolesForPermission(permission: Permission): readonly DashboardRole[] {
  return ROLE_PERMISSIONS[permission];
}

export function hasPermission(role: DashboardRole, permission: Permission): boolean {
  return getRolesForPermission(permission).includes(role);
}

/** Who may make a change to a dashboard: the roles listed, else the roles with the permission. */
export type RoleRequirement = {
  permission?: Permission;
  allowedRoles?: readonly DashboardRole[];
};

/** Without a requirement, every role but viewer: the default for changing a dashboard. */
export function isRoleAuthorized(role: DashboardRole, requirement?: RoleRequirement): boolean {
  if (!requirement) return role !== 'viewer';
  if (requirement.allowedRoles) return requirement.allowedRoles.includes(role);
  if (requirement.permission) return hasPermission(role, requirement.permission);
  return true;
}

export function getRoleLevel(role: DashboardRole): number {
  return ROLE_HIERARCHY.indexOf(role);
}
