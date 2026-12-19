import { useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Monitor,
  Pause,
  Play,
  Star,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type { FlatFrameItem } from '../types/archive';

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
}

const ZOOM_STEPS = [1, 1.5, 2.2] as const;

/**
 * 아이폰 크롬 및 데스크톱 전체화면 원작 스크린샷 확대 라이트박스.
 * 좌우 터치 스와이프, 단계별 확대(1×/1.5×/2.2×), 상하단 정보바 숨김/표시 토글을 지원합니다.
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
}: LightboxModalProps) {
  const [zoomIdx, setZoomIdx] = useState(0);
  const [showChrome, setShowChrome] = useState(true);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);

  const zoom = ZOOM_STEPS[zoomIdx];

  const cycleZoom = () => {
    setZoomIdx((prev) => (prev + 1) % ZOOM_STEPS.length);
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

  return (
    <div
      id="lightbox-modal"
      role="dialog"
      aria-modal="true"
      aria-label={`${item.game.title} 전체화면 스크린샷 보기`}
      className="fixed inset-0 z-50 flex flex-col bg-[#060605]/98 text-[#efe8dc]"
    >
      {/* 상단 툴바 */}
      {showChrome && (
        <div className="flex items-center justify-between gap-2 border-b border-[#25211c] bg-[#100e0c]/95 px-3 py-2.5 sm:px-5">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[#b4aa99]">
              <span className="font-mono-code font-semibold text-[#d49b35]">
                {item.game.year}
              </span>
              <span>·</span>
              <span className="truncate font-semibold text-[#efe8dc]">{item.game.title}</span>
              <span>·</span>
              <span className="rounded bg-[#26221c] px-1.5 py-0.5 text-[10px] text-[#e7be6d]">
                {item.scene.sceneType}
              </span>
              <span className="font-mono-code text-[#82796b]">
                {item.flatIndex + 1}/{totalFilteredFrames}
              </span>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={onToggleSlideshow}
              title={isSlideshowPlaying ? '슬라이드쇼 일시정지' : '자동 슬라이드쇼 시작'}
              className={`inline-flex items-center gap-1 rounded px-2.5 py-1.5 text-xs font-medium transition-colors ${
                isSlideshowPlaying
                  ? 'bg-[#c94a2f] text-[#efe8dc]'
                  : 'bg-[#1f1c18] text-[#cfc6b7] hover:bg-[#2b2721]'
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
              type="button"
              onClick={onToggleCrt}
              title="브라운관(CRT) 스캔라인 토글"
              className={`inline-flex items-center gap-1 rounded px-2.5 py-1.5 text-xs font-medium transition-colors ${
                crtScanlines
                  ? 'bg-[#6f9469]/25 text-[#a7cfa0] ring-1 ring-[#6f9469]/50'
                  : 'bg-[#1f1c18] text-[#cfc6b7] hover:bg-[#2b2721]'
              }`}
            >
              <Monitor className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">CRT</span>
            </button>

            <button
              type="button"
              onClick={cycleZoom}
              title="확대 배율 전환"
              className="inline-flex items-center gap-1 rounded bg-[#1f1c18] px-2.5 py-1.5 text-xs font-medium text-[#cfc6b7] hover:bg-[#2b2721]"
            >
              {zoom > 1 ? (
                <ZoomOut className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <ZoomIn className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span className="font-mono-code">{zoom}×</span>
            </button>

            <button
              type="button"
              onClick={onToggleFavorite}
              title={isFavorite ? '스크랩 해제' : '추억 스크랩북에 저장'}
              className={`inline-flex items-center justify-center rounded p-1.5 transition-colors ${
                isFavorite
                  ? 'bg-[#d49b35]/20 text-[#f3ca78]'
                  : 'bg-[#1f1c18] text-[#9b9182] hover:bg-[#2b2721] hover:text-[#efe8dc]'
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
              className="inline-flex items-center justify-center rounded bg-[#2a241e] p-1.5 text-[#efe8dc] hover:bg-[#c94a2f]"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}

      {/* 중앙 스크린샷 캔버스 */}
      <div
        className="relative flex flex-1 items-center justify-center overflow-auto p-2 sm:p-4"
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
      >
        <div
          className={`relative flex max-h-full max-w-full items-center justify-center ${
            crtScanlines ? 'crt-scanlines overflow-hidden rounded' : ''
          }`}
        >
          <img
            key={item.frameKey}
            src={item.frame.src}
            alt={`${item.game.title} — ${item.frame.caption}`}
            onClick={() => setShowChrome((prev) => !prev)}
            style={
              zoom > 1
                ? {
                    transform: `scale(${zoom})`,
                    transformOrigin: 'center center',
                  }
                : undefined
            }
            className={`max-h-[calc(100vh-140px)] max-w-full cursor-pointer select-none object-contain transition-transform duration-200 ${
              pixelCrisp ? 'pixel-crisp' : ''
            }`}
          />
        </div>

        {/* 데스크톱 좌우 이동 화살표 (화면을 크게 가리지 않는 사이드 버튼) */}
        {showChrome && (
          <>
            <button
              id="lightbox-prev"
              type="button"
              onClick={onPrev}
              aria-label="이전 스크린샷"
              className="absolute left-2 top-1/2 -translate-y-1/2 rounded-full border border-[#3a332b] bg-[#141210]/85 p-2.5 text-[#efe8dc] transition-colors hover:border-[#c94a2f] hover:bg-[#231d19] sm:left-4 sm:p-3"
            >
              <ChevronLeft className="h-5 w-5" aria-hidden="true" />
            </button>
            <button
              id="lightbox-next"
              type="button"
              onClick={onNext}
              aria-label="다음 스크린샷"
              className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full border border-[#3a332b] bg-[#141210]/85 p-2.5 text-[#efe8dc] transition-colors hover:border-[#c94a2f] hover:bg-[#231d19] sm:right-4 sm:p-3"
            >
              <ChevronRight className="h-5 w-5" aria-hidden="true" />
            </button>
          </>
        )}
      </div>

      {/* 하단 캡션 & 해상도 메타 바 */}
      {showChrome && (
        <div className="safe-bottom-bar border-t border-[#25211c] bg-[#100e0c]/95 px-4 py-3 sm:px-6">
          <div className="mx-auto flex max-w-4xl flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <p className="text-xs font-semibold text-[#e7be6d]">{item.scene.sceneTitle}</p>
              <p className="mt-0.5 text-sm text-[#efe8dc]">{item.frame.caption}</p>
            </div>
            <div className="flex shrink-0 items-center gap-2 text-[11px] text-[#82796b]">
              <span className="font-mono-code">
                {item.frame.width}×{item.frame.height}
              </span>
              <span>·</span>
              <span>화면을 탭하면 정보바를 숨길 수 있습니다</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
