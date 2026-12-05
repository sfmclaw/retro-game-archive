import type { PlaylistData, SceneType, WatchProgressState } from '../types/playlist';

const PROGRESS_STORAGE_KEY = 'retro-game-stitcher-progress-v1';
const CUSTOM_PLAYLIST_STORAGE_KEY = 'retro-game-stitcher-custom-playlist-v1';

const VALID_SCENE_TYPES: SceneType[] = ['오프닝', '명장면', '보스전', '엔딩'];
const FORBIDDEN_STAT_KEYS = new Set([
  'viewCount',
  'likeCount',
  'dislikeCount',
  'favoriteCount',
  'commentCount',
  'subscriberCount',
  'statistics',
]);

/** 시청 완료 목록 및 이어보기 위치를 localStorage에서 불러옵니다. */
export function loadWatchProgress(): WatchProgressState {
  try {
    const raw = window.localStorage.getItem(PROGRESS_STORAGE_KEY);
    if (!raw) {
      return { watchedClipKeys: [], lastClipKey: null, updatedAt: null };
    }
    const parsed = JSON.parse(raw) as Partial<WatchProgressState>;
    return {
      watchedClipKeys: Array.isArray(parsed.watchedClipKeys)
        ? parsed.watchedClipKeys.filter((k): k is string => typeof k === 'string')
        : [],
      lastClipKey: typeof parsed.lastClipKey === 'string' ? parsed.lastClipKey : null,
      updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : null,
    };
  } catch {
    return { watchedClipKeys: [], lastClipKey: null, updatedAt: null };
  }
}

