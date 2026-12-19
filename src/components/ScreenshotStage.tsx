import { useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Cpu,
  Disc,
  Grid2x2,
  Maximize2,
  Monitor,
  Pause,
  Play,
  Quote,
  Repeat,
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

interface ScreenshotStageProps {
  activeItem: FlatFrameItem | null;
  currentGameFrames: FlatFrameItem[];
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
  onOpenLightbox: () => void;
  onDismissToast: (id: number) => void;
}

const SCENE_BADGE_STYLES: Record<SceneType, string> = {
  오프닝: 'bg-[#6d8fa8]/20 text-[#a8cbe4] border-[#6d8fa8]/40',
  명장면: 'bg-[#d49b35]/20 text-[#f1c771] border-[#d49b35]/40',
  보스전: 'bg-[#c94a2f]/25 text-[#f7a896] border-[#c94a2f]/45',
  엔딩: 'bg-[#6f9469]/25 text-[#a7cfa0] border-[#6f9469]/45',
};

const INTERVAL_OPTIONS: SlideshowIntervalSec[] = [3, 5, 8, 12];

/**
 * 1996~2003 명작 원작 스크린샷 정주행 극장.
 * - 원본 4:3(640×480 / 800×600 등) 화면비를 절대 자르지 않는 object-contain 뮤지엄 매트 캔버스
 * - 모바일(아이폰 크롬) 좌우 터치 스와이프 및 하단 필름스트립 썸네일 레일 지원
 * - 모든 컨트롤, 캡션, 추억 해설, 작품 도시에 카드는 이미지 바깥에 깔끔하게 배치
 */
export function ScreenshotStage({
  activeItem,
  currentGameFrames,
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
  onOpenLightbox,
  onDismissToast,
}: ScreenshotStageProps) {
  const [dossierOpen, setDossierOpen] = useState(true);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const activeThumbRef = useRef<HTMLButtonElement | null>(null);

  // 현재 프레임 전환 시 필름스트립 내 활성 썸네일을 자연스럽게 시야 안으로 스크롤
  useEffect(() => {
    if (activeThumbRef.current && typeof activeThumbRef.current.scrollIntoView === 'function') {
      activeThumbRef.current.scrollIntoView({
        behavior: 'smooth',
        inline: 'center',
        block: 'nearest',
      });
    }
  }, [activeItem?.frameKey]);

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
        <p className="text-sm text-[#b4aa99]">표시할 원작 스크린샷이 없습니다.</p>
      </section>
    );
  }

  const isFavorite = favoriteFrameKeys.has(activeItem.frameKey);
  const isViewed = viewedFrameKeys.has(activeItem.frameKey);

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
                      : 'border-[#4a4238] bg-[#211e19] text-[#efe8dc]'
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

      {/* 메인 극장 카드 */}
      <div className="archive-sheet overflow-hidden rounded-lg">
        {/* 상단 극장 헤더 스트립 (이미지 외부) */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#2a2620] bg-[#141210] px-3.5 py-2.5 sm:px-4">
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <span className="font-mono-code rounded bg-[#c94a2f]/20 px-2 py-0.5 text-[11px] font-semibold text-[#ec775e]">
              {activeItem.game.year}
            </span>
            <h2 className="font-editorial truncate text-base font-bold text-[#efe8dc] sm:text-lg">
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
              <span className="hidden rounded bg-[#231f1a] px-2 py-0.5 text-[11px] text-[#cfc6b7] sm:inline">
                {activeItem.frame.momentTag}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2 text-[11px] text-[#82796b]">
            <span className="font-mono-code text-[#d49b35]">
              작품 {activeItem.frameIndexInGame + 1}/{activeItem.totalFramesInGame}장
            </span>
            <span className="hidden sm:inline">·</span>
            <span className="font-mono-code hidden sm:inline">
              전체 {activeItem.flatIndex + 1}/{totalFilteredFrames}
            </span>
            <span className="hidden sm:inline">·</span>
            <span className="font-mono-code hidden text-[#8e8577] md:inline">
              {activeItem.frame.width}×{activeItem.frame.height}
            </span>
          </div>
        </div>

        {/* 뮤지엄 매트 스크린샷 스테이지 (오버레이 제로, 원본 4:3 비율 100% 보존) */}
        <div
          id="screenshot-stage-canvas"
          className="museum-canvas relative flex aspect-[4/3] w-full max-h-[68vh] items-center justify-center overflow-hidden p-1.5 sm:p-3"
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
        >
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
              className={`animate-frame-reveal max-h-full max-w-full cursor-zoom-in select-none rounded-[2px] border border-[#25211c] object-contain shadow-[0_12px_36px_rgba(0,0,0,0.65)] ${
                pixelCrisp ? 'pixel-crisp' : ''
              }`}
            />
          </div>
        </div>

        {/* 슬라이드쇼 진행 바 (이미지 바로 아래 3px 얇은 레일) */}
        <div className="h-[3px] w-full bg-[#1f1c18]" aria-hidden="true">
          <div
            className="h-full bg-[#c94a2f] transition-[width] duration-100 ease-linear"
            style={{ width: `${isSlideshowPlaying ? slideshowProgress : 0}%` }}
          />
        </div>

        {/* 현장 캡션 바 (이미지 바로 아래 외부) */}
        <div className="flex flex-col gap-2 border-b border-[#2a2620] bg-[#161411] px-3.5 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-4">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-[11px] font-medium text-[#d49b35]">
              <span>{activeItem.scene.sceneTitle}</span>
              {isViewed && (
                <span className="inline-flex items-center gap-0.5 text-[#86b17f]">
                  <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                  감상
                </span>
              )}
            </div>
            <p id="stage-frame-caption" className="mt-0.5 text-sm font-medium leading-relaxed text-[#efe8dc]">
              {activeItem.frame.caption}
            </p>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <button
              id="btn-favorite-current"
              type="button"
              onClick={() => onToggleFavorite(activeItem.frameKey)}
              className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                isFavorite
                  ? 'border-[#d49b35] bg-[#d49b35]/20 text-[#f3ca78]'
                  : 'border-[#332e27] bg-[#211e19] text-[#cfc6b7] hover:border-[#4c4438]'
              }`}
            >
              <Star
                className="h-3.5 w-3.5"
                fill={isFavorite ? 'currentColor' : 'none'}
                aria-hidden="true"
              />
              <span>{isFavorite ? '스크랩됨' : '추억 스크랩'}</span>
            </button>

            <button
              id="btn-open-lightbox"
              type="button"
              onClick={onOpenLightbox}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#332e27] bg-[#211e19] px-2.5 py-1.5 text-xs font-medium text-[#efe8dc] transition-colors hover:border-[#c94a2f] hover:bg-[#2a231e]"
            >
              <Maximize2 className="h-3.5 w-3.5 text-[#d49b35]" aria-hidden="true" />
              <span>전체화면 확대</span>
            </button>
          </div>
        </div>

        {/* 필름스트립 썸네일 레일 (현재 게임의 모든 원작 스크린샷 한눈에 점프) */}
        <div className="border-b border-[#2a2620] bg-[#12100e] px-3 py-2.5 sm:px-4">
          <div className="mb-1.5 flex items-center justify-between text-[11px] text-[#82796b]">
            <span className="font-mono-code tracking-wide">
              FILMSTRIP // {activeItem.game.title} ({currentGameFrames.length}장)
            </span>
            <span className="hidden sm:inline">← → 키보드 전환 · 사진 클릭 확대 · 모바일 좌우 스와이프</span>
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
                      : 'border-[#2c2822] bg-[#1a1815] opacity-75 hover:border-[#4b4338] hover:opacity-100'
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
                        isCurrent ? 'text-[#ec775e]' : 'text-[#9e9485]'
                      }`}
                    >
                      #{String(idx + 1).padStart(2, '0')}
                    </span>
                    <span className="truncate text-[#b4aa99]">{fr.scene.sceneType}</span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* 메인 정주행 컨트롤 바 (스크린샷 외부 하단) */}
        <div className="flex flex-col gap-3 bg-[#181613] px-3.5 py-3 sm:px-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            {/* 좌측: 이전/다음 작품·장면 & 자동 정주행 */}
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                id="btn-prev-game"
                type="button"
                onClick={onPrevGame}
                title="이전 게임으로 이동 (↑)"
                className="inline-flex items-center gap-1 rounded-md border border-[#332e27] bg-[#211e19] px-2 py-2 text-xs text-[#b4aa99] hover:bg-[#2a2620] hover:text-[#efe8dc]"
              >
                <SkipBack className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">이전 작품</span>
              </button>

              <button
                id="btn-prev-frame"
                type="button"
                onClick={onPrevFrame}
                title="이전 스크린샷 (←)"
                className="inline-flex items-center gap-1 rounded-md border border-[#3a332a] bg-[#24201b] px-3 py-2 text-xs font-medium text-[#efe8dc] hover:border-[#554b3e] hover:bg-[#2d2821]"
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                <span>이전</span>
              </button>

              <button
                id="btn-toggle-slideshow"
                type="button"
                onClick={onToggleSlideshow}
                title="자동 슬라이드쇼 시작/일시정지 (Space)"
                className={`inline-flex items-center gap-1.5 rounded-md px-3.5 py-2 text-xs font-semibold transition-colors ${
                  isSlideshowPlaying
                    ? 'bg-[#c94a2f] text-white hover:bg-[#df5b3f]'
                    : 'bg-[#c94a2f] text-white hover:bg-[#df5b3f]'
                }`}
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
                className="inline-flex items-center gap-1 rounded-md border border-[#3a332a] bg-[#24201b] px-3 py-2 text-xs font-medium text-[#efe8dc] hover:border-[#554b3e] hover:bg-[#2d2821]"
              >
                <span>다음</span>
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </button>

              <button
                id="btn-next-game"
                type="button"
                onClick={onNextGame}
                title="다음 게임으로 이동 (↓)"
                className="inline-flex items-center gap-1 rounded-md border border-[#332e27] bg-[#211e19] px-2 py-2 text-xs text-[#b4aa99] hover:bg-[#2a2620] hover:text-[#efe8dc]"
              >
                <span className="hidden sm:inline">다음 작품</span>
                <SkipForward className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>

            {/* 우측: 슬라이드 속도, 반복, CRT/도트 토글 */}
            <div className="flex flex-wrap items-center gap-1.5">
              <div
                role="group"
                aria-label="슬라이드쇼 전환 간격"
                className="inline-flex items-center rounded-md border border-[#332e27] bg-[#141210] p-0.5"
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
                        : 'text-[#82796b] hover:text-[#cfc6b7]'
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
                    : 'border-[#332e27] bg-[#211e19] text-[#b4aa99] hover:text-[#efe8dc]'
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
                    : 'border-[#332e27] bg-[#211e19] text-[#b4aa99] hover:text-[#efe8dc]'
                }`}
              >
                <Monitor className="h-3.5 w-3.5" aria-hidden="true" />
                <span>CRT</span>
              </button>

              <button
                id="btn-toggle-pixel"
                type="button"
                onClick={onTogglePixelCrisp}
                title="2D 도트 픽셀 선명화 토글"
                className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1.5 text-xs transition-colors ${
                  pixelCrisp
                    ? 'border-[#6d8fa8] bg-[#6d8fa8]/20 text-[#b6d5ec]'
                    : 'border-[#332e27] bg-[#211e19] text-[#b4aa99] hover:text-[#efe8dc]'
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
              <span>1996 창세기전 2부터 2003 메이플스토리까지 처음부터 정주행</span>
            </button>

            {resumeItem && resumeItem.frameKey !== activeItem.frameKey && (
              <button
                id="btn-resume-frame"
                type="button"
                onClick={onResumeLastFrame}
                className="inline-flex items-center gap-1 rounded border border-[#3a332a] bg-[#211e19] px-2.5 py-1 text-[11px] text-[#d7cfc2] hover:border-[#d49b35] hover:text-white"
              >
                <span>이어보기: {resumeItem.game.title} ({resumeItem.scene.sceneType})</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* 현재 장면 추억 해설 + 작품 도시에 (PC 게임 잡지 특집 지면 스타일) */}
      <article className="archive-sheet rounded-lg p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#2a2620] pb-3.5">
          <div>
            <div className="flex items-center gap-2 text-[11px] font-semibold tracking-wider text-[#d49b35]">
              <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
              <span>추억 해설 · {activeItem.scene.sceneType}</span>
            </div>
            <h3 className="font-editorial mt-1 text-base font-bold text-[#efe8dc] sm:text-lg">
              {activeItem.scene.sceneTitle}
            </h3>
          </div>

          <button
            type="button"
            onClick={() => setDossierOpen((prev) => !prev)}
            className="rounded border border-[#332e27] bg-[#211e19] px-2.5 py-1 text-[11px] text-[#b4aa99] hover:text-[#efe8dc]"
          >
            {dossierOpen ? '작품 정보 접기' : '작품 정보 펼치기'}
          </button>
        </div>

        <p className="mt-3 text-sm leading-7 text-[#d7cfc2]">{activeItem.scene.nostalgiaNote}</p>

        {/* 작품 도시에 카드 */}
        {dossierOpen && (
          <div className="mt-4 rounded-md border border-[#2d2923] bg-[#141210] p-3.5 sm:p-4">
            <div className="flex items-start gap-2.5 border-b border-[#26221d] pb-3">
              <Quote className="mt-0.5 h-4 w-4 shrink-0 text-[#c94a2f]" aria-hidden="true" />
              <p className="font-editorial text-sm font-semibold text-[#efe8dc]">
                {activeItem.game.dossier.iconicQuote}
              </p>
            </div>

            <dl className="mt-3 grid grid-cols-1 gap-2.5 text-xs sm:grid-cols-2 lg:grid-cols-4">
              <div className="archive-inset rounded px-2.5 py-2">
                <dt className="flex items-center gap-1 text-[10px] text-[#82796b]">
                  <Calendar className="h-3 w-3 text-[#d49b35]" aria-hidden="true" />
                  출시일
                </dt>
                <dd className="mt-0.5 font-medium text-[#efe8dc]">
                  {activeItem.game.dossier.releaseDate}
                </dd>
              </div>
              <div className="archive-inset rounded px-2.5 py-2">
                <dt className="text-[10px] text-[#82796b]">개발 · 유통</dt>
                <dd className="mt-0.5 font-medium text-[#efe8dc]">
                  {activeItem.game.dossier.developer}
                </dd>
              </div>
              <div className="archive-inset rounded px-2.5 py-2">
                <dt className="flex items-center gap-1 text-[10px] text-[#82796b]">
                  <Cpu className="h-3 w-3 text-[#6d8fa8]" aria-hidden="true" />
                  원작 해상도
                </dt>
                <dd className="font-mono-code mt-0.5 font-medium text-[#efe8dc]">
                  {activeItem.game.dossier.nativeResolution}
                </dd>
              </div>
              <div className="archive-inset rounded px-2.5 py-2">
                <dt className="flex items-center gap-1 text-[10px] text-[#82796b]">
                  <Disc className="h-3 w-3 text-[#6f9469]" aria-hidden="true" />
                  당시 매체 사양
                </dt>
                <dd className="mt-0.5 font-medium text-[#efe8dc]">
                  {activeItem.game.dossier.mediaSpec}
                </dd>
              </div>
            </dl>

            <p className="mt-3 text-xs leading-6 text-[#b4aa99]">
              {activeItem.game.dossier.magazineColumn}
            </p>

            <div className="mt-3 flex flex-wrap gap-1.5">
              {activeItem.game.dossier.keywords.map((kw) => (
                <span
                  key={kw}
                  className="rounded border border-[#2f2b25] bg-[#1c1a16] px-2 py-0.5 text-[11px] text-[#a59b8c]"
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
