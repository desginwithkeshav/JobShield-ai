import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { firebaseDb, formatFirebaseError, isLiveFirebaseActive } from '../lib/firebase';
import type { FlaggedPattern, PatternStatus } from '../types/auth';

const DEMO_PATTERNS_KEY = 'jobshield_ai_flagged_patterns_v1';

const SEEDED_PATTERNS: FlaggedPattern[] = [
  {
    id: 'pat-seed-001',
    category: 'Advance Fee / Registration Scam',
    suspiciousDomain: 'gmail.com',
    emailDomain: 'gmail.com',
    riskScore: 92,
    riskLevel: 'Critical',
    warningTags: [
      'Upfront fee or payment demand detected',
      'Personal email domain associated with well-known brand',
      'Urgent deadline or pressure language',
    ],
    summaryNote: 'Recurring UPI registration and laptop verification fee demand using free webmail.',
    status: 'approved',
    submittedByUid: 'seed-community',
    submittedAt: '2026-12-27T14:20:00.000Z',
    reviewedAt: '2026-12-27T15:05:00.000Z',
    reviewedBy: 'admin@jobshield.ai',
    isSample: true,
  },
  {
    id: 'pat-seed-002',
    category: 'Lookalike Portal / Impersonation',
    suspiciousDomain: 'tcs-global-internship-offer.wixsite.com',
    emailDomain: 'gmail.com',
    riskScore: 76,
    riskLevel: 'Critical',
    warningTags: [
      'Hosted on free site builder or URL shortener',
      'Potential lookalike or hyphenated domain pattern',
    ],
    summaryNote: 'Hyphenated lookalike internship portal hosted on a free website builder.',
    status: 'approved',
    submittedByUid: 'seed-community',
    submittedAt: '2026-12-26T09:10:00.000Z',
    reviewedAt: '2026-12-26T10:30:00.000Z',
    reviewedBy: 'admin@jobshield.ai',
    isSample: true,
  },
  {
    id: 'pat-seed-003',
    category: 'Telegram / Off-Platform Hiring',
    suspiciousDomain: 'outlook.com',
    emailDomain: 'outlook.com',
    riskScore: 68,
    riskLevel: 'High',
    warningTags: [
      'Messaging-app-only communication or interview',
      'Unrealistic pay, guaranteed placement, or skipped interview',
    ],
    summaryNote: 'Part-time remote task recruiting exclusively through Telegram and WhatsApp groups.',
    status: 'pending',
    submittedByUid: 'demo-user-001',
    submittedAt: '2026-12-28T18:15:00.000Z',
    isSample: true,
  },
  {
    id: 'pat-seed-004',
    category: 'Lookalike Portal / Impersonation',
    suspiciousDomain: 'remote-fast-internships.xyz',
    emailDomain: 'gmail.com',
    riskScore: 71,
    riskLevel: 'High',
    warningTags: [
      'Uncommon high-abuse top-level domain',
      'Free personal email domain used for recruiting',
    ],
    summaryNote: 'Short-lived .xyz hiring portal requesting immediate application details with no company address.',
    status: 'pending',
    submittedByUid: 'demo-user-001',
    submittedAt: '2026-12-29T08:40:00.000Z',
    isSample: true,
  },
];

function readDemoPatterns(): FlaggedPattern[] {
  try {
    const raw = localStorage.getItem(DEMO_PATTERNS_KEY);
    if (!raw) {
      localStorage.setItem(DEMO_PATTERNS_KEY, JSON.stringify(SEEDED_PATTERNS));
      return [...SEEDED_PATTERNS];
    }
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [...SEEDED_PATTERNS];
  }
}

function writeDemoPatterns(patterns: FlaggedPattern[]): void {
  localStorage.setItem(DEMO_PATTERNS_KEY, JSON.stringify(patterns));
}

export async function listApprovedPatterns(): Promise<FlaggedPattern[]> {
  if (isLiveFirebaseActive && firebaseDb) {
    try {
      const q = query(
        collection(firebaseDb, 'flaggedPatterns'),
        where('status', '==', 'approved'),
        orderBy('submittedAt', 'desc'),
        limit(20)
      );
      const snap = await getDocs(q);
      return snap.docs.map((d) => d.data() as FlaggedPattern);
    } catch (err) {
      console.warn('[JobShield Alerts]', formatFirebaseError(err));
      return [];
    }
  }
  return readDemoPatterns()
    .filter((p) => p.status === 'approved')
    .sort((a, b) => new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime());
}

export async function listAllFlaggedPatterns(): Promise<FlaggedPattern[]> {
  if (isLiveFirebaseActive && firebaseDb) {
    try {
      const q = query(
        collection(firebaseDb, 'flaggedPatterns'),
        orderBy('submittedAt', 'desc'),
        limit(200)
      );
      const snap = await getDocs(q);
      return snap.docs.map((d) => d.data() as FlaggedPattern);
    } catch (err) {
      throw new Error(formatFirebaseError(err));
    }
  }
  return [...readDemoPatterns()].sort(
    (a, b) => new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime()
  );
}

export async function submitFlaggedPattern(pattern: FlaggedPattern): Promise<FlaggedPattern> {
  // Strictly construct allowlisted fields matching firestore.rules
  const sanitized = {
    id: pattern.id,
    category: pattern.category,
    suspiciousDomain: pattern.suspiciousDomain,
    emailDomain: pattern.emailDomain,
    riskScore: pattern.riskScore,
    riskLevel: pattern.riskLevel,
    warningTags: pattern.warningTags.slice(0, 12),
    summaryNote: pattern.summaryNote.slice(0, 400),
    status: 'pending' as const,
    submittedByUid: pattern.submittedByUid,
    submittedAt: pattern.submittedAt,
  };

  if (isLiveFirebaseActive && firebaseDb) {
    try {
      await setDoc(doc(firebaseDb, 'flaggedPatterns', sanitized.id), sanitized);
      return sanitized;
    } catch (err) {
      throw new Error(formatFirebaseError(err));
    }
  }

  const current = readDemoPatterns();
  writeDemoPatterns([sanitized, ...current.filter((p) => p.id !== sanitized.id)]);
  return sanitized;
}

export async function updatePatternModerationStatus(
  id: string,
  status: PatternStatus,
  adminEmail: string
): Promise<void> {
  const reviewedAt = new Date().toISOString();
  if (isLiveFirebaseActive && firebaseDb) {
    try {
      await updateDoc(doc(firebaseDb, 'flaggedPatterns', id), {
        status,
        reviewedAt,
        reviewedBy: adminEmail,
      });
      return;
    } catch (err) {
      throw new Error(formatFirebaseError(err));
    }
  }

  const current = readDemoPatterns();
  writeDemoPatterns(
    current.map((p) =>
      p.id === id ? { ...p, status, reviewedAt, reviewedBy: adminEmail } : p
    )
  );
}

export async function deleteFlaggedPattern(id: string): Promise<void> {
  if (isLiveFirebaseActive && firebaseDb) {
    try {
      await deleteDoc(doc(firebaseDb, 'flaggedPatterns', id));
      return;
    } catch (err) {
      throw new Error(formatFirebaseError(err));
    }
  }

  writeDemoPatterns(readDemoPatterns().filter((p) => p.id !== id));
}
