import axios from 'axios';
import { getAuthHeader } from './authApi';
import type { UserRecord } from '../types/domain';
import type { UserRole } from '../constants/roles';

export type AdminUserStatus = 'pending' | 'active' | 'rejected';

export interface AdminUser extends UserRecord {
  status: AdminUserStatus;
  role: UserRole;
  reviewTracks: string[];
  createdAt?: number | null;
}

export interface AdminOverviewDay {
  day: string;
  signups: number;
  submissions: number;
}

export interface AdminOverview {
  users: {
    total: number;
    active: number;
    pending: number;
    rejected: number;
    yesterday: number;
    last7: number;
    prev7: number;
  };
  submissions: {
    total: number;
    yesterday: number;
    last7: number;
    prev7: number;
    passedYesterday: number;
    passedLast7: number;
  };
  days: AdminOverviewDay[];
}

export interface ApproveUserInput {
  role?: UserRole;
  reviewTracks?: string[];
}

export interface PilotAccessConfig {
  labCategories: string[];
  minorIds: string[];
  updatedAt: number;
}

export async function fetchPilotAccess(): Promise<PilotAccessConfig> {
  const { data } = await axios.get('/api/admin/pilot-access', { headers: getAuthHeader() });
  return data as PilotAccessConfig;
}

export async function savePilotAccess(body: {
  labCategories: string[];
  minorIds: string[];
}): Promise<PilotAccessConfig> {
  const { data } = await axios.put('/api/admin/pilot-access', body, {
    headers: getAuthHeader(),
  });
  return data as PilotAccessConfig;
}

export interface PilotMember {
  email: string;
  addedAt: number;
  userId: string | null;
  name: string | null;
  status: string | null;
  role: string | null;
}

export interface PilotMemberAddResult {
  added: string[];
  already: string[];
  invalid: string[];
  promoted: string[];
  members: PilotMember[];
}

export async function fetchPilotMembers(): Promise<PilotMember[]> {
  const { data } = await axios.get('/api/admin/pilot-members', { headers: getAuthHeader() });
  return (data as { members: PilotMember[] }).members;
}

export async function addPilotMembers(emails: string): Promise<PilotMemberAddResult> {
  const { data } = await axios.post(
    '/api/admin/pilot-members',
    { emails },
    { headers: getAuthHeader() },
  );
  return data as PilotMemberAddResult;
}

export async function removePilotMember(email: string): Promise<PilotMember[]> {
  const { data } = await axios.delete('/api/admin/pilot-members', {
    headers: getAuthHeader(),
    data: { email },
  });
  return (data as { members: PilotMember[] }).members;
}

export async function fetchAdminOverview(tzOffsetMin: number): Promise<AdminOverview> {
  const { data } = await axios.get('/api/admin/overview', {
    headers: getAuthHeader(),
    params: { tz: tzOffsetMin },
  });
  return data as AdminOverview;
}

export async function fetchAdminUsers(status?: AdminUserStatus): Promise<AdminUser[]> {
  const { data } = await axios.get('/api/admin/users', {
    headers: getAuthHeader(),
    params: status ? { status } : undefined,
  });
  return ((data as { users?: AdminUser[] }).users || []) as AdminUser[];
}

export async function approveAdminUser(
  userId: string,
  input: ApproveUserInput = {},
): Promise<AdminUser> {
  const { data } = await axios.post(
    `/api/admin/users/${encodeURIComponent(userId)}/approve`,
    {
      role: input.role || 'learner',
      reviewTracks: input.reviewTracks || [],
    },
    { headers: getAuthHeader() },
  );
  return (data as { user: AdminUser }).user;
}

export async function updateAdminUserRole(
  userId: string,
  input: ApproveUserInput,
): Promise<AdminUser> {
  const { data } = await axios.patch(
    `/api/admin/users/${encodeURIComponent(userId)}`,
    {
      role: input.role,
      reviewTracks: input.reviewTracks || [],
    },
    { headers: getAuthHeader() },
  );
  return (data as { user: AdminUser }).user;
}

export async function rejectAdminUser(userId: string): Promise<AdminUser> {
  const { data } = await axios.post(
    `/api/admin/users/${encodeURIComponent(userId)}/reject`,
    {},
    { headers: getAuthHeader() },
  );
  return (data as { user: AdminUser }).user;
}

export interface AdminFeedbackItem {
  id: string;
  challengeId: string;
  challengeTitle: string | null;
  category: string | null;
  sandboxType: string | null;
  visibleTo: string | null;
  body: string;
  createdAt: number;
  updatedAt: number;
  authorId: string;
  authorEmail: string | null;
  authorName: string | null;
  authorRole: string;
}

export async function fetchAdminFeedback(): Promise<AdminFeedbackItem[]> {
  const { data } = await axios.get('/api/admin/feedback', { headers: getAuthHeader() });
  return ((data as { feedback?: AdminFeedbackItem[] }).feedback || []) as AdminFeedbackItem[];
}
