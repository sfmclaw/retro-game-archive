// 1996~2003 명작 게임 가상 짜깁기 아카이브 핵심 타입 정의
// YouTube API 통계(조회수·좋아요·댓글 수 등)는 정책상 타입 및 저장소에 포함하지 않습니다.

export type SceneType = '오프닝' | '명장면' | '보스전' | '엔딩';

export interface ClipItem {
  startSeconds: number;
  endSeconds: number;
  sceneType: SceneType;
  clipTitle: string;
  nostalgiaNote: string;
  /** 사용자가 편집기에서 개별 클립만 다른 유튜브 영상으로 지정할 때 사용하는 선택적 오버라이드 */
  videoId?: string;
}

export interface GameEntry {
  gameId: string;
  title: string;
  year: number;
  platform: string;
  genre: string;
  videoId: string;
  fallbackVideoIds: string[];
  clips: ClipItem[];
}

export interface PlaylistData {
  archiveTitle: string;
  archiveSubtitle: string;
  version: string;
  games: GameEntry[];
}

export interface FlatClipItem {
  /** 고유 키: `${gameId}::${clipIndex}` */
  clipKey: string;
  flatIndex: number;
  gameIndex: number;
  clipIndex: number;
  game: GameEntry;
  clip: ClipItem;
  /** 실제 재생할 주 영상 ID (클립 오버라이드 우선, 없으면 게임 주 영상) */
  resolvedVideoId: string;
}

export type PlayerLifecycle =
  | 'loading-api'
  | 'ready'
  | 'playing'
  | 'paused'
  | 'buffering'
  | 'transitioning'
  | 'ended'
  | 'error';

export interface StitchToast {
  id: number;
  level: 'info' | 'warn' | 'error' | 'success';
  message: string;
}

export interface WatchProgressState {
  watchedClipKeys: string[];
  lastClipKey: string | null;
  updatedAt: string | null;
}
