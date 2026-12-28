import type { QualityPreset } from '../game/core/GameTypes';
import { sanitizeSaveData, type SaveProfile } from './SaveSchema';

const DB_NAME = 'delivery-gone-wrong-db';
const DB_VERSION = 1;
const STORE_NAME = 'saves';
const PROFILE_KEY = 'profile-v1';

export class SaveRepository {
  private openDb(): Promise<IDBDatabase> {
    return new Promise((resolve, reject) => {
      if (typeof indexedDB === 'undefined') {
        reject(new Error('IndexedDB unavailable'));
        return;
      }
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error ?? new Error('Failed to open IndexedDB'));
    });
  }

  async load(
    defaultQuality: QualityPreset,
    defaultTouch: boolean
  ): Promise<{ profile: SaveProfile; hasExistingSave: boolean }> {
    try {
      const db = await this.openDb();
      const raw = await new Promise<unknown>((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const store = tx.objectStore(STORE_NAME);
        const req = store.get(PROFILE_KEY);
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      });
      db.close();
      if (!raw) {
        return {
          profile: sanitizeSaveData(null, defaultQuality, defaultTouch),
          hasExistingSave: false,
        };
      }
      return {
        profile: sanitizeSaveData(raw, defaultQuality, defaultTouch),
        hasExistingSave: true,
      };
    } catch {
      return {
        profile: sanitizeSaveData(null, defaultQuality, defaultTouch),
        hasExistingSave: false,
      };
    }
  }

  async save(profile: SaveProfile): Promise<void> {
    try {
      const db = await this.openDb();
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        const store = tx.objectStore(STORE_NAME);
        const req = store.put({ ...profile, updatedAt: Date.now() }, PROFILE_KEY);
        req.onsuccess = () => resolve();
        req.onerror = () => reject(req.error);
      });
      db.close();
    } catch {
      // Non-fatal fallback in restricted browsing modes
    }
  }
}
