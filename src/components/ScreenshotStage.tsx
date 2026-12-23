import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Cpu,
  Disc,
  Grid2x2,
  Maximize2,
  Monitor,
  Pause,
  Play,
  Quote,
  Repeat,
  Share2,
  SkipBack,
  SkipForward,
  Sparkles,
  Star,
  X,
} from 'lucide-react';
import type {
  ArchiveToast,
  FlatFrameItem,
  SceneType,
  SlideshowIntervalSec,
} from '../types/archive';
import { MagazineTipsBox } from './MagazineTipsBox';

interface ScreenshotStageProps {
  activeItem: FlatFrameItem | null;
  currentGameFrames: FlatFrameItem[];
  totalGamesCount: number;
  totalFilteredFrames: number;
  isSlideshowPlaying: boolean;
  slideshowProgress: number;
  slideshowSeconds: SlideshowIntervalSec;
  loopCurrentGame: boolean;
  crtScanlines: boolean;
  pixelCrisp: boolean;
  viewedFrameKeys: Set<string>;
  favoriteFrameKeys: Set<string>;
  resumeItem: FlatFrameItem | null;
  toasts: ArchiveToast[];
  onStartBinge: () => void;
  onResumeLastFrame: () => void;
  onToggleSlideshow: () => void;
  onChangeSlideshowSeconds: (sec: SlideshowIntervalSec) => void;
  onPrevFrame: () => void;
  onNextFrame: () => void;
  onPrevGame: () => void;
  onNextGame: () => void;
  onSelectFrame: (flatIndex: number) => void;
  onToggleLoopGame: () => void;
  onToggleCrt: () => void;
  onTogglePixelCrisp: () => void;
  onToggleFavorite: (frameKey: string) => void;
  onShareCurrent: () => void;
  onSwitchToMagazine: () => void;
  onOpenHandbook?: () => void;
  onOpenLightbox: () => void;
  onDismissToast: (id: number) => void;
}

const SCENE_BADGE_STYLES: Record<SceneType, string> = {
  오프닝: 'bg-[#6d8fa8]/20 text-[#b4d4eb] border-[#6d8fa8]/45',
  명장면: 'bg-[#d49b35]/20 text-[#f3ca78] border-[#d49b35]/45',
  보스전: 'bg-[#c94a2f]/25 text-[#f7ad9c] border-[#c94a2f]/50',
  엔딩: 'bg-[#6f9469]/25 text-[#b4dfb0] border-[#6f9469]/50',
};

const INTERVAL_OPTIONS: SlideshowIntervalSec[] = [3, 5, 8, 12];

/**
 * 1996~2003 명작 원작 스크린샷 정주행 극장.
 * - 원본 4:3(640×480 / 800×600 등) 화면비를 1px도 자르지 않는 object-contain 뮤지엄 매트 캔버스
 * - 원탭 4막(오프닝·명장면·보스전·엔딩) 내러티브 스텝 바로 기승전결 이동 지원
 * - 모바일(아이폰 크롬)에서 스크린샷 바로 아래 캡션과 추억 해설이 한 호흡에 읽히도록 배치
 */
