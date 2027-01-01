import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  setDoc,
  writeBatch,
} from 'firebase/firestore';
import { firebaseDb, formatFirebaseError, isLiveFirebaseActive } from '../lib/firebase';
import type { ScanRecord, ScanRepository } from '../types/scan';
import { SEEDED_SAMPLE_SCANS } from '../data/presets';

const STORAGE_KEY = 'jobshield_ai_scans_v1';
const SEEDED_FLAG_KEY = 'jobshield_ai_seeded_v1';
const CLOUD_DEMO_PREFIX = 'jobshield_ai_cloud_demo_scans_';

function sanitizeForFirestore(record: ScanRecord): Record<string, unknown> {
  // Deep clone via JSON stripping undefined values (Firestore rejects undefined).
  // Truncate rawText snapshot if unusually long so each doc stays well under 1MB.
  const cloned = JSON.parse(JSON.stringify(record)) as ScanRecord;
  if (cloned.inputSnapshot?.rawText && cloned.inputSnapshot.rawText.length > 6000) {
    cloned.inputSnapshot.rawText = cloned.inputSnapshot.rawText.slice(0, 6000);
  }
  if (cloned.title.length > 240) {
    cloned.title = cloned.title.slice(0, 240);
  }
  return cloned as unknown as Record<string, unknown>;
}

/**
 * LocalStorage implementation of ScanRepository for guests and Local Demo Mode.
 */
class LocalStorageScanRepository implements ScanRepository {
  private readRaw(): ScanRecord[] {
    try {
      const seeded = localStorage.getItem(SEEDED_FLAG_KEY);
      const existing = localStorage.getItem(STORAGE_KEY);
      if (!seeded && !existing) {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(SEEDED_SAMPLE_SCANS));
        localStorage.setItem(SEEDED_FLAG_KEY, '1');
        return [...SEEDED_SAMPLE_SCANS];
      }
      if (!existing) {
        return [];
      }
      const parsed = JSON.parse(existing);
      if (!Array.isArray(parsed)) return [];
      return parsed;
    } catch {
      return [];
    }
  }

  private writeRaw(records: ScanRecord[]): void {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(records));
    localStorage.setItem(SEEDED_FLAG_KEY, '1');
  }

  async list(): Promise<ScanRecord[]> {
    const records = this.readRaw();
    return [...records].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  }

  async getById(id: string): Promise<ScanRecord | null> {
    const records = this.readRaw();
    return records.find((r) => r.id === id) ?? null;
  }

  async save(record: ScanRecord): Promise<ScanRecord> {
    const records = this.readRaw();
    const next = [record, ...records.filter((r) => r.id !== record.id)];
    this.writeRaw(next);
    return record;
  }

  async remove(id: string): Promise<void> {
    const records = this.readRaw();
    this.writeRaw(records.filter((r) => r.id !== id));
  }

  async clearAll(): Promise<void> {
    this.writeRaw([]);
  }
}

/**
 * Demo Cloud repository stored per UID in localStorage when firebaseConfig uses placeholders.
 * Lets users test "Sync Local Scans to Cloud" and User Profile deletion without live Firebase keys.
 */
class DemoCloudScanRepository implements ScanRepository {
  private readonly key: string;
  constructor(uid: string) {
    this.key = `${CLOUD_DEMO_PREFIX}${uid}`;
  }

  private readRaw(): ScanRecord[] {
    try {
      const raw = localStorage.getItem(this.key);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  private writeRaw(records: ScanRecord[]): void {
    localStorage.setItem(this.key, JSON.stringify(records));
  }

  async list(): Promise<ScanRecord[]> {
    return [...this.readRaw()].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  }

  async getById(id: string): Promise<ScanRecord | null> {
    return this.readRaw().find((r) => r.id === id) ?? null;
  }

  async save(record: ScanRecord): Promise<ScanRecord> {
    const existing = this.readRaw();
    this.writeRaw([record, ...existing.filter((r) => r.id !== record.id)]);
    return record;
  }

  async remove(id: string): Promise<void> {
    this.writeRaw(this.readRaw().filter((r) => r.id !== id));
  }

  async clearAll(): Promise<void> {
    this.writeRaw([]);
  }
}

/**
 * Live Cloud Firestore repository writing under `users/{uid}/scans/{scanId}`.
 */
class FirestoreScanRepository implements ScanRepository {
  private readonly uid: string;
  constructor(uid: string) {
    this.uid = uid;
  }

  private scansCollection() {
    if (!firebaseDb) {
      throw new Error('Firestore is not initialized.');
    }
    return collection(firebaseDb, 'users', this.uid, 'scans');
  }

  async list(): Promise<ScanRecord[]> {
    try {
      const q = query(this.scansCollection(), orderBy('createdAt', 'desc'), limit(200));
      const snapshot = await getDocs(q);
      return snapshot.docs.map((d) => d.data() as ScanRecord);
    } catch (err) {
      throw new Error(formatFirebaseError(err));
    }
  }

  async getById(id: string): Promise<ScanRecord | null> {
    try {
      if (!firebaseDb) return null;
      const snap = await getDoc(doc(firebaseDb, 'users', this.uid, 'scans', id));
      return snap.exists() ? (snap.data() as ScanRecord) : null;
    } catch (err) {
      throw new Error(formatFirebaseError(err));
    }
  }

  async save(record: ScanRecord): Promise<ScanRecord> {
    try {
      if (!firebaseDb) throw new Error('Firestore is not initialized.');
      await setDoc(doc(firebaseDb, 'users', this.uid, 'scans', record.id), sanitizeForFirestore(record));
      return record;
    } catch (err) {
      throw new Error(formatFirebaseError(err));
    }
  }

  async remove(id: string): Promise<void> {
    try {
      if (!firebaseDb) throw new Error('Firestore is not initialized.');
      await deleteDoc(doc(firebaseDb, 'users', this.uid, 'scans', id));
    } catch (err) {
      throw new Error(formatFirebaseError(err));
    }
  }

  async clearAll(): Promise<void> {
    try {
      if (!firebaseDb) throw new Error('Firestore is not initialized.');
      const snapshot = await getDocs(query(this.scansCollection(), limit(400)));
      if (snapshot.empty) return;
      const batch = writeBatch(firebaseDb);
      for (const d of snapshot.docs) {
        batch.delete(d.ref);
      }
      await batch.commit();
    } catch (err) {
      throw new Error(formatFirebaseError(err));
    }
  }
}

export const localScanRepository: ScanRepository = new LocalStorageScanRepository();

export function getActiveScanRepository(uid: string | null | undefined, isDemoUser: boolean): ScanRepository {
  if (!uid) {
    return localScanRepository;
  }
  if (isLiveFirebaseActive && !isDemoUser) {
    return new FirestoreScanRepository(uid);
  }
  return new DemoCloudScanRepository(uid);
}

/**
 * Counts how many local scans have not yet been synced into the active user's cloud store.
 */
export async function getUnsyncedLocalScans(cloudScans: ScanRecord[]): Promise<ScanRecord[]> {
  const localScans = await localScanRepository.list();
  const cloudIds = new Set(cloudScans.map((s) => s.id));
  return localScans.filter((scan) => !cloudIds.has(scan.id));
}

/**
 * Migrates all unsynced local scans to the signed-in user's cloud repository (deduplicated by ID).
 */
export async function syncLocalScansToCloud(
  repo: ScanRepository,
  existingCloudScans: ScanRecord[]
): Promise<number> {
  const unsynced = await getUnsyncedLocalScans(existingCloudScans);
  for (const scan of unsynced) {
    await repo.save(scan);
  }
  return unsynced.length;
}
