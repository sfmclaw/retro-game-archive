// 1996~2003 명작 PC 게임 원작 스크린샷 아카이브 핵심 타입 정의
// 외부 영상 플랫폼 통계(조회수·좋아요·댓글 수 등)는 정책상 타입 및 저장소에 포함하지 않습니다.

export type SceneType = '오프닝' | '명장면' | '보스전' | '엔딩';

export type ViewMode = 'theater' | 'magazine' | 'gallery' | 'handbook';

export type SlideshowIntervalSec = 3 | 5 | 8 | 12;

export interface ScreenshotFrame {
  /** 게임 내 고유 프레임 ID (예: "01", "02") */
  id: string;
  /** 로컬 WebP 상대 경로(./screenshots/...) 또는 사용자 추가 이미지 URL/DataURL */
  src: string;
  /** 원본 가로 해상도(px) */
  width: number;
  /** 원본 세로 해상도(px) */
  height: number;
  /** 실제 화면 속 장면을 설명하는 한국어 캡션 */
  caption: string;
  /** 짧은 하이라이트 배지 문구 (예: "타이틀 화면", "도살자 조우") */
  momentTag?: string;
}

export interface SceneChapter {
  /** 장면 고유 ID (예: "opening", "highlight", "boss", "ending") */
  sceneId: string;
  sceneType: SceneType;
  sceneTitle: string;
  /** 당시 게이머 감성의 한국어 2~3문장 추억 해설 */
  nostalgiaNote: string;
  /** 이 장면을 구성하는 원작 스크린샷 프레임 목록 */
  frames: ScreenshotFrame[];
}

export interface GameDossier {
  /** 대표 출시일 표기 (예: "1996년 12월") */
  releaseDate: string;
  /** 원작 개발사 */
  developer: string;
  /** 당시 국내 유통/퍼블리셔 */
  publisher: string;
  /** 원작 기본 해상도 (예: "640×480 (4:3)") */
  nativeResolution: string;
  /** 당시 패키지/매체 사양 (예: "CD 4장 · Windows 95/98") */
  mediaSpec: string;
  /** 게임을 상징하는 명대사 또는 추억 한 줄 */
  iconicQuote: string;
  /** 검색·탐색용 추억 키워드 */
  keywords: string[];
  /** PC 게임 잡지 스타일의 짧은 회고 칼럼 */
  magazineColumn: string;
  /** 당시 PC 게임 잡지(PC파워진·게임챔프 등) 공략 부록 스타일의 핵심 게임팁·비기 목록 */
  magazineTips: string[];
}

export interface ArchiveGameEntry {
  gameId: string;
  title: string;
  originalTitle?: string;
  year: number;
  platform: string;
  genre: string;
  /** 한국 게이머 테마 큐레이션 태그 (예: "korean-dev", "pcbang-legend", "magazine-korean") */
  curationTags?: string[];
  /** 대표 썸네일 이미지 경로 */
  coverImage: string;
  dossier: GameDossier;
  scenes: SceneChapter[];
}

export interface ArchiveData {
  archiveTitle: string;
  archiveSubtitle: string;
  version: string;
  games: ArchiveGameEntry[];
}

/**
 * 전체 필터링된 게임→장면→프레임을 1차원 시퀀스로 펼친 정주행 아이템.
 */
export interface FlatFrameItem {
  /** 고유 프레임 키: `${gameId}::${sceneId}::${frame.id}` */
  frameKey: string;
  /** 고유 장면 키: `${gameId}::${sceneId}` */
  sceneKey: string;
  /** 현재 필터된 전체 프레임 배열 내 순번 (0-based) */
  flatIndex: number;
  gameIndex: number;
  sceneIndex: number;
  frameIndexInScene: number;
  /** 현재 게임 내 프레임 순번 (0-based) */
  frameIndexInGame: number;
  /** 현재 게임의 전체 프레임 수 */
  totalFramesInGame: number;
  game: ArchiveGameEntry;
  scene: SceneChapter;
  frame: ScreenshotFrame;
}

export interface ArchiveUserState {
  viewedFrameKeys: string[];
  favoriteFrameKeys: string[];
  lastFrameKey: string | null;
  crtScanlines: boolean;
  pixelCrisp: boolean;
  slideshowSeconds: SlideshowIntervalSec;
  updatedAt: string | null;
}

export interface ArchiveToast {
  id: number;
  level: 'info' | 'warn' | 'error' | 'success';
  message: string;
}
