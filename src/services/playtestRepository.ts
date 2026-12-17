import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import {
  getSampleLevels,
  isDifficultyRating,
  loadSavedLevels,
  parseLevelJson,
  sumBoosters,
  type LevelDefinition,
  type LevelDifficultyRatingRecord,
  type NewDifficultyRatingInput,
  type NewPlayAttemptInput,
  type PlayAttemptRecord,
} from '../engine';

export const VISIBILITY_STORAGE_KEY = 'carmatch_demo_level_visibility_v1';
export const OFFICIAL_STORAGE_KEY = 'carmatch_demo_level_official_v1';
export const ATTEMPTS_STORAGE_KEY = 'carmatch_demo_play_attempts_v1';
export const RATINGS_STORAGE_KEY = 'carmatch_demo_level_ratings_v1';
export const PLAYER_NAME_STORAGE_KEY = 'carmatch_demo_player_name_v1';

const SUPABASE_URL = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim() ?? '';
const SUPABASE_ANON_KEY =
  (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim() ?? '';

let cachedClient: SupabaseClient | null = null;

export function isCloudSyncEnabled(): boolean {
  return Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);
}

function getSupabase(): SupabaseClient | null {
  if (!isCloudSyncEnabled()) return null;
  if (!cachedClient) {
    cachedClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
  }
  return cachedClient;
}

export type LevelVisibilityMap = Record<string, boolean>;
export type LevelOfficialMap = Record<string, boolean>;

export function loadLocalVisibilityMap(): LevelVisibilityMap {
  try {
    const raw = window.localStorage.getItem(VISIBILITY_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as LevelVisibilityMap) : {};
  } catch {
    return {};
  }
}

