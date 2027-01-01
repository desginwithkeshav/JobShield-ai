import test from 'node:test';
import assert from 'node:assert/strict';
import {
  canModifyUserAccount,
  computeUserStats,
  filterManagedUsers,
  mergeLoginProfilePreserveStatus,
  normalizeAccountStatus,
} from './userManagement';
import type { ManagedUserRecord } from '../types/auth';

test('mergeLoginProfilePreserveStatus defaults new user to active and sets timestamps', () => {
  const doc = mergeLoginProfilePreserveStatus(null, {
    uid: 'u-1',
    email: 'student@example.com',
    displayName: 'Student One',
    role: 'user',
    provider: 'google',
    nowIso: '2027-01-01T10:00:00.000Z',
    fallbackCreatedAt: '2026-12-01T09:00:00.000Z',
  });

  assert.equal(doc.status, 'active');
  assert.equal(doc.role, 'user');
  assert.equal(doc.createdAt, '2026-12-01T09:00:00.000Z');
  assert.equal(doc.lastLoginAt, '2027-01-01T10:00:00.000Z');
});

test('mergeLoginProfilePreserveStatus NEVER overwrites suspended status or createdAt on login', () => {
  const existing = {
    uid: 'u-2',
    email: 'flagged@example.com',
    displayName: 'Old Name',
    role: 'user',
    status: 'suspended',
    createdAt: '2026-11-10T08:00:00.000Z',
    joinedAt: '2026-11-10T08:00:00.000Z',
  };

  const merged = mergeLoginProfilePreserveStatus(existing, {
    uid: 'u-2',
    email: 'flagged@example.com',
    displayName: 'Updated Name',
    role: 'admin',
    provider: 'google',
    nowIso: '2027-01-01T12:00:00.000Z',
    fallbackCreatedAt: '2027-01-01T12:00:00.000Z',
  });

  assert.equal(merged.status, 'suspended');
  assert.equal(merged.role, 'user');
  assert.equal(merged.createdAt, '2026-11-10T08:00:00.000Z');
  assert.equal(merged.lastLoginAt, '2027-01-01T12:00:00.000Z');
  assert.equal(merged.displayName, 'Updated Name');
});

test('canModifyUserAccount blocks admin from suspending or deleting themselves', () => {
  assert.equal(canModifyUserAccount('admin-1', 'admin-1'), false);
  assert.equal(canModifyUserAccount('user-2', 'admin-1'), true);
  assert.equal(canModifyUserAccount('', 'admin-1'), false);
  assert.equal(canModifyUserAccount('user-2', null), false);
});

test('computeUserStats and filterManagedUsers work accurately', () => {
  const users: ManagedUserRecord[] = [
    {
      uid: 'uid-admin-1',
      email: 'admin@example.com',
      displayName: 'Dharmendra Admin',
      role: 'admin',
      status: 'active',
      createdAt: '2026-10-01T00:00:00.000Z',
      lastLoginAt: '2027-01-01T11:00:00.000Z',
    },
    {
      uid: 'uid-user-2',
      email: 'priya@college.edu',
      displayName: 'Priya Sharma',
      role: 'user',
      status: 'suspended',
      createdAt: '2026-11-01T00:00:00.000Z',
      lastLoginAt: '2026-12-28T09:00:00.000Z',
    },
    {
      uid: 'uid-user-3',
      email: 'rohan@gmail.com',
      displayName: 'Rohan Verma',
      role: 'user',
      status: 'active',
      createdAt: '2026-12-15T00:00:00.000Z',
      lastLoginAt: '2026-12-30T14:00:00.000Z',
    },
  ];

  const stats = computeUserStats(users);
  assert.deepEqual(stats, { total: 3, active: 2, suspended: 1 });
  assert.equal(filterManagedUsers(users, 'priya').length, 1);
  assert.equal(filterManagedUsers(users, 'uid-user-3')[0]?.displayName, 'Rohan Verma');
  assert.equal(filterManagedUsers(users, 'gmail.com').length, 1);
  assert.equal(filterManagedUsers(users, '').length, 3);
  assert.equal(normalizeAccountStatus('suspended'), 'suspended');
  assert.equal(normalizeAccountStatus(undefined), 'active');
});
