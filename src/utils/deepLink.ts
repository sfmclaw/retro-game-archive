import type { ViewMode } from '../types/archive';

export interface ArchiveDeepLinkState {
  gameId?: string;
  frameId?: string;
  mode?: ViewMode;
}

const VALID_MODES: ViewMode[] = ['theater', 'magazine', 'gallery', 'handbook'];

/**
 * URL 해시(#game=genesis-2&frame=03&mode=theater)에서 감상 위치 상태를 파싱합니다.
 * GitHub Pages 하위 경로(/retro-game-archive/)에서도 404 없이 100% 동작합니다.
 */
export function parseArchiveHash(hash: string): ArchiveDeepLinkState {
  const raw = hash.startsWith('#') ? hash.slice(1) : hash;
  if (!raw) return {};
  const params = new URLSearchParams(raw);
  const gameId = params.get('game')?.trim() || undefined;
  const frameId = params.get('frame')?.trim() || undefined;
  const modeRaw = params.get('mode')?.trim() as ViewMode | undefined;
  const mode = modeRaw && VALID_MODES.includes(modeRaw) ? modeRaw : undefined;
  return { gameId, frameId, mode };
}

/** 현재 작품·프레임·감상 모드를 URL 해시 문자열로 직렬화합니다. */
export function buildArchiveHash({ gameId, frameId, mode }: ArchiveDeepLinkState): string {
  const params = new URLSearchParams();
  if (gameId) params.set('game', gameId);
  if (frameId && mode !== 'magazine' && mode !== 'handbook') params.set('frame', frameId);
  if (mode && mode !== 'theater') params.set('mode', mode);
  const serialized = params.toString();
  return serialized ? `#${serialized}` : '';
}

/** 공유 가능한 전체 URL을 생성합니다. */
export function buildShareUrl(state: ArchiveDeepLinkState): string {
  const base = `${window.location.origin}${window.location.pathname}${window.location.search}`;
  return `${base}${buildArchiveHash(state)}`;
}

/**
 * 모바일(아이폰 크롬/사파리)에서는 네이티브 공유 시트를 우선 호출하고,
 * 데스크톱 또는 미지원 환경에서는 클립보드에 딥링크 주소를 복사합니다.
 */
export async function shareOrCopyLink(payload: {
  title: string;
  text: string;
  url: string;
}): Promise<'shared' | 'copied' | 'cancelled' | 'failed'> {
  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    try {
      await navigator.share(payload);
      return 'shared';
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        return 'cancelled';
      }
      // 공유 실패 시 클립보드 복사로 폴백
    }
  }

  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(payload.url);
      return 'copied';
    }
  } catch {
    // 구형 브라우저 textarea 폴백
  }

  try {
    const ta = document.createElement('textarea');
    ta.value = payload.url;
    ta.setAttribute('readonly', 'true');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    return ok ? 'copied' : 'failed';
  } catch {
    return 'failed';
  }
}
