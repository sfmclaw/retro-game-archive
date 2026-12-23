import type {
  ArchiveData,
  ArchiveGameEntry,
  ArchiveUserState,
  SceneChapter,
  SceneType,
  ScreenshotFrame,
  SlideshowIntervalSec,
} from '../types/archive';

const USER_STATE_KEY = 'retro-game-screenshot-archive-state-v2';
const CUSTOM_ARCHIVE_KEY = 'retro-game-screenshot-archive-custom-v2';

const VALID_SCENE_TYPES: SceneType[] = ['오프닝', '명장면', '보스전', '엔딩'];
const VALID_SLIDESHOW_SEC: SlideshowIntervalSec[] = [3, 5, 8, 12];

const FORBIDDEN_STAT_KEYS = new Set([
  'viewCount',
  'likeCount',
  'dislikeCount',
  'favoriteCount',
  'commentCount',
  'subscriberCount',
  'statistics',
]);

const DEFAULT_USER_STATE: ArchiveUserState = {
  viewedFrameKeys: [],
  favoriteFrameKeys: [],
  lastFrameKey: null,
  crtScanlines: false,
  pixelCrisp: false,
  slideshowSeconds: 5,
  updatedAt: null,
};

/** 안전한 이미지 src 판별 (로컬 상대경로, http/https, data:image만 허용) */
export function isSafeImageSrc(src: string): boolean {
  const trimmed = src.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('./') || trimmed.startsWith('/')) return true;
  if (/^https?:\/\/\S+$/i.test(trimmed)) return true;
  if (/^data:image\/(?:png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/i.test(trimmed)) return true;
  return false;
}

/** 사용자 감상 진행률·스크랩북·보기 설정을 localStorage에서 불러옵니다. */
export function loadUserState(): ArchiveUserState {
  try {
    const raw = window.localStorage.getItem(USER_STATE_KEY);
    if (!raw) return { ...DEFAULT_USER_STATE };
    const parsed = JSON.parse(raw) as Partial<ArchiveUserState>;
    const sec = Number(parsed.slideshowSeconds) as SlideshowIntervalSec;
    return {
      viewedFrameKeys: Array.isArray(parsed.viewedFrameKeys)
        ? parsed.viewedFrameKeys.filter((k): k is string => typeof k === 'string')
        : [],
      favoriteFrameKeys: Array.isArray(parsed.favoriteFrameKeys)
        ? parsed.favoriteFrameKeys.filter((k): k is string => typeof k === 'string')
        : [],
      lastFrameKey: typeof parsed.lastFrameKey === 'string' ? parsed.lastFrameKey : null,
      crtScanlines: Boolean(parsed.crtScanlines),
      pixelCrisp: Boolean(parsed.pixelCrisp),
      slideshowSeconds: VALID_SLIDESHOW_SEC.includes(sec) ? sec : 5,
      updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : null,
    };
  } catch {
    return { ...DEFAULT_USER_STATE };
  }
}

export function saveUserState(state: ArchiveUserState): void {
  try {
    window.localStorage.setItem(USER_STATE_KEY, JSON.stringify(state));
  } catch {
    // 프라이빗 브라우징이나 저장 용량 초과 시 조용히 무시합니다.
  }
}

