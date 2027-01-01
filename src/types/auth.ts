import type { RiskLevel } from './scan';

export type UserRole = 'guest' | 'user' | 'admin';

export type AccountStatus = 'active' | 'suspended';

export type AuthProviderType = 'google' | 'password' | 'demo-user' | 'demo-admin' | 'guest';

export interface AppUser {
  uid: string;
  email: string;
  displayName: string;
  photoURL?: string;
  role: UserRole;
  status?: AccountStatus;
  provider: AuthProviderType;
  joinedAt: string;
  isDemo: boolean;
}

export interface ManagedUserRecord {
  uid: string;
  email: string;
  displayName: string;
  photoURL?: string;
  role: UserRole;
  status: AccountStatus;
  provider?: AuthProviderType;
  createdAt: string;
  lastLoginAt: string;
}

export type PatternStatus = 'pending' | 'approved' | 'rejected';

export interface FlaggedPattern {
  id: string;
  category: string;
  suspiciousDomain: string;
  emailDomain: string;
  riskScore: number;
  riskLevel: RiskLevel;
  warningTags: string[];
  summaryNote: string;
  status: PatternStatus;
  submittedByUid: string;
  submittedAt: string;
  reviewedAt?: string;
  reviewedBy?: string;
  isSample?: boolean;
}
