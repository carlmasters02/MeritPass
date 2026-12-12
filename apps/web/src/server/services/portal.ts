import 'server-only';
import type { Session } from '@/server/authz';
import { ApiError } from '@/server/http';
import { getAttemptView, getStudentApplication, listStudentApplications } from '@/server/privileged/student-views';
import { getPublicOpportunity } from '@/server/privileged/public-opportunity';
import { aiUsage, datasetVersions } from '@/server/privileged/demo';
import { hashShareCode } from './share-links';

// Service boundary for pages (§14.4): pages call these with a verified session; privileged readers stay behind it.
const student = (s: Session) => { if (s.accountType !== 'student') throw new ApiError('FORBIDDEN'); return s.userId; };
const admin = (s: Session) => { if (s.accountType !== 'admin') throw new ApiError('FORBIDDEN'); return s.userId; };

export const myApplications = (s: Session) => listStudentApplications(student(s));
export const myApplication = (s: Session, id: string) => getStudentApplication(student(s), id);
export const myAttempt = (s: Session, id: string) => getAttemptView(student(s), id);
export const publicOpportunity = (code: string) => getPublicOpportunity(hashShareCode(code));
export const adminAiUsage = (s: Session, days: number) => aiUsage(admin(s), days);
export const adminDatasets = (s: Session) => datasetVersions(admin(s));