export function saveLocalVisibilityMap(map: LevelVisibilityMap): void {
  try {
    window.localStorage.setItem(VISIBILITY_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // ignore quota issues
  }
}

export function loadLocalOfficialMap(): LevelOfficialMap {
  try {
    const raw = window.localStorage.getItem(OFFICIAL_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as LevelOfficialMap) : {};
  } catch {
    return {};
  }
}

export function saveLocalOfficialMap(map: LevelOfficialMap): void {
  try {
    window.localStorage.setItem(OFFICIAL_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // ignore quota issues
  }
}

export function loadLocalAttempts(): PlayAttemptRecord[] {
  try {
    const raw = window.localStorage.getItem(ATTEMPTS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as PlayAttemptRecord[]) : [];
  } catch {
    return [];
  }
}

export function saveLocalAttempts(attempts: PlayAttemptRecord[]): void {
  try {
    window.localStorage.setItem(ATTEMPTS_STORAGE_KEY, JSON.stringify(attempts));
  } catch {
    // ignore quota issues
  }
}

export function loadLocalRatings(): LevelDifficultyRatingRecord[] {
  try {
    const raw = window.localStorage.getItem(RATINGS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as LevelDifficultyRatingRecord[]) : [];
  } catch {
    return [];
  }
}

export function saveLocalRatings(ratings: LevelDifficultyRatingRecord[]): void {
  try {
    window.localStorage.setItem(RATINGS_STORAGE_KEY, JSON.stringify(ratings));
  } catch {
    // ignore quota issues
  }
}

export function loadRememberedPlayerName(): string {
  try {
    return window.localStorage.getItem(PLAYER_NAME_STORAGE_KEY) ?? '';
  } catch {
    return '';
  }
}

export function saveRememberedPlayerName(name: string): void {
  try {
    window.localStorage.setItem(PLAYER_NAME_STORAGE_KEY, name.trim());
  } catch {
    // ignore
  }
}

/**
 * Syncs a saved/sample level along with its visibility (`isPublished`) and `isOfficial`
 * flags to Supabase when Cloud Sync is configured, and updates local caches.
 */
export async function syncLevelAndVisibility(
  level: LevelDefinition,
  isPublished: boolean,
  isOfficial?: boolean,
): Promise<{ syncedToCloud: boolean; error?: string }> {
  const vis = loadLocalVisibilityMap();
  vis[level.id] = isPublished;
  saveLocalVisibilityMap(vis);

  const offMap = loadLocalOfficialMap();
  const resolvedOfficial = isOfficial !== undefined ? isOfficial : Boolean(offMap[level.id]);
  offMap[level.id] = resolvedOfficial;
  saveLocalOfficialMap(offMap);

  const client = getSupabase();
  if (!client) return { syncedToCloud: false };

  const { error } = await client.from('car_match_levels').upsert(
    {
      id: level.id,
      name: level.name,
      is_published: isPublished,
      is_official: resolvedOfficial,
      is_sample: level.id.startsWith('sample-'),
      definition: level,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'id' },
  );

  if (error) {
    return { syncedToCloud: false, error: error.message };
  }
  return { syncedToCloud: true };
}

export async function deleteCloudLevel(
  levelId: string,
): Promise<{ deletedFromCloud: boolean; error?: string }> {
  const vis = loadLocalVisibilityMap();
  delete vis[levelId];
  saveLocalVisibilityMap(vis);

  const offMap = loadLocalOfficialMap();
  delete offMap[levelId];
  saveLocalOfficialMap(offMap);

  const client = getSupabase();
  if (!client) return { deletedFromCloud: false };
  const { error } = await client.from('car_match_levels').delete().eq('id', levelId);
  if (error) {
    return { deletedFromCloud: false, error: error.message };
  }
  return { deletedFromCloud: true };
}

export interface PlayableLevelEntry {
  level: LevelDefinition;
  isSample: boolean;
  isPublished: boolean;
  isOfficial: boolean;
}

export type CatalogFilterMode = 'all' | 'published' | 'official';

function applyCatalogFilter(
  entries: PlayableLevelEntry[],
  mode: CatalogFilterMode,
): PlayableLevelEntry[] {
  if (mode === 'published') return entries.filter((e) => e.isPublished);
  if (mode === 'official') return entries.filter((e) => e.isOfficial);
  return entries;
}

/**
 * Loads the complete list of levels + their visibility & official flags (merging Cloud
 * Supabase rows with built-in samples & local saved levels).
 * Accepts boolean (`true` = `'published'`, `false` = `'all'`) or explicit `'all' | 'published' | 'official'`.
 */
export async function fetchLevelsCatalog(
  filter: boolean | CatalogFilterMode = 'all',
): Promise<{ entries: PlayableLevelEntry[]; source: 'cloud' | 'local'; error?: string }> {
  const mode: CatalogFilterMode =
    typeof filter === 'boolean' ? (filter ? 'published' : 'all') : filter;
  const samples = getSampleLevels();
  const localVis = loadLocalVisibilityMap();
  const localOff = loadLocalOfficialMap();
  const client = getSupabase();

  if (client) {
    const { data, error } = await client
      .from('car_match_levels')
      .select('id, is_published, is_official, is_sample, definition, updated_at')
      .order('updated_at', { ascending: false });

    if (!error && Array.isArray(data)) {
      const cloudVis: LevelVisibilityMap = {};
      const cloudOff: LevelOfficialMap = {};
      const customEntries: PlayableLevelEntry[] = [];
      const seenIds = new Set<string>();

      for (const row of data) {
        const id = String(row.id);
        const pub = row.is_published !== false;
        const off = row.is_official === true;
        cloudVis[id] = pub;
        cloudOff[id] = off;

        if (!id.startsWith('sample-')) {
          const parsed = parseLevelJson(JSON.stringify(row.definition));
          if (parsed.ok) {
            seenIds.add(id);
            customEntries.push({
              level: parsed.level,
              isSample: false,
              isPublished: pub,
              isOfficial: off,
            });
          }
        }
      }

      // Merge local saved levels that haven't been synced yet (only in Editor `'all'` view)
      if (mode === 'all') {
        for (const localLvl of loadSavedLevels()) {
          if (!seenIds.has(localLvl.id)) {
            customEntries.push({
              level: localLvl,
              isSample: false,
              isPublished: localVis[localLvl.id] !== false,
              isOfficial: Boolean(localOff[localLvl.id]),
            });
          }
        }
      }

      const sampleEntries: PlayableLevelEntry[] = samples.map((lvl) => ({
        level: lvl,
        isSample: true,
        isPublished: cloudVis[lvl.id] !== undefined ? cloudVis[lvl.id] : localVis[lvl.id] !== false,
        isOfficial: cloudOff[lvl.id] !== undefined ? cloudOff[lvl.id] : Boolean(localOff[lvl.id]),
      }));

      const merged = [...customEntries, ...sampleEntries];
      return {
        entries: applyCatalogFilter(merged, mode),
        source: 'cloud',
      };
    }

    // Cloud failed -> graceful fallback to local
    const fallback = buildLocalCatalog(samples, localVis, localOff, mode);
    return { entries: fallback, source: 'local', error: error?.message };
  }

  return {
    entries: buildLocalCatalog(samples, localVis, localOff, mode),
    source: 'local',
  };
}

function buildLocalCatalog(
  samples: LevelDefinition[],
  vis: LevelVisibilityMap,
  off: LevelOfficialMap,
  mode: CatalogFilterMode,
): PlayableLevelEntry[] {
  const saved = loadSavedLevels();
  const customEntries: PlayableLevelEntry[] = saved.map((lvl) => ({
    level: lvl,
    isSample: false,
    isPublished: vis[lvl.id] !== false,
    isOfficial: Boolean(off[lvl.id]),
  }));
  const sampleEntries: PlayableLevelEntry[] = samples.map((lvl) => ({
    level: lvl,
    isSample: true,
    isPublished: vis[lvl.id] !== false,
    isOfficial: Boolean(off[lvl.id]),
  }));
  return applyCatalogFilter([...customEntries, ...sampleEntries], mode);
}

/**
 * Records a completed/lost/abandoned play attempt to Supabase (when configured)
 * and always caches locally so data is never lost offline.
 */
export async function recordPlayAttempt(
  input: NewPlayAttemptInput,
): Promise<{ record: PlayAttemptRecord; syncedToCloud: boolean; error?: string }> {
  const now = new Date().toISOString();
  const localRecord: PlayAttemptRecord = {
    ...input,
    id: `att-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
    totalBoostersUsed: sumBoosters(input.boosters),
    createdAt: now,
  };

  // Always cache locally first
  const localList = loadLocalAttempts();
  saveLocalAttempts([localRecord, ...localList].slice(0, 1000));

  const client = getSupabase();
  if (!client) {
    return { record: localRecord, syncedToCloud: false };
  }

  const { data, error } = await client
    .from('car_match_play_attempts')
    .insert({
      player_name: input.playerName,
      level_id: input.levelId,
      level_name: input.levelName,
      attempt_number: input.attemptNumber,
      outcome: input.outcome,
      duration_seconds: input.durationSeconds,
      moves_count: input.movesCount,
      boosters_undo: input.boosters.undo,
      boosters_shuffle: input.boosters.shuffle,
      boosters_push_out: input.boosters.pushOut,
      boosters_magnet: input.boosters.magnet,
    })
    .select('*')
    .single();

  if (error || !data) {
    return { record: localRecord, syncedToCloud: false, error: error?.message };
  }

  return {
    record: mapSupabaseAttemptRow(data),
    syncedToCloud: true,
  };
}

function mapSupabaseAttemptRow(row: Record<string, unknown>): PlayAttemptRecord {
  const undo = Number(row.boosters_undo ?? 0);
  const shuffle = Number(row.boosters_shuffle ?? 0);
  const pushOut = Number(row.boosters_push_out ?? 0);
  const magnet = Number(row.boosters_magnet ?? 0);
  return {
    id: String(row.id),
    playerName: String(row.player_name ?? 'Ẩn danh'),
    levelId: String(row.level_id ?? ''),
    levelName: String(row.level_name ?? 'Màn chưa rõ'),
    attemptNumber: Number(row.attempt_number ?? 1),
    outcome:
      row.outcome === 'won' || row.outcome === 'lost' || row.outcome === 'abandoned'
        ? row.outcome
        : 'lost',
    durationSeconds: Number(row.duration_seconds ?? 0),
    movesCount: Number(row.moves_count ?? 0),
    boosters: { undo, shuffle, pushOut, magnet },
    totalBoostersUsed: Number(row.total_boosters_used ?? undo + shuffle + pushOut + magnet),
    createdAt: String(row.created_at ?? new Date().toISOString()),
  };
}

export async function fetchPlayAttempts(): Promise<{
  attempts: PlayAttemptRecord[];
  source: 'cloud' | 'local';
  error?: string;
}> {
  const client = getSupabase();
  if (client) {
    const { data, error } = await client
      .from('car_match_play_attempts')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(1000);

    if (!error && Array.isArray(data)) {
      return {
        attempts: data.map((r) => mapSupabaseAttemptRow(r as Record<string, unknown>)),
        source: 'cloud',
      };
    }
    return {
      attempts: loadLocalAttempts(),
      source: 'local',
      error: error?.message,
    };
  }

  return {
    attempts: loadLocalAttempts(),
    source: 'local',
  };
}

function mapSupabaseRatingRow(row: Record<string, unknown>): LevelDifficultyRatingRecord | null {
  if (!isDifficultyRating(row.difficulty)) return null;
  const createdAt = String(row.created_at ?? new Date().toISOString());
  return {
    id: String(row.id),
    attemptId: String(row.attempt_id ?? ''),
    playerName: String(row.player_name ?? 'Ẩn danh'),
    levelId: String(row.level_id ?? ''),
    levelName: String(row.level_name ?? 'Màn chưa rõ'),
    difficulty: row.difficulty,
    createdAt,
    updatedAt: String(row.updated_at ?? createdAt),
  };
}

/**
 * Saves or updates a player's difficulty rating for a custom level attempt.
 * Uses `attempt_id` as the unique key so changing selection on the result modal
 * cleanly updates the same rating instead of creating duplicates.
 */
export async function saveDifficultyRating(
  input: NewDifficultyRatingInput,
): Promise<{ record: LevelDifficultyRatingRecord; syncedToCloud: boolean; error?: string }> {
  const now = new Date().toISOString();
  const localList = loadLocalRatings();
  const existingIdx = localList.findIndex((r) => r.attemptId === input.attemptId);
  const localRecord: LevelDifficultyRatingRecord = {
    id:
      existingIdx >= 0
        ? localList[existingIdx].id
        : `rat-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
    attemptId: input.attemptId,
    playerName: input.playerName,
    levelId: input.levelId,
    levelName: input.levelName,
    difficulty: input.difficulty,
    createdAt: existingIdx >= 0 ? localList[existingIdx].createdAt : now,
    updatedAt: now,
  };

  const nextLocal =
    existingIdx >= 0
      ? localList.map((r, i) => (i === existingIdx ? localRecord : r))
      : [localRecord, ...localList].slice(0, 1000);
  saveLocalRatings(nextLocal);

  const client = getSupabase();
  if (!client) {
    return { record: localRecord, syncedToCloud: false };
  }

  const { data, error } = await client
    .from('car_match_level_ratings')
    .upsert(
      {
        attempt_id: input.attemptId,
        player_name: input.playerName,
        level_id: input.levelId,
        level_name: input.levelName,
        difficulty: input.difficulty,
        updated_at: now,
      },
      { onConflict: 'attempt_id' },
    )
    .select('*')
    .single();

  if (error || !data) {
    return { record: localRecord, syncedToCloud: false, error: error?.message };
  }

  const mapped = mapSupabaseRatingRow(data as Record<string, unknown>);
  return {
    record: mapped ?? localRecord,
    syncedToCloud: true,
  };
}

export async function fetchDifficultyRatings(): Promise<{
  ratings: LevelDifficultyRatingRecord[];
  source: 'cloud' | 'local';
  error?: string;
}> {
  const client = getSupabase();
  if (client) {
    const { data, error } = await client
      .from('car_match_level_ratings')
      .select('*')
      .order('updated_at', { ascending: false })
      .limit(1000);

    if (!error && Array.isArray(data)) {
      const mapped = data
        .map((r) => mapSupabaseRatingRow(r as Record<string, unknown>))
        .filter((r): r is LevelDifficultyRatingRecord => r !== null);
      return { ratings: mapped, source: 'cloud' };
    }
    return {
      ratings: loadLocalRatings(),
      source: 'local',
      error: error?.message,
    };
  }

  return {
    ratings: loadLocalRatings(),
    source: 'local',
  };
}
