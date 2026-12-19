import { useState } from 'react';
import { Check, ChevronDown, Expand, Play, Star } from 'lucide-react';
import type { FlatFrameItem, SceneType } from '../types/archive';

interface GalleryGridViewProps {
  flatFrames: FlatFrameItem[];
  activeFrameKey: string | null;
  viewedFrameKeys: Set<string>;
  favoriteFrameKeys: Set<string>;
  onSelectInTheater: (flatIndex: number) => void;
  onOpenInLightbox: (flatIndex: number) => void;
  onToggleFavorite: (frameKey: string) => void;
  onResetFilters: () => void;
}

const SCENE_TAG_STYLES: Record<SceneType, string> = {
  오프닝: 'bg-[#6d8fa8]/25 text-[#a8cbe4]',
  명장면: 'bg-[#d49b35]/25 text-[#f1c771]',
  보스전: 'bg-[#c94a2f]/30 text-[#f7a896]',
  엔딩: 'bg-[#6f9469]/30 text-[#a7cfa0]',
};

const PAGE_STEP = 24;

/**
 * 전체 원작 스크린샷을 잡지 화보 컨택트 시트 격자로 탐색하는 갤러리 뷰.
 * 모바일 및 네트워크 부담을 줄이기 위해 24장 단위로 점진 표시하며, 언제든 다음 묶음이나 전체를 펼칠 수 있습니다.
 */
