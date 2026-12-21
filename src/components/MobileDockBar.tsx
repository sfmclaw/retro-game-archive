import { ChevronLeft, ChevronRight, List, Maximize2, Pause, Play, Star } from 'lucide-react';

interface MobileDockBarProps {
  isSlideshowPlaying: boolean;
  isFavorite: boolean;
  currentNumber: number;
  totalCount: number;
  onPrev: () => void;
  onNext: () => void;
  onToggleSlideshow: () => void;
  onOpenIndexDrawer: () => void;
  onOpenLightbox: () => void;
  onToggleFavorite: () => void;
}

/**
 * 아이폰 크롬 등 모바일 환경에서 한 손 엄지로 정주행·목차 이동·확대를 조작하는 하단 고정 컨트롤 독 바.
 */
export function MobileDockBar({
  isSlideshowPlaying,
  isFavorite,
  currentNumber,
  totalCount,
  onPrev,
  onNext,
  onToggleSlideshow,
  onOpenIndexDrawer,
  onOpenLightbox,
  onToggleFavorite,
}: MobileDockBarProps) {
  return (
    <nav
      aria-label="모바일 빠른 정주행 컨트롤"
      className="safe-bottom-bar fixed inset-x-0 bottom-0 z-40 border-t border-[#2e2a24] bg-[#141210]/96 px-1.5 pt-2 backdrop-blur-md md:hidden"
    >
      <div className="mx-auto grid max-w-lg grid-cols-6 items-center gap-1">
        <button
          id="mobile-dock-prev"
          type="button"
          onClick={onPrev}
          className="flex flex-col items-center justify-center gap-0.5 rounded-md py-1.5 text-[11px] text-[#dfd8cb] active:bg-[#26221c]"
        >
          <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          <span>이전</span>
        </button>

        <button
          id="mobile-dock-slideshow"
          type="button"
          onClick={onToggleSlideshow}
          className={`flex flex-col items-center justify-center gap-0.5 rounded-md py-1.5 text-[11px] font-medium ${
            isSlideshowPlaying
              ? 'bg-[#c94a2f] text-white'
              : 'text-[#dfd8cb] active:bg-[#26221c]'
          }`}
        >
          {isSlideshowPlaying ? (
            <Pause className="h-4 w-4" aria-hidden="true" />
          ) : (
            <Play className="h-4 w-4" aria-hidden="true" />
          )}
          <span>{isSlideshowPlaying ? '정지' : '자동'}</span>
        </button>

        <button
          id="mobile-dock-index"
          type="button"
          onClick={onOpenIndexDrawer}
          className="flex flex-col items-center justify-center gap-0.5 rounded-md py-1.5 text-[11px] text-[#dfd8cb] active:bg-[#26221c]"
        >
          <List className="h-4 w-4 text-[#e5b352]" aria-hidden="true" />
          <span>목차</span>
        </button>

        <button
          id="mobile-dock-lightbox"
          type="button"
          onClick={onOpenLightbox}
          className="flex flex-col items-center justify-center gap-0.5 rounded-md bg-[#221e19] py-1.5 text-[11px] font-medium text-[#f2ece1] active:bg-[#312b24]"
        >
          <Maximize2 className="h-4 w-4 text-[#d49b35]" aria-hidden="true" />
          <span className="font-mono-code text-[10px]">
            {currentNumber}/{totalCount}
          </span>
        </button>

        <button
          id="mobile-dock-favorite"
          type="button"
          onClick={onToggleFavorite}
          className={`flex flex-col items-center justify-center gap-0.5 rounded-md py-1.5 text-[11px] ${
            isFavorite ? 'text-[#f3ca78]' : 'text-[#dfd8cb] active:bg-[#26221c]'
          }`}
        >
          <Star
            className="h-4 w-4"
            fill={isFavorite ? 'currentColor' : 'none'}
            aria-hidden="true"
          />
          <span>스크랩</span>
        </button>

        <button
          id="mobile-dock-next"
          type="button"
          onClick={onNext}
          className="flex flex-col items-center justify-center gap-0.5 rounded-md py-1.5 text-[11px] text-[#dfd8cb] active:bg-[#26221c]"
        >
          <ChevronRight className="h-4 w-4" aria-hidden="true" />
          <span>다음</span>
        </button>
      </div>
    </nav>
  );
}
