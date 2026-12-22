import { useMemo, useState } from 'react';
import {
  BookOpen,
  Check,
  ChevronDown,
  Expand,
  Grid,
  LayoutGrid,
  Lightbulb,
  Play,
  Star,
} from 'lucide-react';
import type { ArchiveGameEntry, FlatFrameItem, SceneType } from '../types/archive';

interface GalleryGridViewProps {
  filteredGames: ArchiveGameEntry[];
  flatFrames: FlatFrameItem[];
  activeGameId: string | null;
  activeFrameKey: string | null;
  viewedFrameKeys: Set<string>;
  favoriteFrameKeys: Set<string>;
  onSelectGameInTheater: (gameId: string) => void;
  onSelectGameInMagazine: (gameId: string) => void;
  onSelectInTheater: (flatIndex: number) => void;
  onOpenInLightbox: (flatIndex: number) => void;
  onToggleFavorite: (frameKey: string) => void;
  onResetFilters: () => void;
}

type GallerySubTab = 'catalog' | 'frames';

const SCENE_TAG_STYLES: Record<SceneType, string> = {
  오프닝: 'bg-[#6d8fa8]/25 text-[#a8cbe4]',
  명장면: 'bg-[#d49b35]/25 text-[#f1c771]',
  보스전: 'bg-[#c94a2f]/30 text-[#f7a896]',
  엔딩: 'bg-[#6f9469]/30 text-[#a7cfa0]',
};

const PAGE_STEP = 24;

/**
 * 1996~2003 명작 100선 작품 도감 & 전체 원작 스크린샷 화보 컨택트 시트 뷰.
 * - 작품 도감 탭: 게임별 표지·연도·장르·핵심 잡지 공략 팁 1줄 미리보기를 24편씩 탐색
 * - 전체 스크린샷 탭: 전체 원작 화보 프레임을 24장 단위로 점진 탐색
 */