export function GalleryGridView({
  flatFrames,
  activeFrameKey,
  viewedFrameKeys,
  favoriteFrameKeys,
  onSelectInTheater,
  onOpenInLightbox,
  onToggleFavorite,
  onResetFilters,
}: GalleryGridViewProps) {
  const [visibleLimit, setVisibleLimit] = useState(PAGE_STEP);

  if (flatFrames.length === 0) {
    return (
      <section className="archive-sheet rounded-lg p-10 text-center">
        <p className="text-sm text-[#b4aa99]">
          선택한 필터·검색어·스크랩북 조건에 해당하는 원작 스크린샷이 없습니다.
        </p>
        <button
          type="button"
          onClick={onResetFilters}
          className="mt-3 rounded-md bg-[#c94a2f] px-4 py-2 text-xs font-semibold text-white hover:bg-[#df5b3f]"
        >
          전체 화보 다시 보기
        </button>
      </section>
    );
  }

  const displayedFrames = flatFrames.slice(0, visibleLimit);
  const remaining = Math.max(0, flatFrames.length - displayedFrames.length);

  return (
    <section aria-label="전체 원작 스크린샷 화보 갤러리" className="archive-sheet rounded-lg p-3.5 sm:p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-[#2a2620] pb-3">
        <div>
          <span className="font-mono-code text-[11px] tracking-wider text-[#d49b35]">
            MAGAZINE CONTACT SHEET
          </span>
          <h2 className="font-editorial mt-0.5 break-keep text-lg font-bold text-[#efe8dc]">
            전체 원작 스크린샷 화보집 ({flatFrames.length}장)
          </h2>
        </div>
        <p className="text-xs text-[#82796b]">
          현재 <strong className="font-mono-code text-[#efe8dc]">{displayedFrames.length}</strong> /{' '}
          <span className="font-mono-code">{flatFrames.length}</span>장 표시 중 · 사진을 누르면 극장으로 이동합니다.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {displayedFrames.map((item) => {
          const isActive = item.frameKey === activeFrameKey;
          const isFav = favoriteFrameKeys.has(item.frameKey);
          const isViewed = viewedFrameKeys.has(item.frameKey);

          return (
            <article
              key={item.frameKey}
              className={`group flex flex-col overflow-hidden rounded-md border transition-all ${
                isActive
                  ? 'border-[#c94a2f] bg-[#241c17]'
                  : 'border-[#2d2923] bg-[#1a1815] hover:border-[#4b4338]'
              }`}
            >
              {/* 4:3 원본 비율 보존 썸네일 */}
              <button
                type="button"
                onClick={() => onSelectInTheater(item.flatIndex)}
                className="museum-canvas relative aspect-[4/3] w-full overflow-hidden border-b border-[#26221d] p-1 text-left"
              >
                <img
                  src={item.frame.src}
                  alt={`${item.game.title} — ${item.frame.caption}`}
                  loading="lazy"
                  decoding="async"
                  className="h-full w-full object-contain transition-transform duration-200 group-hover:scale-[1.03]"
                />
              </button>

              {/* 카드 하단 메타 및 액션 (이미지 외부) */}
              <div className="flex flex-1 flex-col justify-between gap-2.5 p-3">
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-1 text-[11px]">
                    <span className="font-mono-code font-semibold text-[#d49b35]">
                      {item.game.year} · {item.game.title}
                    </span>
                    <span
                      className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                        SCENE_TAG_STYLES[item.scene.sceneType]
                      }`}
                    >
                      {item.scene.sceneType}
                    </span>
                  </div>
                  <p className="mt-1.5 line-clamp-2 text-xs leading-5 text-[#dfd8cb]">
                    {item.frame.caption}
                  </p>
                </div>

                <div className="flex items-center justify-between gap-1.5 border-t border-[#26221d] pt-2">
                  <div className="flex items-center gap-1.5 text-[10px] text-[#82796b]">
                    <span className="font-mono-code">
                      {item.frame.width}×{item.frame.height}
                    </span>
                    {isViewed && (
                      <span className="inline-flex items-center gap-0.5 text-[#86b17f]">
                        <Check className="h-3 w-3" aria-hidden="true" />
                        감상
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => onToggleFavorite(item.frameKey)}
                      aria-label={isFav ? '스크랩 해제' : '스크랩북 저장'}
                      className={`rounded p-1.5 transition-colors ${
                        isFav
                          ? 'bg-[#d49b35]/20 text-[#f3ca78]'
                          : 'bg-[#23201b] text-[#9b9182] hover:text-[#efe8dc]'
                      }`}
                    >
                      <Star
                        className="h-3.5 w-3.5"
                        fill={isFav ? 'currentColor' : 'none'}
                        aria-hidden="true"
                      />
                    </button>

                    <button
                      type="button"
                      onClick={() => onOpenInLightbox(item.flatIndex)}
                      aria-label="전체화면 확대"
                      className="rounded bg-[#23201b] p-1.5 text-[#cfc6b7] hover:bg-[#312b24] hover:text-white"
                    >
                      <Expand className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>

                    <button
                      type="button"
                      onClick={() => onSelectInTheater(item.flatIndex)}
                      className="inline-flex items-center gap-1 rounded bg-[#c94a2f]/90 px-2 py-1 text-[11px] font-semibold text-white hover:bg-[#df5b3f]"
                    >
                      <Play className="h-3 w-3" aria-hidden="true" />
                      <span>극장</span>
                    </button>
                  </div>
                </div>
              </div>
            </article>
          );
        })}
      </div>

      {remaining > 0 && (
        <div className="mt-5 flex flex-wrap items-center justify-center gap-2 border-t border-[#2a2620] pt-4">
          <button
            id="btn-gallery-load-more"
            type="button"
            onClick={() => setVisibleLimit((prev) => prev + PAGE_STEP)}
            className="inline-flex items-center gap-1.5 rounded-md bg-[#c94a2f] px-4 py-2 text-xs font-semibold text-white hover:bg-[#df5b3f]"
          >
            <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
            <span>화보 {Math.min(PAGE_STEP, remaining)}장 더 보기 (남은 {remaining}장)</span>
          </button>
          <button
            id="btn-gallery-show-all"
            type="button"
            onClick={() => setVisibleLimit(flatFrames.length)}
            className="rounded-md border border-[#3a332a] bg-[#211e19] px-3.5 py-2 text-xs text-[#cfc6b7] hover:border-[#d49b35] hover:text-white"
          >
            전체 {flatFrames.length}장 한꺼번에 펼치기
          </button>
        </div>
      )}
    </section>
  );
}
