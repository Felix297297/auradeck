import type { StoredTrackRecord, Track } from '../types/music';

const DB_NAME = 'AuraDeckMusicDB';
const DB_VERSION = 2;

const LEGACY_STORE = 'tracks';
const META_STORE = 'tracks_meta';
const AUDIO_STORE = 'tracks_audio';
const COVER_STORE = 'tracks_covers';

type TrackMetaRecord = Omit<Track, 'coverUrl'> & { hasCover?: boolean };

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(META_STORE)) {
        db.createObjectStore(META_STORE, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(AUDIO_STORE)) {
        db.createObjectStore(AUDIO_STORE);
      }
      if (!db.objectStoreNames.contains(COVER_STORE)) {
        db.createObjectStore(COVER_STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

/**
 * Request persistent browser storage so Chromium/Edge/Safari won't evict imported songs.
 */
export async function requestPersistentStorage(): Promise<boolean> {
  try {
    if (navigator.storage && navigator.storage.persist) {
      return await navigator.storage.persist();
    }
  } catch {
    // ignore
  }
  return false;
}

/**
 * One-time cursor migration from v1 `tracks` store into split v2 stores
 * without ever loading all audio blobs into RAM at once.
 */
async function migrateLegacyStoreIfNeeded(db: IDBDatabase): Promise<void> {
  if (!db.objectStoreNames.contains(LEGACY_STORE)) return;

  // Check if legacy store has any records
  const count = await new Promise<number>((resolve) => {
    const tx = db.transaction(LEGACY_STORE, 'readonly');
    const req = tx.objectStore(LEGACY_STORE).count();
    req.onsuccess = () => resolve(req.result || 0);
    req.onerror = () => resolve(0);
  });
  if (count === 0) return;

  // Stream records one by one via cursor
  await new Promise<void>((resolve) => {
    const tx = db.transaction([LEGACY_STORE, META_STORE, AUDIO_STORE, COVER_STORE], 'readwrite');
    const legacy = tx.objectStore(LEGACY_STORE);
    const metaStore = tx.objectStore(META_STORE);
    const audioStore = tx.objectStore(AUDIO_STORE);
    const coverStore = tx.objectStore(COVER_STORE);

    const cursorReq = legacy.openCursor();
    cursorReq.onsuccess = () => {
      const cursor = cursorReq.result;
      if (!cursor) return;
      const rec = cursor.value as StoredTrackRecord;
      if (rec && rec.id) {
        const { audioBlob, coverBlob, ...meta } = rec;
        metaStore.put({ ...meta, hasCover: !!coverBlob });
        if (audioBlob) audioStore.put(audioBlob, rec.id);
        if (coverBlob) coverStore.put(coverBlob, rec.id);
        cursor.delete();
      }
      cursor.continue();
    };
    tx.oncomplete = () => resolve();
    tx.onerror = () => resolve();
  });
}

export async function saveTrackRecord(record: StoredTrackRecord): Promise<void> {
  const db = await openDB();
  const { audioBlob, coverBlob, ...meta } = record;
  const metaRecord: TrackMetaRecord = { ...meta, hasCover: !!coverBlob };

  return new Promise((resolve, reject) => {
    const tx = db.transaction([META_STORE, AUDIO_STORE, COVER_STORE], 'readwrite');
    tx.objectStore(META_STORE).put(metaRecord);
    tx.objectStore(AUDIO_STORE).put(audioBlob, record.id);
    if (coverBlob) {
      tx.objectStore(COVER_STORE).put(coverBlob, record.id);
    }
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

/**
 * Fast startup load: reads ONLY lightweight metadata + cover thumbnails,
 * NEVER touching the multi-gigabyte audio blobs store!
 */
export async function getAllTracks(): Promise<Track[]> {
  const db = await openDB();
  await migrateLegacyStoreIfNeeded(db);

  const metas = await new Promise<TrackMetaRecord[]>((resolve, reject) => {
    const tx = db.transaction(META_STORE, 'readonly');
    const req = tx.objectStore(META_STORE).getAll();
    req.onsuccess = () => resolve((req.result as TrackMetaRecord[]) || []);
    req.onerror = () => reject(req.error);
  });

  // Deduplicate cover object URLs by album so 400+ songs use minimal memory
  const albumCoverUrls = new Map<string, string>();
  const tracks: Track[] = [];

  for (const meta of metas) {
    let coverUrl: string | undefined;
    if (meta.hasCover) {
      const albumKey = `${meta.album}|||${meta.albumArtist || meta.artist}`;
      if (albumCoverUrls.has(albumKey)) {
        coverUrl = albumCoverUrls.get(albumKey);
      } else {
        const blob = await getTrackCoverBlobFromDb(db, meta.id);
        if (blob) {
          coverUrl = URL.createObjectURL(blob);
          albumCoverUrls.set(albumKey, coverUrl);
        }
      }
    }
    const { hasCover: _hc, ...cleanMeta } = meta;
    tracks.push({ ...cleanMeta, coverUrl });
  }

  return tracks;
}

function getTrackCoverBlobFromDb(db: IDBDatabase, id: string): Promise<Blob | null> {
  return new Promise((resolve) => {
    const tx = db.transaction(COVER_STORE, 'readonly');
    const req = tx.objectStore(COVER_STORE).get(id);
    req.onsuccess = () => resolve((req.result as Blob | undefined) ?? null);
    req.onerror = () => resolve(null);
  });
}

export async function getTrackAudioBlob(id: string): Promise<Blob | null> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(AUDIO_STORE, 'readonly');
    const req = tx.objectStore(AUDIO_STORE).get(id);
    req.onsuccess = () => resolve((req.result as Blob | undefined) ?? null);
    req.onerror = () => reject(req.error);
  });
}

export async function getTrackCoverBlob(id: string): Promise<Blob | null> {
  const db = await openDB();
  return getTrackCoverBlobFromDb(db, id);
}

export async function updateTrackFields(
  id: string,
  patch: Partial<Omit<StoredTrackRecord, 'id' | 'audioBlob' | 'coverBlob'>>
): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(META_STORE, 'readwrite');
    const store = tx.objectStore(META_STORE);
    const getReq = store.get(id);
    getReq.onsuccess = () => {
      const rec = getReq.result as TrackMetaRecord | undefined;
      if (!rec) {
        resolve();
        return;
      }
      store.put({ ...rec, ...patch });
    };
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function deleteTrackRecord(id: string): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction([META_STORE, AUDIO_STORE, COVER_STORE], 'readwrite');
    tx.objectStore(META_STORE).delete(id);
    tx.objectStore(AUDIO_STORE).delete(id);
    tx.objectStore(COVER_STORE).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function clearAllTracks(): Promise<void> {
  const db = await openDB();
  const stores = [META_STORE, AUDIO_STORE, COVER_STORE];
  if (db.objectStoreNames.contains(LEGACY_STORE)) stores.push(LEGACY_STORE);
  return new Promise((resolve, reject) => {
    const tx = db.transaction(stores, 'readwrite');
    for (const s of stores) {
      tx.objectStore(s).clear();
    }
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}