export function GalleryGridView({
  filteredGames,
  flatFrames,
  activeGameId,
  activeFrameKey,
  viewedFrameKeys,
  favoriteFrameKeys,
  onSelectGameInTheater,
  onSelectGameInMagazine,
  onSelectInTheater,
  onOpenInLightbox,
  onToggleFavorite,
  onResetFilters,
}: GalleryGridViewProps) {
  const [subTab, setSubTab] = useState<GallerySubTab>('catalog');
  const [visibleGamesLimit, setVisibleGamesLimit] = useState(PAGE_STEP);
  const [visibleFramesLimit, setVisibleFramesLimit] = useState(PAGE_STEP);

  const frameStatsByGame = useMemo(() => {
    const map = new Map<string, { total: number; viewed: number }>();
    for (const item of flatFrames) {
      const curr = map.get(item.game.gameId) ?? { total: 0, viewed: 0 };
      curr.total += 1;
      if (viewedFrameKeys.has(item.frameKey)) curr.viewed += 1;
      map.set(item.game.gameId, curr);
    }
    return map;
  }, [flatFrames, viewedFrameKeys]);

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

  const displayedGames = filteredGames.slice(0, visibleGamesLimit);
  const remainingGames = Math.max(0, filteredGames.length - displayedGames.length);

  const displayedFrames = flatFrames.slice(0, visibleFramesLimit);
  const remainingFrames = Math.max(0, flatFrames.length - displayedFrames.length);

  return (
    <section
      id="gallery-grid-view"
      aria-label="전체 원작 스크린샷 및 작품 도감 갤러리"
      className="archive-sheet rounded-lg p-3.5 sm:p-5"
    >
      <div className="mb-4 flex flex-col gap-3 border-b border-[#2a2620] pb-3.5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <span className="font-mono-code text-[11px] tracking-wider text-[#d49b35]">
            MAGAZINE ARCHIVE DIRECTORY &amp; CONTACT SHEET
          </span>
          <h2 className="font-editorial mt-0.5 break-keep text-lg font-bold text-[#efe8dc]">
            {subTab === 'catalog'
              ? `1996~2003 명작 작품 도감 (${filteredGames.length}편)`
              : `전체 원작 스크린샷 화보집 (${flatFrames.length}장)`}
          </h2>
        </div>

        {/* 작품 도감 vs 전체 스크린샷 서브 탭 */}
        <div
          role="tablist"
          aria-label="갤러리 보기 전환"
          className="inline-flex self-start rounded-md border border-[#342f28] bg-[#141210] p-0.5 text-xs sm:self-auto"
        >
          <button
            id="gallery-tab-catalog"
            role="tab"
            aria-selected={subTab === 'catalog'}
            type="button"
            onClick={() => setSubTab('catalog')}
            className={`inline-flex items-center gap-1.5 rounded px-3 py-1.5 font-semibold transition-colors ${
              subTab === 'catalog'
                ? 'bg-[#c94a2f] text-white'
                : 'text-[#c5bba9] hover:text-[#f2ece1]'
            }`}
          >
            <LayoutGrid className="h-3.5 w-3.5" aria-hidden="true" />
            <span>작품 도감 ({filteredGames.length}편)</span>
          </button>
          <button
            id="gallery-tab-frames"
            role="tab"
            aria-selected={subTab === 'frames'}
            type="button"
            onClick={() => setSubTab('frames')}
            className={`inline-flex items-center gap-1.5 rounded px-3 py-1.5 font-semibold transition-colors ${
              subTab === 'frames'
                ? 'bg-[#c94a2f] text-white'
                : 'text-[#c5bba9] hover:text-[#f2ece1]'
            }`}
          >
            <Grid className="h-3.5 w-3.5" aria-hidden="true" />
            <span>전체 스크린샷 ({flatFrames.length}장)</span>
          </button>
        </div>
      </div>

      {subTab === 'catalog' ? (
        <>
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {displayedGames.map((game) => {
              const isActive = game.gameId === activeGameId;
              const stats = frameStatsByGame.get(game.gameId) ?? { total: 0, viewed: 0 };
              const isDone = stats.total > 0 && stats.viewed === stats.total;
              const previewTip = game.dossier.magazineTips[0];

              return (
                <article
                  key={game.gameId}
                  id={`catalog-card-${game.gameId}`}
                  className={`group flex flex-col overflow-hidden rounded-md border transition-all ${
                    isActive
                      ? 'border-[#c94a2f] bg-[#241c17]'
                      : 'border-[#2d2923] bg-[#1a1815] hover:border-[#4b4338]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onSelectGameInTheater(game.gameId)}
                    className="museum-canvas relative aspect-[4/3] w-full overflow-hidden border-b border-[#26221d] p-1 text-left"
                  >
                    <img
                      src={game.coverImage}
                      alt={`${game.title} 원작 대표 스크린샷`}
                      loading="lazy"
                      decoding="async"
                      className="h-full w-full object-contain transition-transform duration-200 group-hover:scale-[1.03]"
                    />
                  </button>

                  <div className="flex flex-1 flex-col justify-between gap-2.5 p-3">
                    <div>
                      <div className="flex flex-wrap items-center justify-between gap-1 text-[11px]">
                        <span className="font-mono-code font-semibold text-[#d49b35]">
                          {game.year} · {game.genre}
                        </span>
                        <span
                          className={`font-mono-code rounded px-1.5 py-0.5 text-[10px] ${
                            isDone
                              ? 'bg-[#6f9469]/25 text-[#a7cfa0]'
                              : 'bg-[#24201b] text-[#b4aa99]'
                          }`}
                        >
                          {stats.viewed}/{stats.total}장
                        </span>
                      </div>
                      <h3 className="font-editorial mt-1 truncate text-sm font-bold text-[#f2ece1]">
                        {game.title}
                      </h3>
                      <p className="mt-0.5 truncate text-[11px] text-[#9b9182]">
                        {game.dossier.developer}
                      </p>

                      {previewTip && (
                        <div className="mt-2 flex items-start gap-1.5 rounded border border-[#d49b35]/25 bg-[#1b1710] px-2 py-1.5 text-[11px] leading-snug text-[#dfd8cb]">
                          <Lightbulb
                            className="mt-0.5 h-3 w-3 shrink-0 text-[#f3ca78]"
                            aria-hidden="true"
                          />
                          <span className="line-clamp-2 break-keep">{previewTip}</span>
                        </div>
                      )}
                    </div>

                    <div className="flex items-center justify-between gap-1.5 border-t border-[#26221d] pt-2">
                      <button
                        type="button"
                        onClick={() => onSelectGameInMagazine(game.gameId)}
                        className="inline-flex flex-1 items-center justify-center gap-1 rounded border border-[#353029] bg-[#211e19] px-2 py-1.5 text-[11px] font-medium text-[#e7be6d] hover:border-[#d49b35] hover:text-white"
                      >
                        <BookOpen className="h-3 w-3" aria-hidden="true" />
                        <span>잡지·팁</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onSelectGameInTheater(game.gameId)}
                        className="inline-flex flex-1 items-center justify-center gap-1 rounded bg-[#c94a2f]/90 px-2 py-1.5 text-[11px] font-semibold text-white hover:bg-[#df5b3f]"
                      >
                        <Play className="h-3 w-3" aria-hidden="true" />
                        <span>극장 감상</span>
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>

          {remainingGames > 0 && (
            <div className="mt-5 flex flex-wrap items-center justify-center gap-2 border-t border-[#2a2620] pt-4">
              <button
                id="btn-catalog-load-more"
                type="button"
                onClick={() => setVisibleGamesLimit((prev) => prev + PAGE_STEP)}
                className="inline-flex items-center gap-1.5 rounded-md bg-[#c94a2f] px-4 py-2 text-xs font-semibold text-white hover:bg-[#df5b3f]"
              >
                <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                <span>작품 {Math.min(PAGE_STEP, remainingGames)}편 더 보기 (남은 {remainingGames}편)</span>
              </button>
              <button
                id="btn-catalog-show-all"
                type="button"
                onClick={() => setVisibleGamesLimit(filteredGames.length)}
                className="rounded-md border border-[#3a332a] bg-[#211e19] px-3.5 py-2 text-xs text-[#cfc6b7] hover:border-[#d49b35] hover:text-white"
              >
                전체 {filteredGames.length}편 한꺼번에 펼치기
              </button>
            </div>
          )}
        </>
      ) : (
        <>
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

          {remainingFrames > 0 && (
            <div className="mt-5 flex flex-wrap items-center justify-center gap-2 border-t border-[#2a2620] pt-4">
              <button
                id="btn-gallery-load-more"
                type="button"
                onClick={() => setVisibleFramesLimit((prev) => prev + PAGE_STEP)}
                className="inline-flex items-center gap-1.5 rounded-md bg-[#c94a2f] px-4 py-2 text-xs font-semibold text-white hover:bg-[#df5b3f]"
              >
                <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                <span>화보 {Math.min(PAGE_STEP, remainingFrames)}장 더 보기 (남은 {remainingFrames}장)</span>
              </button>
              <button
                id="btn-gallery-show-all"
                type="button"
                onClick={() => setVisibleFramesLimit(flatFrames.length)}
                className="rounded-md border border-[#3a332a] bg-[#211e19] px-3.5 py-2 text-xs text-[#cfc6b7] hover:border-[#d49b35] hover:text-white"
              >
                전체 {flatFrames.length}장 한꺼번에 펼치기
              </button>
            </div>
          )}
        </>
      )}
    </section>
  );
}