/** 사용자가 편집기에서 커스텀 수정한 아카이브 데이터를 불러옵니다. */
export function loadCustomArchive(): ArchiveData | null {
  try {
    const raw = window.localStorage.getItem(CUSTOM_ARCHIVE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    const { data } = validateAndSanitizeArchive(parsed);
    return data;
  } catch {
    return null;
  }
}

export function saveCustomArchive(archive: ArchiveData): boolean {
  try {
    window.localStorage.setItem(CUSTOM_ARCHIVE_KEY, JSON.stringify(archive));
    return true;
  } catch {
    return false;
  }
}

export function clearCustomArchive(): void {
  try {
    window.localStorage.removeItem(CUSTOM_ARCHIVE_KEY);
  } catch {
    // 무시
  }
}

/** 객체 트리에서 금지된 외부 통계 키를 재귀적으로 감지하지 않고 명시적 화이트리스트로만 복사합니다. */
function stripForbiddenKeys(obj: Record<string, unknown>): void {
  for (const key of FORBIDDEN_STAT_KEYS) {
    if (key in obj) {
      // 정책 준수: 화이트리스트 파싱 과정에서 통계 필드는 폐기됩니다.
      void key;
    }
  }
}

/**
 * 아카이브 JSON 데이터를 검증·정화합니다.
 * 외부 플랫폼 통계(viewCount, likeCount 등)와 안전하지 않은 이미지 URI를 철저히 배제합니다.
 */
export function validateAndSanitizeArchive(raw: unknown): {
  data: ArchiveData | null;
  error: string | null;
} {
  if (!raw || typeof raw !== 'object') {
    return { data: null, error: '올바른 JSON 객체 형식이 아닙니다.' };
  }

  const root = raw as Record<string, unknown>;
  stripForbiddenKeys(root);
  const rawGames = Array.isArray(root.games) ? root.games : null;
  if (!rawGames || rawGames.length === 0) {
    return { data: null, error: 'games 배열이 비어 있거나 올바르지 않습니다.' };
  }

  const sanitizedGames: ArchiveGameEntry[] = [];

  for (let i = 0; i < rawGames.length; i += 1) {
    const g = rawGames[i] as Record<string, unknown>;
    if (!g || typeof g !== 'object') continue;
    stripForbiddenKeys(g);

    const gameId =
      typeof g.gameId === 'string' && g.gameId.trim() ? g.gameId.trim() : `custom-game-${i + 1}`;
    const title =
      typeof g.title === 'string' && g.title.trim() ? g.title.trim() : `이름 없는 명작 ${i + 1}`;
    const originalTitle =
      typeof g.originalTitle === 'string' && g.originalTitle.trim()
        ? g.originalTitle.trim()
        : undefined;
    const yearNum = Number(g.year);
    const year = Number.isFinite(yearNum) && yearNum >= 1980 && yearNum <= 2030 ? Math.floor(yearNum) : 1998;
    const platform =
      typeof g.platform === 'string' && g.platform.trim() ? g.platform.trim() : 'PC (Windows)';
    const genre = typeof g.genre === 'string' && g.genre.trim() ? g.genre.trim() : 'RPG';

    const rawScenes = Array.isArray(g.scenes) ? g.scenes : [];
    const sanitizedScenes: SceneChapter[] = [];

    for (let sIdx = 0; sIdx < rawScenes.length; sIdx += 1) {
      const s = rawScenes[sIdx] as Record<string, unknown>;
      if (!s || typeof s !== 'object') continue;
      stripForbiddenKeys(s);

      const sceneTypeRaw = typeof s.sceneType === 'string' ? s.sceneType : '명장면';
      const sceneType: SceneType = VALID_SCENE_TYPES.includes(sceneTypeRaw as SceneType)
        ? (sceneTypeRaw as SceneType)
        : '명장면';
      const sceneId =
        typeof s.sceneId === 'string' && s.sceneId.trim()
          ? s.sceneId.trim()
          : `scene-${sIdx + 1}`;
      const sceneTitle =
        typeof s.sceneTitle === 'string' && s.sceneTitle.trim()
          ? s.sceneTitle.trim()
          : `주요 장면 #${sIdx + 1}`;
      const nostalgiaNote =
        typeof s.nostalgiaNote === 'string' && s.nostalgiaNote.trim()
          ? s.nostalgiaNote.trim()
          : '1996~2003년 원작의 질감을 그대로 담은 추억의 장면입니다.';

      const rawFrames = Array.isArray(s.frames) ? s.frames : [];
      const sanitizedFrames: ScreenshotFrame[] = [];

      for (let fIdx = 0; fIdx < rawFrames.length; fIdx += 1) {
        const f = rawFrames[fIdx] as Record<string, unknown>;
        if (!f || typeof f !== 'object') continue;
        stripForbiddenKeys(f);

        const src = typeof f.src === 'string' ? f.src.trim() : '';
        if (!isSafeImageSrc(src)) continue;

        const id =
          typeof f.id === 'string' && f.id.trim()
            ? f.id.trim()
            : `${sceneId}-${String(fIdx + 1).padStart(2, '0')}`;
        const w = Math.max(160, Math.floor(Number(f.width) || 640));
        const h = Math.max(120, Math.floor(Number(f.height) || 480));
        const caption =
          typeof f.caption === 'string' && f.caption.trim()
            ? f.caption.trim()
            : `${title} — ${sceneTitle}`;
        const momentTag =
          typeof f.momentTag === 'string' && f.momentTag.trim() ? f.momentTag.trim() : undefined;

        sanitizedFrames.push({
          id,
          src,
          width: w,
          height: h,
          caption,
          ...(momentTag ? { momentTag } : {}),
        });
      }

      if (sanitizedFrames.length > 0) {
        sanitizedScenes.push({
          sceneId,
          sceneType,
          sceneTitle,
          nostalgiaNote,
          frames: sanitizedFrames,
        });
      }
    }

    if (sanitizedScenes.length === 0) {
      return {
        data: null,
        error: `'${title}' 항목에 유효한 스크린샷 장면이 최소 1개 이상 필요합니다.`,
      };
    }

    const rawCover = typeof g.coverImage === 'string' ? g.coverImage.trim() : '';
    const coverImage = isSafeImageSrc(rawCover) ? rawCover : sanitizedScenes[0].frames[0].src;

    const rawDossier = (g.dossier && typeof g.dossier === 'object' ? g.dossier : {}) as Record<
      string,
      unknown
    >;

    const dossier = {
      releaseDate:
        typeof rawDossier.releaseDate === 'string' && rawDossier.releaseDate.trim()
          ? rawDossier.releaseDate.trim()
          : `${year}년`,
      developer:
        typeof rawDossier.developer === 'string' && rawDossier.developer.trim()
          ? rawDossier.developer.trim()
          : '원작 개발사',
      publisher:
        typeof rawDossier.publisher === 'string' && rawDossier.publisher.trim()
          ? rawDossier.publisher.trim()
          : '국내 정식 유통',
      nativeResolution:
        typeof rawDossier.nativeResolution === 'string' && rawDossier.nativeResolution.trim()
          ? rawDossier.nativeResolution.trim()
          : '640×480 (4:3)',
      mediaSpec:
        typeof rawDossier.mediaSpec === 'string' && rawDossier.mediaSpec.trim()
          ? rawDossier.mediaSpec.trim()
          : 'PC 패키지 / 온라인 클라이언트',
      iconicQuote:
        typeof rawDossier.iconicQuote === 'string' && rawDossier.iconicQuote.trim()
          ? rawDossier.iconicQuote.trim()
          : '그 시절 CRT 모니터 앞에서 밤을 새우던 기억.',
      keywords: Array.isArray(rawDossier.keywords)
        ? rawDossier.keywords
            .filter((k): k is string => typeof k === 'string' && k.trim().length > 0)
            .map((k) => k.trim())
            .slice(0, 16)
        : [genre, String(year)],
      magazineColumn:
        typeof rawDossier.magazineColumn === 'string' && rawDossier.magazineColumn.trim()
          ? rawDossier.magazineColumn.trim()
          : '1996~2003년 한국 PC 게임 황금기를 대표하는 고전 명작입니다.',
      magazineTips: Array.isArray(rawDossier.magazineTips)
        ? rawDossier.magazineTips
            .filter((t): t is string => typeof t === 'string' && t.trim().length > 0)
            .map((t) => t.trim())
            .slice(0, 8)
        : [],
    };

    const curationTags = Array.isArray(g.curationTags)
      ? g.curationTags
          .filter((t): t is string => typeof t === 'string' && t.trim().length > 0)
          .map((t) => t.trim())
          .slice(0, 8)
      : undefined;

    sanitizedGames.push({
      gameId,
      title,
      ...(originalTitle ? { originalTitle } : {}),
      year,
      platform,
      genre,
      ...(curationTags && curationTags.length > 0 ? { curationTags } : {}),
      coverImage,
      dossier,
      scenes: sanitizedScenes,
    });
  }

  if (sanitizedGames.length === 0) {
    return { data: null, error: '유효한 게임 아카이브 데이터가 없습니다.' };
  }

  return {
    data: {
      archiveTitle:
        typeof root.archiveTitle === 'string' && root.archiveTitle.trim()
          ? root.archiveTitle.trim()
          : '1996~2003 명작 게임 원작 스크린샷 화보 아카이브',
      archiveSubtitle:
        typeof root.archiveSubtitle === 'string' && root.archiveSubtitle.trim()
          ? root.archiveSubtitle.trim()
          : '영상 버퍼링 없이 1996~2003년 오리지널 PC 명작의 핵심 장면과 잡지 공략 팁을 고화질 스크린샷으로 정주행하는 추억 화보집',
      version: typeof root.version === 'string' ? root.version : '5.0.0',
      games: sanitizedGames,
    },
    error: null,
  };
}
