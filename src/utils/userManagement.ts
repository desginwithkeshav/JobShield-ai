import type { AccountStatus, AuthProviderType, ManagedUserRecord, UserRole } from '../types/auth';

export function normalizeAccountStatus(raw: unknown): AccountStatus {
  return raw === 'suspended' ? 'suspended' : 'active';
}

export function canModifyUserAccount(
  targetUid: string,
  currentAdminUid: string | null | undefined
): boolean {
  if (!targetUid || !currentAdminUid) return false;
  return targetUid !== currentAdminUid;
}

export function computeUserStats(users: ManagedUserRecord[]): {
  total: number;
  active: number;
  suspended: number;
} {
  let active = 0;
  let suspended = 0;
  for (const u of users) {
    if (u.status === 'suspended') {
      suspended += 1;
    } else {
      active += 1;
    }
  }
  return {
    total: users.length,
    active,
    suspended,
  };
}

export function filterManagedUsers(
  users: ManagedUserRecord[],
  searchQuery: string
): ManagedUserRecord[] {
  const q = searchQuery.trim().toLowerCase();
  if (!q) return users;
  return users.filter((u) => {
    return (
      u.email.toLowerCase().includes(q) ||
      u.displayName.toLowerCase().includes(q) ||
      u.uid.toLowerCase().includes(q)
    );
  });
}

export function mergeLoginProfilePreserveStatus(
  existing: Record<string, unknown> | null,
  incoming: {
    uid: string;
    email: string;
    displayName: string;
    photoURL?: string;
    role: UserRole;
    provider: AuthProviderType;
    nowIso: string;
    fallbackCreatedAt: string;
  }
): {
  uid: string;
  email: string;
  displayName: string;
  photoURL: string;
  role: UserRole;
  status: AccountStatus;
  provider: AuthProviderType;
  createdAt: string;
  joinedAt: string;
  lastLoginAt: string;
} {
  // Preserve existing status strictly so suspended users are NEVER reactivated on login.
  const preservedStatus: AccountStatus = existing
    ? normalizeAccountStatus(existing.status)
    : 'active';

  const existingCreatedAt =
    existing && typeof existing.createdAt === 'string' && existing.createdAt
      ? existing.createdAt
      : existing && typeof existing.joinedAt === 'string' && existing.joinedAt
      ? existing.joinedAt
      : incoming.fallbackCreatedAt;

  const existingRole: UserRole =
    existing && (existing.role === 'admin' || existing.role === 'user')
      ? existing.role
      : incoming.role;

  return {
    uid: incoming.uid,
    email: incoming.email,
    displayName: incoming.displayName,
    photoURL: incoming.photoURL ?? '',
    role: existing ? existingRole : incoming.role,
    status: preservedStatus,
    provider: incoming.provider,
    createdAt: existingCreatedAt,
    joinedAt: existingCreatedAt,
    lastLoginAt: incoming.nowIso,
  };
}
