import { describe, it, expect } from 'vitest';
import { isRoleAuthorized, ROLE_HIERARCHY } from '@/lib/permissions';

const authorized = (requirement?: Parameters<typeof isRoleAuthorized>[1]) =>
  ROLE_HIERARCHY.filter((role) => isRoleAuthorized(role, requirement));

describe('isRoleAuthorized', () => {
  it('lets every role but viewer change a dashboard by default', () => {
    expect(authorized()).toEqual(['owner', 'admin', 'editor']);
  });

  it('lets only the listed roles through', () => {
    expect(authorized({ allowedRoles: ['owner'] })).toEqual(['owner']);
  });

  it("lets the permission's roles through", () => {
    expect(authorized({ permission: 'canPublishStatusPages' })).toEqual(['owner', 'admin']);
  });

  it('prefers the listed roles over the permission', () => {
    expect(authorized({ allowedRoles: ['editor'], permission: 'canDeleteDashboard' })).toEqual(['editor']);
  });

  it('lets every role through an empty requirement', () => {
    expect(authorized({})).toEqual(['owner', 'admin', 'editor', 'viewer']);
  });
});