export function saveWatchProgress(state: WatchProgressState): void {
  try {
    window.localStorage.setItem(PROGRESS_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // 프라이빗 브라우징 등에서 localStorage 쓰기 불가 시 조용히 무시합니다.
  }
}

/** 사용자 편집 플레이리스트를 불러옵니다. */
export function loadCustomPlaylist(): PlaylistData | null {
  try {
    const raw = window.localStorage.getItem(CUSTOM_PLAYLIST_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    const validated = validateAndSanitizePlaylist(parsed);
    return validated.data;
  } catch {
    return null;
  }
}

export function saveCustomPlaylist(playlist: PlaylistData): void {
  try {
    window.localStorage.setItem(CUSTOM_PLAYLIST_STORAGE_KEY, JSON.stringify(playlist));
  } catch {
    // 저장 실패 시 무시
  }
}

export function clearCustomPlaylist(): void {
  try {
    window.localStorage.removeItem(CUSTOM_PLAYLIST_STORAGE_KEY);
  } catch {
    // 무시
  }
}

/**
 * 가져온 JSON 데이터를 스키마 검증하고, YouTube API 통계 필드가 실수로 포함되었을 경우
 * 정책 준수를 위해 철저히 제거(정화)합니다.
 */
export function validateAndSanitizePlaylist(raw: unknown): {
  data: PlaylistData | null;
  error: string | null;
} {
  if (!raw || typeof raw !== 'object') {
    return { data: null, error: '올바른 JSON 객체 형식이 아닙니다.' };
  }
  const obj = raw as Record<string, unknown>;
  const rawGames = Array.isArray(obj.games) ? obj.games : Array.isArray(raw) ? raw : null;
  if (!rawGames || rawGames.length === 0) {
    return { data: null, error: 'games 배열이 비어 있거나 올바르지 않습니다.' };
  }

  const sanitizedGames = [];
  for (let i = 0; i < rawGames.length; i += 1) {
    const g = rawGames[i] as Record<string, unknown>;
    if (!g || typeof g !== 'object') continue;
    const gameId = typeof g.gameId === 'string' && g.gameId.trim() ? g.gameId.trim() : `custom-game-${i + 1}`;
    const title = typeof g.title === 'string' && g.title.trim() ? g.title.trim() : `이름 없는 게임 ${i + 1}`;
    const year = typeof g.year === 'number' && g.year >= 1980 && g.year <= 2030 ? Math.floor(g.year) : 1998;
    const platform = typeof g.platform === 'string' && g.platform.trim() ? g.platform.trim() : 'PC (Windows)';
    const genre = typeof g.genre === 'string' && g.genre.trim() ? g.genre.trim() : 'RPG';
    const videoId = typeof g.videoId === 'string' ? g.videoId.trim() : '';
    if (!/^[A-Za-z0-9_-]{11}$/.test(videoId)) {
      return { data: null, error: `'${title}' 항목의 videoId가 올바른 11자리 형식이 아닙니다.` };
    }

    const fallbackVideoIds = Array.isArray(g.fallbackVideoIds)
      ? g.fallbackVideoIds
          .filter((v): v is string => typeof v === 'string' && /^[A-Za-z0-9_-]{11}$/.test(v.trim()))
          .map((v) => v.trim())
      : [];

    const rawClips = Array.isArray(g.clips) ? g.clips : [];
    const sanitizedClips = [];
    for (let j = 0; j < rawClips.length; j += 1) {
      const c = rawClips[j] as Record<string, unknown>;
      if (!c || typeof c !== 'object') continue;
      // 금지 통계 필드는 의도적으로 무시
      for (const forbidden of FORBIDDEN_STAT_KEYS) {
        if (forbidden in c) {
          // 정책 준수: 가져올 때 통계 필드를 저장하지 않고 폐기
        }
      }
      const startSeconds = Math.max(0, Math.floor(Number(c.startSeconds) || 0));
      const endSeconds = Math.max(startSeconds + 1, Math.floor(Number(c.endSeconds) || startSeconds + 60));
      const sceneTypeRaw = typeof c.sceneType === 'string' ? c.sceneType : '명장면';
      const sceneType: SceneType = VALID_SCENE_TYPES.includes(sceneTypeRaw as SceneType)
        ? (sceneTypeRaw as SceneType)
        : '명장면';
      const clipTitle =
        typeof c.clipTitle === 'string' && c.clipTitle.trim() ? c.clipTitle.trim() : `주요 장면 #${j + 1}`;
      const nostalgiaNote =
        typeof c.nostalgiaNote === 'string' && c.nostalgiaNote.trim()
          ? c.nostalgiaNote.trim()
          : '1996~2003년 원작의 감성을 그대로 담은 추억의 장면입니다.';
      const clipVideoId =
        typeof c.videoId === 'string' && /^[A-Za-z0-9_-]{11}$/.test(c.videoId.trim()) ? c.videoId.trim() : undefined;

      sanitizedClips.push({
        startSeconds,
        endSeconds,
        sceneType,
        clipTitle,
        nostalgiaNote,
        ...(clipVideoId ? { videoId: clipVideoId } : {}),
      });
    }

    if (sanitizedClips.length === 0) {
      return { data: null, error: `'${title}' 항목에 최소 1개 이상의 클립 구간이 필요합니다.` };
    }

    sanitizedGames.push({
      gameId,
      title,
      year,
      platform,
      genre,
      videoId,
      fallbackVideoIds,
      clips: sanitizedClips,
    });
  }

  if (sanitizedGames.length === 0) {
    return { data: null, error: '유효한 게임 데이터가 없습니다.' };
  }

  return {
    data: {
      archiveTitle:
        typeof obj.archiveTitle === 'string' && obj.archiveTitle.trim()
          ? obj.archiveTitle.trim()
          : '1996~2003 명작 PC 게임 추억 정주행 아카이브',
      archiveSubtitle:
        typeof obj.archiveSubtitle === 'string' && obj.archiveSubtitle.trim()
          ? obj.archiveSubtitle.trim()
          : '원작 그대로의 주요 장면을 순차적으로 이어 보는 유튜브 가상 짜깁기 아카이브',
      version: typeof obj.version === 'string' ? obj.version : '1.0.0',
      games: sanitizedGames,
    },
    error: null,
  };
}