export function ScreenshotStage({
  activeItem,
  currentGameFrames,
  totalGamesCount,
  totalFilteredFrames,
  isSlideshowPlaying,
  slideshowProgress,
  slideshowSeconds,
  loopCurrentGame,
  crtScanlines,
  pixelCrisp,
  viewedFrameKeys,
  favoriteFrameKeys,
  resumeItem,
  toasts,
  onStartBinge,
  onResumeLastFrame,
  onToggleSlideshow,
  onChangeSlideshowSeconds,
  onPrevFrame,
  onNextFrame,
  onPrevGame,
  onNextGame,
  onSelectFrame,
  onToggleLoopGame,
  onToggleCrt,
  onTogglePixelCrisp,
  onToggleFavorite,
  onShareCurrent,
  onSwitchToMagazine,
  onOpenHandbook,
  onOpenLightbox,
  onDismissToast,
}: ScreenshotStageProps) {
  const [dossierOpen, setDossierOpen] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 768 : true,
  );
  const [failedFrameKey, setFailedFrameKey] = useState<string | null>(null);
  const [chapterBannerGameId, setChapterBannerGameId] = useState<string | null>(null);

  const prevGameIdRef = useRef<string | null>(null);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const activeThumbRef = useRef<HTMLButtonElement | null>(null);

  // 작품이 바뀔 때 상단(이미지 바깥)에 3.5초간 챕터 프롤로그 배너 표시
  useEffect(() => {
    const gid = activeItem?.game.gameId ?? null;
    if (!gid) return undefined;
    if (prevGameIdRef.current && prevGameIdRef.current !== gid) {
      setChapterBannerGameId(gid);
      const timer = window.setTimeout(() => {
        setChapterBannerGameId((curr) => (curr === gid ? null : curr));
      }, 3500);
      prevGameIdRef.current = gid;
      return () => window.clearTimeout(timer);
    }
    prevGameIdRef.current = gid;
    return undefined;
  }, [activeItem?.game.gameId]);

  // 현재 프레임 전환 시 필름스트립 내 활성 썸네일을 자연스럽게 중앙 스크롤
  useEffect(() => {
    if (activeThumbRef.current && typeof activeThumbRef.current.scrollIntoView === 'function') {
      activeThumbRef.current.scrollIntoView({
        behavior: 'smooth',
        inline: 'center',
        block: 'nearest',
      });
    }
  }, [activeItem?.frameKey]);

  // 현재 작품의 4막 그룹 계산 (원탭 막 전환 및 막별 진행 도트 표시용)
  const actGroups = useMemo(() => {
    const groups: Array<{
      sceneId: string;
      sceneType: SceneType;
      sceneTitle: string;
      frames: FlatFrameItem[];
    }> = [];
    for (const fr of currentGameFrames) {
      const last = groups[groups.length - 1];
      if (last && last.sceneId === fr.scene.sceneId) {
        last.frames.push(fr);
      } else {
        groups.push({
          sceneId: fr.scene.sceneId,
          sceneType: fr.scene.sceneType,
          sceneTitle: fr.scene.sceneTitle,
          frames: [fr],
        });
      }
    }
    return groups;
  }, [currentGameFrames]);

  const handleTouchStart = (e: React.TouchEvent) => {
    if (e.touches.length !== 1) return;
    touchStartRef.current = {
      x: e.touches[0].clientX,
      y: e.touches[0].clientY,
    };
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (!touchStartRef.current || e.changedTouches.length !== 1) return;
    const dx = e.changedTouches[0].clientX - touchStartRef.current.x;
    const dy = e.changedTouches[0].clientY - touchStartRef.current.y;
    touchStartRef.current = null;
    if (Math.abs(dx) >= 42 && Math.abs(dx) > Math.abs(dy) * 1.25) {
      if (dx < 0) onNextFrame();
      else onPrevFrame();
    }
  };

  if (!activeItem) {
    return (
      <section className="archive-sheet rounded-lg p-8 text-center">
        <p className="text-sm text-[#c5bba9]">표시할 원작 스크린샷이 없습니다.</p>
      </section>
    );
  }

  const isFavorite = favoriteFrameKeys.has(activeItem.frameKey);
  const isViewed = viewedFrameKeys.has(activeItem.frameKey);
  const hasImgError = failedFrameKey === activeItem.frameKey;
  const showChapterBanner = chapterBannerGameId === activeItem.game.gameId;

  return (
    <section aria-label="원작 스크린샷 화보 정주행 극장" className="flex flex-col gap-3.5">
      {/* 알림 토스트 (스크린샷 바깥 상단) */}
      {toasts.length > 0 && (
        <div className="flex flex-col gap-1.5" aria-live="polite">
          {toasts.map((toast) => (
            <div
              key={toast.id}
              className={`flex items-center justify-between gap-3 rounded-md border px-3.5 py-2 text-xs ${
                toast.level === 'success'
                  ? 'border-[#6f9469]/50 bg-[#182317] text-[#b8dfb2]'
                  : toast.level === 'warn'
                    ? 'border-[#d49b35]/50 bg-[#261f14] text-[#f3ca78]'
                    : toast.level === 'error'
                      ? 'border-[#c94a2f]/60 bg-[#2a1714] text-[#f7b1a1]'
                      : 'border-[#4a4238] bg-[#211e19] text-[#f2ece1]'
              }`}
            >
              <span>{toast.message}</span>
              <button
                type="button"
                onClick={() => onDismissToast(toast.id)}
                aria-label="알림 닫기"
                className="rounded p-0.5 opacity-75 hover:opacity-100"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          ))}
        </div>
      )}

      {/* 작품 전환 프롤로그 스트립 (새 게임 진입 시 극적 전환감 부여 · 비차단) */}
      {showChapterBanner && (
        <div
          id="chapter-transition-banner"
          className="animate-frame-reveal flex items-center justify-between gap-3 rounded-md border border-[#d49b35]/45 bg-[#1e1913] px-3.5 py-2.5 text-xs"
        >
          <div className="min-w-0">
            <div className="font-mono-code text-[10px] font-semibold tracking-wider text-[#d49b35]">
              CHAPTER {String(activeItem.gameIndex + 1).padStart(2, '0')} /{' '}
              {String(totalGamesCount).padStart(2, '0')} · {activeItem.game.year} ·{' '}
              {activeItem.game.genre}
            </div>
            <p className="font-editorial mt-0.5 truncate text-sm font-bold text-[#f2ece1]">
              {activeItem.game.title}{' '}
              <span className="font-normal text-[#c5bba9]">
                — {activeItem.game.dossier.iconicQuote}
              </span>
            </p>
          </div>
          <button
            type="button"
            onClick={() => setChapterBannerGameId(null)}
            aria-label="작품 전환 배너 닫기"
            className="shrink-0 rounded p-1 text-[#9b9182] hover:text-[#f2ece1]"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* 메인 극장 카드 */}
      <div className="archive-sheet overflow-hidden rounded-lg">
        {/* 상단 극장 헤더 스트립 (이미지 외부) */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#2e2a24] bg-[#141210] px-3.5 py-2.5 sm:px-4">
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <span className="font-mono-code rounded bg-[#c94a2f]/25 px-2 py-0.5 text-[11px] font-semibold text-[#f0836c]">
              {activeItem.game.year}
            </span>
            <h2 className="font-editorial truncate text-base font-bold text-[#f2ece1] sm:text-lg">
              {activeItem.game.title}
            </h2>
            <span
              className={`rounded border px-2 py-0.5 text-[11px] font-semibold ${
                SCENE_BADGE_STYLES[activeItem.scene.sceneType]
              }`}
            >
              {activeItem.scene.sceneType}
            </span>
            {activeItem.frame.momentTag && (
              <span className="hidden rounded bg-[#231f1a] px-2 py-0.5 text-[11px] text-[#d8d0c3] sm:inline">
                {activeItem.frame.momentTag}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2 text-[11px] text-[#9b9182]">
            <span className="font-mono-code text-[#e5b352]">
              작품 {activeItem.frameIndexInGame + 1}/{activeItem.totalFramesInGame}장
            </span>
            <span className="hidden sm:inline">·</span>
            <span className="font-mono-code hidden sm:inline">
              전체 {activeItem.flatIndex + 1}/{totalFilteredFrames}
            </span>
            <span className="hidden md:inline">·</span>
            <span className="font-mono-code hidden md:inline">
              {activeItem.frame.width}×{activeItem.frame.height}
            </span>
          </div>
        </div>

        {/* 4막 내러티브 스텝 바 (모바일·데스크톱 어디서나 오프닝→명장면→보스전→엔딩 원탭 점프) */}
        {actGroups.length > 1 && (
          <div
            id="stage-act-stepper"
            role="navigation"
            aria-label={`${activeItem.game.title} 4막 장면 이동`}
            className="grid grid-cols-4 gap-1 border-b border-[#292520] bg-[#12100e] px-2.5 py-2 sm:px-4"
          >
            {actGroups.map((act, actIdx) => {
              const isActActive = act.sceneId === activeItem.scene.sceneId;
              return (
                <button
                  key={act.sceneId}
                  id={`stage-act-btn-${act.sceneId}`}
                  type="button"
                  onClick={() => onSelectFrame(act.frames[0].flatIndex)}
                  aria-current={isActActive ? 'step' : undefined}
                  title={`${actIdx + 1}막 ${act.sceneType}: ${act.sceneTitle} (단축키 ${actIdx + 1})`}
                  className={`flex flex-col items-center justify-center gap-1 rounded px-1.5 py-1.5 text-center transition-colors sm:flex-row sm:justify-between sm:px-2.5 ${
                    isActActive
                      ? 'border border-[#c94a2f]/70 bg-[#261c17] text-[#f2ece1]'
                      : 'border border-[#27231e] bg-[#181613] text-[#9b9182] hover:border-[#3f382f] hover:text-[#dfd8cb]'
                  }`}
                >
                  <span className="text-[11px] font-semibold">
                    <span className="font-mono-code mr-1 hidden text-[10px] opacity-75 sm:inline">
                      {actIdx + 1}막
                    </span>
                    {act.sceneType}
                  </span>
                  <span className="flex items-center gap-1" aria-hidden="true">
                    {act.frames.map((fr) => {
                      const isCurrentDot = fr.frameKey === activeItem.frameKey;
                      const isDotViewed = viewedFrameKeys.has(fr.frameKey);
                      return (
                        <span
                          key={fr.frameKey}
                          className={`h-1.5 rounded-full transition-all ${
                            isCurrentDot
                              ? 'w-3 bg-[#ec775e]'
                              : isDotViewed
                                ? 'w-1.5 bg-[#8eb987]'
                                : 'w-1.5 bg-[#463f35]'
                          }`}
                        />
                      );
                    })}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {/* 뮤지엄 매트 스크린샷 스테이지 (오버레이 제로, 원본 4:3 비율 100% 보존) */}
        <div
          id="screenshot-stage-canvas"
          className="museum-canvas relative flex aspect-[4/3] w-full max-h-[68vh] items-center justify-center overflow-hidden p-1.5 sm:p-3"
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
        >
          {hasImgError ? (
            <div className="flex max-w-sm flex-col items-center gap-2.5 rounded-md border border-[#463f35] bg-[#171411] p-5 text-center text-xs">
              <AlertTriangle className="h-6 w-6 text-[#d49b35]" aria-hidden="true" />
              <p className="font-semibold text-[#f2ece1]">
                이 스크린샷 이미지를 불러오지 못했습니다.
              </p>
              <p className="text-[#9b9182]">
                사용자 추가 이미지 주소가 만료되었거나 네트워크 연결이 일시적으로 지연되었습니다.
              </p>
              <button
                type="button"
                onClick={onNextFrame}
                className="rounded bg-[#c94a2f] px-3 py-1.5 font-semibold text-white hover:bg-[#df5b3f]"
              >
                다음 장면으로 이동
              </button>
            </div>
          ) : (
            <div
              className={`relative flex h-full w-full items-center justify-center ${
                crtScanlines ? 'crt-scanlines' : ''
              }`}
            >
              <img
                id="stage-active-image"
                key={activeItem.frameKey}
                src={activeItem.frame.src}
                alt={`${activeItem.game.title} ${activeItem.scene.sceneType} — ${activeItem.frame.caption}`}
                onClick={onOpenLightbox}
                onError={() => setFailedFrameKey(activeItem.frameKey)}
                className={`animate-frame-reveal max-h-full max-w-full cursor-zoom-in select-none rounded-[2px] border border-[#25211c] object-contain shadow-[0_12px_36px_rgba(0,0,0,0.65)] ${
                  pixelCrisp ? 'pixel-crisp' : ''
                }`}
              />
            </div>
          )}
        </div>

        {/* 슬라이드쇼 진행 바 (이미지 바로 아래 3px 얇은 레일) */}
        <div className="h-[3px] w-full bg-[#1f1c18]" aria-hidden="true">
          <div
            className="h-full bg-[#c94a2f] transition-[width] duration-100 ease-linear"
            style={{ width: `${isSlideshowPlaying ? slideshowProgress : 0}%` }}
          />
        </div>

        {/* 현장 캡션 + 현재 막 추억 해설 통합 섹션 (모바일에서도 사진 바로 아래에서 즉시 읽힘!) */}
        <div className="border-b border-[#2e2a24] bg-[#161411] px-3.5 py-3.5 sm:px-4">
          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-start sm:justify-between">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-semibold text-[#e5b352]">
                <span>{activeItem.scene.sceneTitle}</span>
                {activeItem.frame.momentTag && (
                  <span className="rounded bg-[#24201b] px-1.5 py-0.5 text-[10px] font-medium text-[#d8d0c3] sm:hidden">
                    {activeItem.frame.momentTag}
                  </span>
                )}
                {isViewed && (
                  <span className="inline-flex items-center gap-0.5 text-[#8eb987]">
                    <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                    감상
                  </span>
                )}
              </div>
              <p
                id="stage-frame-caption"
                className="mt-1 break-keep text-sm font-semibold leading-relaxed text-[#f2ece1]"
              >
                {activeItem.frame.caption}
              </p>
            </div>

            <div className="flex shrink-0 flex-wrap items-center gap-1.5">
              <button
                id="btn-favorite-current"
                type="button"
                onClick={() => onToggleFavorite(activeItem.frameKey)}
                className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                  isFavorite
                    ? 'border-[#d49b35] bg-[#d49b35]/20 text-[#f3ca78]'
                    : 'border-[#353029] bg-[#211e19] text-[#d8d0c3] hover:border-[#4e463a]'
                }`}
              >
                <Star
                  className="h-3.5 w-3.5"
                  fill={isFavorite ? 'currentColor' : 'none'}
                  aria-hidden="true"
                />
                <span>{isFavorite ? '스크랩됨' : '스크랩'}</span>
              </button>

              <button
                id="btn-share-current"
                type="button"
                onClick={onShareCurrent}
                title="이 명장면 링크 공유 또는 복사"
                className="inline-flex items-center gap-1.5 rounded-md border border-[#353029] bg-[#211e19] px-2.5 py-1.5 text-xs font-medium text-[#d8d0c3] transition-colors hover:border-[#d49b35] hover:text-[#f2ece1]"
              >
                <Share2 className="h-3.5 w-3.5 text-[#d49b35]" aria-hidden="true" />
                <span>공유</span>
              </button>

              <button
                id="btn-open-lightbox"
                type="button"
                onClick={onOpenLightbox}
                className="inline-flex items-center gap-1.5 rounded-md border border-[#353029] bg-[#211e19] px-2.5 py-1.5 text-xs font-medium text-[#f2ece1] transition-colors hover:border-[#c94a2f] hover:bg-[#2a231e]"
              >
                <Maximize2 className="h-3.5 w-3.5 text-[#d49b35]" aria-hidden="true" />
                <span>전체화면 확대</span>
              </button>
            </div>
          </div>

          {/* 추억 해설: 스크린샷과 캡션 바로 아래 연결되어 스크롤 없이도 감성을 전달 */}
          <div className="mt-3 rounded-md border border-[#2a251f] bg-[#12100d] px-3 py-2.5">
            <p className="break-keep text-xs leading-6 text-[#cfc6b7] sm:text-[13px]">
              {activeItem.scene.nostalgiaNote}
            </p>
          </div>
        </div>

        {/* 필름스트립 썸네일 레일 (모바일에서도 스크롤 없이 현재 게임의 4막 장면을 즉시 점프) */}
        <div className="border-b border-[#2e2a24] bg-[#12100e] px-3 py-2.5 sm:px-4">
          <div className="mb-1.5 flex flex-wrap items-center justify-between gap-x-2 gap-y-1 text-[11px] text-[#9b9182]">
            <span className="font-mono-code min-w-0 truncate tracking-wide">
              FILMSTRIP // {activeItem.game.title} ({currentGameFrames.length}장)
            </span>
            <button
              type="button"
              onClick={onSwitchToMagazine}
              className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap font-medium text-[#e5b352] hover:text-[#f7d894]"
            >
              <BookOpen className="h-3 w-3" aria-hidden="true" />
              <span className="sm:hidden">잡지 특집호 →</span>
              <span className="hidden sm:inline">이 작품 잡지 특집호로 통독 →</span>
            </button>
          </div>
          <div className="archive-scroll flex gap-2 overflow-x-auto pb-1">
            {currentGameFrames.map((fr, idx) => {
              const isCurrent = fr.frameKey === activeItem.frameKey;
              const frFav = favoriteFrameKeys.has(fr.frameKey);
              return (
                <button
                  key={fr.frameKey}
                  ref={isCurrent ? activeThumbRef : null}
                  id={`filmstrip-item-${fr.game.gameId}-${fr.frame.id}`}
                  type="button"
                  onClick={() => onSelectFrame(fr.flatIndex)}
                  title={`${fr.scene.sceneType} — ${fr.frame.caption}`}
                  className={`group relative flex w-24 shrink-0 flex-col overflow-hidden rounded border text-left transition-all sm:w-28 ${
                    isCurrent
                      ? 'border-[#c94a2f] bg-[#261c17] ring-1 ring-[#c94a2f]/60'
                      : 'border-[#2e2a24] bg-[#1a1815] opacity-80 hover:border-[#4b4338] hover:opacity-100'
                  }`}
                >
                  <div className="relative aspect-[4/3] w-full bg-[#090807]">
                    <img
                      src={fr.frame.src}
                      alt=""
                      loading="lazy"
                      className="h-full w-full object-contain"
                    />
                    {frFav && (
                      <span
                        aria-hidden="true"
                        className="absolute right-1 top-1 rounded-full bg-[#141210]/85 p-0.5 text-[#f3ca78]"
                      >
                        <Star className="h-2.5 w-2.5" fill="currentColor" />
                      </span>
                    )}
                  </div>
                  <div className="flex items-center justify-between gap-1 px-1.5 py-1 text-[10px]">
                    <span
                      className={`font-mono-code font-semibold ${
                        isCurrent ? 'text-[#f0836c]' : 'text-[#a89e8e]'
                      }`}
                    >
                      #{String(idx + 1).padStart(2, '0')}
                    </span>
                    <span className="truncate text-[#c5bba9]">{fr.scene.sceneType}</span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* 게임 잡지 편집부 공략 팁 · 비기 노트 (원탭 치트 복사 및 별책부록 전체 연결) */}
        {activeItem.game.dossier.magazineTips.length > 0 && (
          <div className="border-b border-[#2e2a24] bg-[#151310] px-3 py-2.5 sm:px-4 sm:py-3">
            <MagazineTipsBox
              id="stage-magazine-tips"
              gameTitle={activeItem.game.title}
              tips={activeItem.game.dossier.magazineTips}
              compact
              onOpenHandbook={onOpenHandbook}
            />
          </div>
        )}

        {/* 정주행 컨트롤 & 화면 효과 바 (모바일에서는 하단 독 바와 중복되는 버튼을 숨겨 간결화) */}
        <div className="flex flex-col gap-2.5 bg-[#181613] px-3.5 py-3 sm:px-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            {/* 데스크톱 전체 재생 컨트롤 + 모바일 이전/다음 작품 스킵 */}
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                id="btn-prev-game"
                type="button"
                onClick={onPrevGame}
                title="이전 게임으로 이동 (↑)"
                className="inline-flex items-center gap-1 rounded-md border border-[#353029] bg-[#211e19] px-2.5 py-1.5 text-xs text-[#c5bba9] hover:bg-[#2a2620] hover:text-[#f2ece1]"
              >
                <SkipBack className="h-3.5 w-3.5" aria-hidden="true" />
                <span>이전 작품</span>
              </button>

              <button
                id="btn-prev-frame"
                type="button"
                onClick={onPrevFrame}
                title="이전 스크린샷 (←)"
                className="hidden items-center gap-1 rounded-md border border-[#3a332a] bg-[#24201b] px-3 py-1.5 text-xs font-medium text-[#f2ece1] hover:border-[#554b3e] hover:bg-[#2d2821] md:inline-flex"
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                <span>이전</span>
              </button>

              <button
                id="btn-toggle-slideshow"
                type="button"
                onClick={onToggleSlideshow}
                title="자동 슬라이드쇼 시작/일시정지 (Space)"
                className="hidden items-center gap-1.5 rounded-md bg-[#c94a2f] px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#df5b3f] md:inline-flex"
              >
                {isSlideshowPlaying ? (
                  <>
                    <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>자동 정주행 일시정지</span>
                  </>
                ) : (
                  <>
                    <Play className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>자동 화보 정주행</span>
                  </>
                )}
              </button>

              <button
                id="btn-next-frame"
                type="button"
                onClick={onNextFrame}
                title="다음 스크린샷 (→)"
                className="hidden items-center gap-1 rounded-md border border-[#3a332a] bg-[#24201b] px-3 py-1.5 text-xs font-medium text-[#f2ece1] hover:border-[#554b3e] hover:bg-[#2d2821] md:inline-flex"
              >
                <span>다음</span>
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </button>

              <button
                id="btn-next-game"
                type="button"
                onClick={onNextGame}
                title="다음 게임으로 이동 (↓)"
                className="inline-flex items-center gap-1 rounded-md border border-[#353029] bg-[#211e19] px-2.5 py-1.5 text-xs text-[#c5bba9] hover:bg-[#2a2620] hover:text-[#f2ece1]"
              >
                <span>다음 작품</span>
                <SkipForward className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>

            {/* 우측: 슬라이드 속도, 작품 반복, CRT/도트 선명 토글 */}
            <div className="flex flex-wrap items-center gap-1.5">
              <div
                role="group"
                aria-label="슬라이드쇼 전환 간격"
                className="inline-flex items-center rounded-md border border-[#353029] bg-[#141210] p-0.5"
              >
                {INTERVAL_OPTIONS.map((sec) => (
                  <button
                    key={sec}
                    id={`btn-interval-${sec}s`}
                    type="button"
                    onClick={() => onChangeSlideshowSeconds(sec)}
                    className={`font-mono-code rounded px-2 py-1 text-[11px] transition-colors ${
                      slideshowSeconds === sec
                        ? 'bg-[#2c2720] font-semibold text-[#e7be6d]'
                        : 'text-[#9b9182] hover:text-[#d8d0c3]'
                    }`}
                  >
                    {sec}초
                  </button>
                ))}
              </div>

              <button
                id="btn-loop-game"
                type="button"
                onClick={onToggleLoopGame}
                className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1.5 text-xs transition-colors ${
                  loopCurrentGame
                    ? 'border-[#d49b35] bg-[#d49b35]/20 text-[#f3ca78]'
                    : 'border-[#353029] bg-[#211e19] text-[#c5bba9] hover:text-[#f2ece1]'
                }`}
              >
                <Repeat className="h-3.5 w-3.5" aria-hidden="true" />
                <span>작품 반복</span>
              </button>

              <button
                id="btn-toggle-crt"
                type="button"
                onClick={onToggleCrt}
                title="브라운관(CRT) 스캔라인 효과 (C)"
                className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1.5 text-xs transition-colors ${
                  crtScanlines
                    ? 'border-[#6f9469] bg-[#6f9469]/20 text-[#b4dfb0]'
                    : 'border-[#353029] bg-[#211e19] text-[#c5bba9] hover:text-[#f2ece1]'
                }`}
              >
                <Monitor className="h-3.5 w-3.5" aria-hidden="true" />
                <span>CRT</span>
              </button>

              <button
                id="btn-toggle-pixel"
                type="button"
                onClick={onTogglePixelCrisp}
                title="2D 도트 픽셀 선명화 토글 (P)"
                className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1.5 text-xs transition-colors ${
                  pixelCrisp
                    ? 'border-[#6d8fa8] bg-[#6d8fa8]/20 text-[#b6d5ec]'
                    : 'border-[#353029] bg-[#211e19] text-[#c5bba9] hover:text-[#f2ece1]'
                }`}
              >
                <Grid2x2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>도트 선명</span>
              </button>
            </div>
          </div>

          {/* 처음부터 정주행 / 이어보기 보조 바 */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#26221d] pt-2.5 text-xs">
            <button
              id="btn-start-binge"
              type="button"
              onClick={onStartBinge}
              className="inline-flex items-center gap-1.5 font-medium text-[#e7be6d] hover:text-[#f7d894]"
            >
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              <span>1996~2003 명작 {totalGamesCount}편 처음부터 연대기 정주행</span>
            </button>

            {resumeItem && resumeItem.frameKey !== activeItem.frameKey && (
              <button
                id="btn-resume-frame"
                type="button"
                onClick={onResumeLastFrame}
                className="inline-flex items-center gap-1 rounded border border-[#3a332a] bg-[#211e19] px-2.5 py-1 text-[11px] text-[#dfd8cb] hover:border-[#d49b35] hover:text-white"
              >
                <span>이어보기: {resumeItem.game.title} ({resumeItem.scene.sceneType})</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* 작품 도감 & 잡지 회고 칼럼 카드 (데스크톱 기본 펼침 / 모바일 원탭 접이식) */}
      <article className="archive-sheet rounded-lg p-3.5 sm:p-5">
        <button
          id="btn-toggle-dossier"
          type="button"
          onClick={() => setDossierOpen((prev) => !prev)}
          aria-expanded={dossierOpen}
          className="flex w-full items-center justify-between gap-3 text-left"
        >
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-[11px] font-semibold tracking-wider text-[#d49b35]">
              <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
              <span>ARCHIVE DOSSIER · 당시 패키지 제원 및 잡지 회고 칼럼</span>
            </div>
            <h3 className="font-editorial mt-1 truncate text-base font-bold text-[#f2ece1]">
              [{activeItem.game.year}] {activeItem.game.title}{' '}
              <span className="text-xs font-normal text-[#9b9182]">
                ({activeItem.game.dossier.developer})
              </span>
            </h3>
          </div>
          <span className="inline-flex shrink-0 items-center gap-1 rounded border border-[#353029] bg-[#211e19] px-2.5 py-1 text-[11px] text-[#c5bba9]">
            <span>{dossierOpen ? '접기' : '펼치기'}</span>
            {dossierOpen ? (
              <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
            )}
          </span>
        </button>

        {dossierOpen && (
          <div className="mt-3.5 rounded-md border border-[#2e2a24] bg-[#141210] p-3.5 sm:p-4">
            <div className="flex items-start gap-2.5 border-b border-[#26221d] pb-3">
              <Quote className="mt-0.5 h-4 w-4 shrink-0 text-[#c94a2f]" aria-hidden="true" />
              <p className="font-editorial break-keep text-sm font-semibold text-[#f2ece1]">
                {activeItem.game.dossier.iconicQuote}
              </p>
            </div>

            <dl className="mt-3 grid grid-cols-2 gap-2.5 text-xs lg:grid-cols-4">
              <div className="archive-inset rounded px-2.5 py-2">
                <dt className="flex items-center gap-1 text-[10px] text-[#9b9182]">
                  <Calendar className="h-3 w-3 text-[#d49b35]" aria-hidden="true" />
                  출시일
                </dt>
                <dd className="mt-0.5 font-medium text-[#f2ece1]">
                  {activeItem.game.dossier.releaseDate}
                </dd>
              </div>
              <div className="archive-inset rounded px-2.5 py-2">
                <dt className="text-[10px] text-[#9b9182]">개발 · 유통</dt>
                <dd className="mt-0.5 font-medium text-[#f2ece1]">
                  {activeItem.game.dossier.developer}
                </dd>
              </div>
              <div className="archive-inset rounded px-2.5 py-2">
                <dt className="flex items-center gap-1 text-[10px] text-[#9b9182]">
                  <Cpu className="h-3 w-3 text-[#6d8fa8]" aria-hidden="true" />
                  원작 해상도
                </dt>
                <dd className="font-mono-code mt-0.5 font-medium text-[#f2ece1]">
                  {activeItem.game.dossier.nativeResolution}
                </dd>
              </div>
              <div className="archive-inset rounded px-2.5 py-2">
                <dt className="flex items-center gap-1 text-[10px] text-[#9b9182]">
                  <Disc className="h-3 w-3 text-[#6f9469]" aria-hidden="true" />
                  당시 매체 사양
                </dt>
                <dd className="mt-0.5 font-medium text-[#f2ece1]">
                  {activeItem.game.dossier.mediaSpec}
                </dd>
              </div>
            </dl>

            <p className="mt-3 break-keep text-xs leading-6 text-[#c5bba9]">
              {activeItem.game.dossier.magazineColumn}
            </p>

            <div className="mt-3 flex flex-wrap gap-1.5">
              {activeItem.game.dossier.keywords.map((kw) => (
                <span
                  key={kw}
                  className="rounded border border-[#2f2b25] bg-[#1c1a16] px-2 py-0.5 text-[11px] text-[#b4aa99]"
                >
                  #{kw}
                </span>
              ))}
            </div>
          </div>
        )}
      </article>
    </section>
  );
}
