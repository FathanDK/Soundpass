import { Concert } from '../types';

const STORAGE_KEYS = {
  CUSTOM_CONCERTS: 'soundpass_custom_concerts',
  DELETED_CONCERTS: 'soundpass_deleted_ids',
};

const SYSTEM_MOCK_IDS = ['cct-1', 'cct-2', 'cct-3'];

// Retrieve all user-created or edited concerts from localStorage
export const getLocalCustomConcerts = (): Concert[] => {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.CUSTOM_CONCERTS);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(c => c && c.id && !SYSTEM_MOCK_IDS.includes(c.id));
  } catch (err) {
    console.error('[Storage] Error reading custom concerts:', err);
    return [];
  }
};

// Retrieve all deleted concert IDs from localStorage
export const getLocalDeletedIds = (): string[] => {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.DELETED_CONCERTS);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch (err) {
    console.error('[Storage] Error reading deleted IDs:', err);
    return [];
  }
};

// Save or update a concert in localStorage
export const saveLocalCustomConcert = (concert: Concert): void => {
  try {
    if (!concert || !concert.id) return;
    const existing = getLocalCustomConcerts();
    const idx = existing.findIndex(c => c.id === concert.id);

    let updated: Concert[];
    if (idx !== -1) {
      updated = [...existing];
      updated[idx] = concert;
    } else {
      updated = [concert, ...existing];
    }

    localStorage.setItem(STORAGE_KEYS.CUSTOM_CONCERTS, JSON.stringify(updated));

    // Also remove from deleted IDs if it was previously marked deleted
    const deleted = getLocalDeletedIds();
    if (deleted.includes(concert.id)) {
      const filteredDeleted = deleted.filter(id => id !== concert.id);
      localStorage.setItem(STORAGE_KEYS.DELETED_CONCERTS, JSON.stringify(filteredDeleted));
    }
  } catch (err) {
    console.error('[Storage] Error saving custom concert:', err);
  }
};

// Remove a concert from localStorage and mark its ID as permanently deleted
export const removeLocalCustomConcert = (concertId: string): void => {
  try {
    // 1. Remove from custom concerts
    const custom = getLocalCustomConcerts();
    const filteredCustom = custom.filter(c => c.id !== concertId);
    localStorage.setItem(STORAGE_KEYS.CUSTOM_CONCERTS, JSON.stringify(filteredCustom));

    // 2. Add to deleted IDs
    const deleted = getLocalDeletedIds();
    if (!deleted.includes(concertId)) {
      deleted.push(concertId);
      localStorage.setItem(STORAGE_KEYS.DELETED_CONCERTS, JSON.stringify(deleted));
    }
  } catch (err) {
    console.error('[Storage] Error removing concert:', err);
  }
};

// Merge server concerts with localStorage custom concerts and filter out deleted ones
export const mergeConcertsWithLocal = (serverConcerts: Concert[]): Concert[] => {
  const deletedIds = new Set([...getLocalDeletedIds(), ...SYSTEM_MOCK_IDS]);
  const customConcerts = getLocalCustomConcerts();

  // Filter out any server concerts that were deleted or mock
  const activeServerConcerts = (serverConcerts || []).filter(c => !deletedIds.has(c.id));

  // Map by ID
  const map = new Map<string, Concert>();

  // 1. Add server concerts first (authoritative for live quota, availableSeats, and bookedSeats)
  for (const c of activeServerConcerts) {
    map.set(c.id, c);
    // Synchronize local storage copy with server's updated quota
    saveLocalCustomConcert(c);
  }

  // 2. Add local custom concerts only if not yet present from server
  for (const c of customConcerts) {
    if (!deletedIds.has(c.id) && !map.has(c.id)) {
      map.set(c.id, c);
    }
  }

  // Convert back to array, sorted with newest / custom first, then by date
  const combined = Array.from(map.values());
  combined.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

  return combined;
};
