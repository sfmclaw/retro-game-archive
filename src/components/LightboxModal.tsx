import { useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Grid2x2,
  Lightbulb,
  Monitor,
  Pause,
  Play,
  Share2,
  Star,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type { FlatFrameItem } from '../types/archive';
import { TipBodyWithCopyChips } from './MagazineTipsBox';

interface LightboxModalProps {
  item: FlatFrameItem;
  totalFilteredFrames: number;
  isSlideshowPlaying: boolean;
  isFavorite: boolean;
  crtScanlines: boolean;
  pixelCrisp: boolean;
  onClose: () => void;
  onPrev: () => void;
  onNext: () => void;
  onToggleSlideshow: () => void;
  onToggleFavorite: () => void;
  onToggleCrt: () => void;
  onTogglePixelCrisp: () => void;
  onShareCurrent: () => void;
}

const ZOOM_STEPS = [1, 1.5, 2.2] as const;

/**
 * 아이폰 크롬 및 데스크톱 전체화면 원작 스크린샷 확대 라이트박스.
 * - 1.5× / 2.2× 확대 시에도 CSS 음수 오버플로 클리핑 없이 상·하·좌·우 모든 모서리(채팅창·아이템창·대사)를 스크롤 및 드래그 패닝으로 확인할 수 있습니다.
 * - 모바일 iOS 배경 스크롤 잠금, 도트 선명 토글, 장면 공유, 추억 해설 펼치기를 지원합니다.
 */
export function LightboxModal({
  item,
  totalFilteredFrames,
  isSlideshowPlaying,
  isFavorite,
  crtScanlines,
  pixelCrisp,
  onClose,
  onPrev,
  onNext,
  onToggleSlideshow,
  onToggleFavorite,
  onToggleCrt,
  onTogglePixelCrisp,
  onShareCurrent,
}: LightboxModalProps) {
  const [zoomState, setZoomState] = useState<{ frameKey: string; idx: number }>({
    frameKey: item.frameKey,
    idx: 0,
  });
  const [showChrome, setShowChrome] = useState(true);
  const [showNote, setShowNote] = useState(false);
  const [showTips, setShowTips] = useState(false);

  const viewportRef = useRef<HTMLDivElement | null>(null);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const dragRef = useRef<{
    active: boolean;
    moved: boolean;
    startX: number;
    startY: number;
    scrollLeft: number;
    scrollTop: number;
  } | null>(null);

  const zoomIdx = zoomState.frameKey === item.frameKey ? zoomState.idx : 0;
  const zoom = ZOOM_STEPS[zoomIdx];

  // 모달 오픈 중 배경 페이지 스크롤 잠금 (iOS 크롬/사파리 바운스 방지)
  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, []);

  const cycleZoom = () => {
    const nextIdx = (zoomIdx + 1) % ZOOM_STEPS.length;
    setZoomState({ frameKey: item.frameKey, idx: nextIdx });
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    if (zoom > 1 || e.touches.length !== 1) return;
    touchStartRef.current = {
      x: e.touches[0].clientX,
      y: e.touches[0].clientY,
    };
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (zoom > 1 || !touchStartRef.current || e.changedTouches.length !== 1) return;
    const dx = e.changedTouches[0].clientX - touchStartRef.current.x;
    const dy = e.changedTouches[0].clientY - touchStartRef.current.y;
    touchStartRef.current = null;
    if (Math.abs(dx) >= 44 && Math.abs(dx) > Math.abs(dy) * 1.2) {
      if (dx < 0) onNext();
      else onPrev();
    }
  };

  // 데스크톱 확대 상태에서 마우스 드래그 패닝 지원
  const handleMouseDown = (e: React.MouseEvent) => {
    if (zoom <= 1 || !viewportRef.current) return;
    dragRef.current = {
      active: true,
      moved: false,
      startX: e.clientX,
      startY: e.clientY,
      scrollLeft: viewportRef.current.scrollLeft,
      scrollTop: viewportRef.current.scrollTop,
    };
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!dragRef.current?.active || !viewportRef.current) return;
    const dx = e.clientX - dragRef.current.startX;
    const dy = e.clientY - dragRef.current.startY;
    if (Math.abs(dx) > 4 || Math.abs(dy) > 4) {
      dragRef.current.moved = true;
    }
    viewportRef.current.scrollLeft = dragRef.current.scrollLeft - dx;
    viewportRef.current.scrollTop = dragRef.current.scrollTop - dy;
  };

  const handleMouseUp = () => {
    if (dragRef.current) {
      dragRef.current.active = false;
    }
  };

  const handleImageClick = () => {
    if (dragRef.current?.moved) {
      dragRef.current.moved = false;
      return;
    }
    setShowChrome((prev) => !prev);
  };

  return (
    <div
      id="lightbox-modal"
      role="dialog"
      aria-modal="true"
      aria-label={`${item.game.title} 전체화면 스크린샷 보기`}
      className="fixed inset-0 z-50 flex flex-col bg-[#060605]/98 text-[#f2ece1]"
    >
      {/* 상단 툴바 */}
      {showChrome && (
        <div className="flex items-center justify-between gap-2 border-b border-[#25211c] bg-[#100e0c]/95 px-3 py-2.5 sm:px-5">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[#c5bba9]">
              <span className="font-mono-code font-semibold text-[#d49b35]">
                {item.game.year}
              </span>
              <span>·</span>
              <span className="truncate font-semibold text-[#f2ece1]">{item.game.title}</span>
              <span>·</span>
              <span className="rounded bg-[#26221c] px-1.5 py-0.5 text-[10px] text-[#e7be6d]">
                {item.scene.sceneType}
              </span>
              <span className="font-mono-code text-[#9b9182]">
                {item.flatIndex + 1}/{totalFilteredFrames}
              </span>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1 sm:gap-1.5">
            <button
              type="button"
              onClick={onToggleSlideshow}
              title={isSlideshowPlaying ? '슬라이드쇼 일시정지' : '자동 슬라이드쇼 시작'}
              className={`inline-flex items-center gap-1 rounded px-2 py-1.5 text-xs font-medium transition-colors sm:px-2.5 ${
                isSlideshowPlaying
                  ? 'bg-[#c94a2f] text-white'
                  : 'bg-[#1f1c18] text-[#d8d0c3] hover:bg-[#2b2721]'
              }`}
            >
              {isSlideshowPlaying ? (
                <Pause className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <Play className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span className="hidden sm:inline">{isSlideshowPlaying ? '정지' : '자동'}</span>
            </button>

            <button
              id="lightbox-toggle-crt"
              type="button"
              onClick={onToggleCrt}
              title="브라운관(CRT) 스캔라인 토글"
              className={`inline-flex items-center gap-1 rounded px-2 py-1.5 text-xs font-medium transition-colors sm:px-2.5 ${
                crtScanlines
                  ? 'bg-[#6f9469]/25 text-[#b4dfb0] ring-1 ring-[#6f9469]/50'
                  : 'bg-[#1f1c18] text-[#d8d0c3] hover:bg-[#2b2721]'
              }`}
            >
              <Monitor className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden md:inline">CRT</span>
            </button>

            <button
              id="lightbox-toggle-pixel"
              type="button"
              onClick={onTogglePixelCrisp}
              title="도트 픽셀 선명화 토글"
              className={`inline-flex items-center gap-1 rounded px-2 py-1.5 text-xs font-medium transition-colors sm:px-2.5 ${
                pixelCrisp
                  ? 'bg-[#6d8fa8]/25 text-[#b6d5ec] ring-1 ring-[#6d8fa8]/50'
                  : 'bg-[#1f1c18] text-[#d8d0c3] hover:bg-[#2b2721]'
              }`}
            >
              <Grid2x2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden md:inline">도트</span>
            </button>

            <button
              id="lightbox-cycle-zoom"
              type="button"
              onClick={cycleZoom}
              title="확대 배율 전환 (1× / 1.5× / 2.2×)"
              className="inline-flex items-center gap-1 rounded bg-[#1f1c18] px-2 py-1.5 text-xs font-medium text-[#d8d0c3] hover:bg-[#2b2721] sm:px-2.5"
            >
              {zoom > 1 ? (
                <ZoomOut className="h-3.5 w-3.5 text-[#d49b35]" aria-hidden="true" />
              ) : (
                <ZoomIn className="h-3.5 w-3.5 text-[#d49b35]" aria-hidden="true" />
              )}
              <span className="font-mono-code">{zoom}×</span>
            </button>

            <button
              id="lightbox-share"
              type="button"
              onClick={onShareCurrent}
              title="이 장면 공유/링크 복사"
              className="inline-flex items-center justify-center rounded bg-[#1f1c18] p-1.5 text-[#d8d0c3] hover:bg-[#2b2721] hover:text-white"
            >
              <Share2 className="h-4 w-4" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={onToggleFavorite}
              title={isFavorite ? '스크랩 해제' : '추억 스크랩북에 저장'}
              className={`inline-flex items-center justify-center rounded p-1.5 transition-colors ${
                isFavorite
                  ? 'bg-[#d49b35]/20 text-[#f3ca78]'
                  : 'bg-[#1f1c18] text-[#9b9182] hover:bg-[#2b2721] hover:text-[#f2ece1]'
              }`}
            >
              <Star
                className="h-4 w-4"
                fill={isFavorite ? 'currentColor' : 'none'}
                aria-hidden="true"
              />
            </button>

            <button
              id="btn-close-lightbox"
              type="button"
              onClick={onClose}
              aria-label="전체화면 닫기"
              className="inline-flex items-center justify-center rounded bg-[#2a241e] p-1.5 text-[#f2ece1] hover:bg-[#c94a2f]"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}

      {/* 중앙 스크린샷 뷰포트 (zoom > 1일 때 m-auto 기반 전방향 안전 스크롤·패닝 지원) */}
      <div className="relative flex flex-1 overflow-hidden">
        <div
          ref={viewportRef}
          className={`archive-scroll flex h-full w-full overflow-auto p-2 sm:p-4 ${
            zoom > 1 ? 'cursor-grab active:cursor-grabbing' : 'items-center justify-center'
          }`}
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
          onMouseDown={handleMouseDown}
          onMouseMove={handleMouseMove}
          onMouseUp={handleMouseUp}
          onMouseLeave={handleMouseUp}
        >
          <div
            style={
              zoom > 1
                ? {
                    width: `${Math.round(zoom * 100)}%`,
                    flexShrink: 0,
                  }
                : undefined
            }
            className={`relative m-auto flex items-center justify-center ${
              zoom === 1 ? 'max-h-full max-w-full' : ''
            } ${crtScanlines ? 'crt-scanlines overflow-hidden rounded' : ''}`}
          >
            <img
              key={item.frameKey}
              src={item.frame.src}
              alt={`${item.game.title} — ${item.frame.caption}`}
              draggable={false}
              onClick={handleImageClick}
              className={`select-none object-contain ${
                zoom > 1
                  ? 'h-auto w-full max-w-none'
                  : 'max-h-[calc(100dvh-152px)] max-w-full cursor-pointer'
              } ${pixelCrisp ? 'pixel-crisp' : ''}`}
            />
          </div>
        </div>

        {/* 좌우 이동 화살표 (뷰포트 외곽 고정, 확대 상태에서도 안 움직이고 접근 가능) */}
        {showChrome && (
          <>
            <button
              id="lightbox-prev"
              type="button"
              onClick={onPrev}
              aria-label="이전 스크린샷"
              className="absolute left-2 top-1/2 z-10 -translate-y-1/2 rounded-full border border-[#3a332b] bg-[#141210]/85 p-2.5 text-[#f2ece1] transition-colors hover:border-[#c94a2f] hover:bg-[#231d19] sm:left-4 sm:p-3"
            >
              <ChevronLeft className="h-5 w-5" aria-hidden="true" />
            </button>
            <button
              id="lightbox-next"
              type="button"
              onClick={onNext}
              aria-label="다음 스크린샷"
              className="absolute right-2 top-1/2 z-10 -translate-y-1/2 rounded-full border border-[#3a332b] bg-[#141210]/85 p-2.5 text-[#f2ece1] transition-colors hover:border-[#c94a2f] hover:bg-[#231d19] sm:right-4 sm:p-3"
            >
              <ChevronRight className="h-5 w-5" aria-hidden="true" />
            </button>
          </>
        )}
      </div>

      {/* 하단 캡션 & 추억 해설 토글 바 */}
      {showChrome && (
        <div className="safe-bottom-bar border-t border-[#25211c] bg-[#100e0c]/95 px-4 py-3 sm:px-6">
          <div className="mx-auto flex max-w-4xl flex-col gap-2">
            <div className="flex flex-col gap-1.5 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <p className="text-xs font-semibold text-[#e7be6d]">{item.scene.sceneTitle}</p>
                <p className="mt-0.5 break-keep text-sm text-[#f2ece1]">{item.frame.caption}</p>
              </div>
              <div className="flex shrink-0 flex-wrap items-center gap-2 text-[11px] text-[#9b9182]">
                <button
                  id="lightbox-toggle-note"
                  type="button"
                  onClick={() => setShowNote((prev) => !prev)}
                  className={`inline-flex items-center gap-1 rounded border px-2 py-1 text-[11px] ${
                    showNote
                      ? 'border-[#d49b35] bg-[#2a2215] text-[#f3ca78]'
                      : 'border-[#332e27] bg-[#1b1814] text-[#dfd8cb] hover:border-[#d49b35]'
                  }`}
                >
                  <BookOpen className="h-3 w-3 text-[#d49b35]" aria-hidden="true" />
                  <span>{showNote ? '해설 접기' : '추억 해설'}</span>
                </button>
                {item.game.dossier.magazineTips.length > 0 && (
                  <button
                    id="lightbox-toggle-tips"
                    type="button"
                    onClick={() => setShowTips((prev) => !prev)}
                    className={`inline-flex items-center gap-1 rounded border px-2 py-1 text-[11px] ${
                      showTips
                        ? 'border-[#d49b35] bg-[#2a2215] text-[#f3ca78]'
                        : 'border-[#332e27] bg-[#1b1814] text-[#dfd8cb] hover:border-[#d49b35]'
                    }`}
                  >
                    <Lightbulb className="h-3 w-3 text-[#f3ca78]" aria-hidden="true" />
                    <span>{showTips ? '공략 접기' : '공략 팁'}</span>
                  </button>
                )}
                <span className="font-mono-code">
                  {item.frame.width}×{item.frame.height}
                </span>
                <span className="hidden sm:inline">·</span>
                <span className="hidden sm:inline">
                  {zoom > 1 ? '드래그/스크롤로 세부 대화창 확인' : '화면 탭으로 정보바 숨김'}
                </span>
              </div>
            </div>

            {showNote && (
              <p className="rounded border border-[#28231d] bg-[#161310] px-3 py-2 text-xs leading-6 text-[#cfc6b7]">
                {item.scene.nostalgiaNote}
              </p>
            )}

            {showTips && item.game.dossier.magazineTips.length > 0 && (
              <ul
                id="lightbox-tips-panel"
                className="flex flex-col gap-1.5 rounded border border-[#d49b35]/35 bg-[#18140e] px-3 py-2.5 text-xs text-[#e2dacb]"
              >
                {item.game.dossier.magazineTips.map((rawTip, idx) => {
                  const m = rawTip.match(/^\[([^\]]+)\]\s*(.*)$/);
                  const tag = m ? m[1] : `TIP ${idx + 1}`;
                  const body = m ? m[2] : rawTip;
                  return (
                    <li key={idx} className="flex items-start gap-2 leading-relaxed">
                      <span className="font-mono-code mt-0.5 shrink-0 rounded border border-[#d49b35]/40 bg-[#2a2214] px-1.5 py-0.5 text-[10px] font-bold text-[#f3ca78]">
                        {tag}
                      </span>
                      <TipBodyWithCopyChips text={body} />
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
