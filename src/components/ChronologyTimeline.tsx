import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, ChevronUp, Compass, Filter, Search, Star, X } from 'lucide-react';
import type { ArchiveGameEntry, SceneType } from '../types/archive';

interface ChronologyTimelineProps {
  allGames: ArchiveGameEntry[];
  filteredGames: ArchiveGameEntry[];
  years: number[];
  genres: string[];
  selectedYear: number | 'all';
  selectedGenre: string;
  selectedSceneType: SceneType | 'all';
  favoritesOnly: boolean;
  favoriteCount: number;
  searchQuery: string;
  activeGameId: string | null;
  viewedFrameKeys: Set<string>;
  onSelectYear: (year: number | 'all') => void;
  onSelectGenre: (genre: string) => void;
  onSelectSceneType: (sceneType: SceneType | 'all') => void;
  onToggleFavoritesOnly: () => void;
  onChangeSearchQuery: (query: string) => void;
  onResetFilters: () => void;
  onSelectGame: (gameId: string) => void;
}

const SCENE_TYPES: SceneType[] = ['오프닝', '명장면', '보스전', '엔딩'];

/**
 * 1996→2003 연대기 작품 썸네일 타임라인, 빠른 작품 점프 및 접이식 필터·검색 바.
 * 100편 규모에서도 원하는 연도·작품으로 1초 만에 이동할 수 있도록 연도별 편수 표기,
 * 빠른 작품 선택 드롭다운, 활성 작품 자동 중앙 스크롤을 지원합니다.
 */
export function ChronologyTimeline({
  allGames,
  filteredGames,
  years,
  genres,
  selectedYear,
  selectedGenre,
  selectedSceneType,
  favoritesOnly,
  favoriteCount,
  searchQuery,
  activeGameId,
  viewedFrameKeys,
  onSelectYear,
  onSelectGenre,
  onSelectSceneType,
  onToggleFavoritesOnly,
  onChangeSearchQuery,
  onResetFilters,
  onSelectGame,
}: ChronologyTimelineProps) {
  const [mobileFilterOpen, setMobileFilterOpen] = useState(false);
  const activeCardRef = useRef<HTMLButtonElement | null>(null);

  const yearCounts = useMemo(() => {
    const map = new Map<number, number>();
    for (const g of allGames) {
      map.set(g.year, (map.get(g.year) ?? 0) + 1);
    }
    return map;
  }, [allGames]);

  useEffect(() => {
    if (activeCardRef.current && typeof activeCardRef.current.scrollIntoView === 'function') {
      activeCardRef.current.scrollIntoView({
        behavior: 'smooth',
        inline: 'center',
        block: 'nearest',
      });
    }
  }, [activeGameId]);

  const activeFilterCount =
    (selectedYear !== 'all' ? 1 : 0) +
    (selectedGenre !== 'all' ? 1 : 0) +
    (selectedSceneType !== 'all' ? 1 : 0) +
    (favoritesOnly ? 1 : 0) +
    (searchQuery.trim() ? 1 : 0);

  return (
    <section
      aria-label="1996~2003 명작 게임 연대기 타임라인 및 필터"
      className="archive-sheet rounded-lg p-3 sm:p-4"
    >
      {/* 상단 필터 토글(모바일) + 빠른 작품 점프 + 스크랩북 바 */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
          <button
            id="btn-toggle-filters"
            type="button"
            onClick={() => setMobileFilterOpen((prev) => !prev)}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-md border border-[#3a332a] bg-[#211e19] px-2.5 py-1.5 text-xs font-medium text-[#efe8dc] hover:bg-[#2b2620] md:hidden"
          >
            <Filter className="h-3.5 w-3.5 text-[#d49b35]" aria-hidden="true" />
            <span>필터 · 검색</span>
            {activeFilterCount > 0 && (
              <span className="font-mono-code rounded bg-[#c94a2f] px-1.5 py-0.5 text-[10px] font-semibold text-white">
                {activeFilterCount}
              </span>
            )}
            {mobileFilterOpen ? (
              <ChevronUp className="h-3.5 w-3.5 text-[#82796b]" aria-hidden="true" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5 text-[#82796b]" aria-hidden="true" />
            )}
          </button>

          <span className="font-mono-code hidden text-[11px] tracking-wider text-[#82796b] lg:inline">
            CHRONOLOGY // 1996 → 2003 ({filteredGames.length}/{allGames.length}편)
          </span>

          {/* 100편 규모 작품 즉시 점프 드롭다운 (모바일·데스크톱 공통) */}
          {filteredGames.length > 0 && (
            <div className="flex min-w-0 flex-1 items-center gap-1.5 sm:max-w-xs">
              <Compass className="hidden h-3.5 w-3.5 shrink-0 text-[#d49b35] sm:block" aria-hidden="true" />
              <label htmlFor="timeline-quick-jump" className="sr-only">
                작품 빠른 이동
              </label>
              <select
                id="timeline-quick-jump"
                value={activeGameId ?? filteredGames[0]?.gameId ?? ''}
                onChange={(e) => {
                  if (e.target.value) onSelectGame(e.target.value);
                }}
                aria-label="작품 빠른 이동"
                className="w-full min-w-0 truncate rounded-md border border-[#353029] bg-[#141210] px-2.5 py-1.5 text-xs font-medium text-[#f2ece1] focus:border-[#d49b35] focus:outline-none"
              >
                {filteredGames.map((g) => {
                  const globalOrder = allGames.findIndex((x) => x.gameId === g.gameId) + 1;
                  return (
                    <option key={g.gameId} value={g.gameId}>
                      #{String(globalOrder).padStart(2, '0')} [{g.year}] {g.title}
                    </option>
                  );
                })}
              </select>
            </div>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <button
            id="filter-favorites-toggle"
            type="button"
            onClick={onToggleFavoritesOnly}
            className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors ${
              favoritesOnly
                ? 'border-[#d49b35] bg-[#d49b35]/20 text-[#f3ca78]'
                : 'border-[#332e27] bg-[#1e1b16] text-[#b4aa99] hover:border-[#4b4338] hover:text-[#efe8dc]'
            }`}
          >
            <Star
              className="h-3.5 w-3.5"
              fill={favoritesOnly ? 'currentColor' : 'none'}
              aria-hidden="true"
            />
            <span>스크랩북</span>
            <span className="font-mono-code text-[11px] opacity-80">{favoriteCount}</span>
          </button>

          {activeFilterCount > 0 && (
            <button
              id="btn-reset-filters"
              type="button"
              onClick={onResetFilters}
              className="inline-flex items-center gap-1 rounded-md border border-[#3a332a] bg-[#211e19] px-2 py-1.5 text-xs text-[#b4aa99] hover:text-[#efe8dc]"
            >
              <X className="h-3 w-3" aria-hidden="true" />
              <span className="hidden sm:inline">필터 초기화</span>
            </button>
          )}
        </div>
      </div>

      {/* 필터 상세 영역 (데스크톱 항상 표시, 모바일 접이식) */}
      <div
        className={`${
          mobileFilterOpen ? 'mt-3 flex' : 'hidden md:mt-3 md:flex'
        } flex-col gap-2.5 border-t border-[#2a2620] pt-3`}
      >
        <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between">
          {/* 연도 필터 (연도별 수록 편수 표시) */}
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mr-1 text-[11px] font-medium text-[#82796b]">연도</span>
            <button
              id="filter-year-all"
              type="button"
              onClick={() => onSelectYear('all')}
              className={`font-mono-code rounded px-2 py-1 text-xs transition-colors ${
                selectedYear === 'all'
                  ? 'bg-[#c94a2f] font-semibold text-[#efe8dc]'
                  : 'bg-[#211e19] text-[#b4aa99] hover:bg-[#2a2620] hover:text-[#efe8dc]'
              }`}
            >
              전체 ({allGames.length})
            </button>
            {years.map((year) => (
              <button
                key={year}
                id={`filter-year-${year}`}
                type="button"
                onClick={() => onSelectYear(year)}
                className={`font-mono-code rounded px-2 py-1 text-xs transition-colors ${
                  selectedYear === year
                    ? 'bg-[#c94a2f] font-semibold text-[#efe8dc]'
                    : 'bg-[#211e19] text-[#b4aa99] hover:bg-[#2a2620] hover:text-[#efe8dc]'
                }`}
              >
                {year}{' '}
                <span className="opacity-75">({yearCounts.get(year) ?? 0})</span>
              </button>
            ))}
          </div>

          {/* 검색창 (작품명·장면·게임팁·치트 통합 검색) */}
          <div className="relative w-full lg:w-72">
            <Search
              className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#82796b]"
              aria-hidden="true"
            />
            <input
              id="archive-search-input"
              type="search"
              value={searchQuery}
              onChange={(e) => onChangeSearchQuery(e.target.value)}
              placeholder="작품명·장면·공략 팁 검색 (예: 흑태자, 치트)"
              aria-label="아카이브 검색"
              className="w-full rounded-md border border-[#332e27] bg-[#141210] py-1.5 pl-8 pr-3 text-xs text-[#efe8dc] placeholder-[#6e6659] focus:border-[#d49b35] focus:outline-none"
            />
          </div>
        </div>

        <div className="flex flex-col gap-2 lg:flex-row lg:items-center lg:justify-between">
          {/* 장르 필터 */}
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mr-1 text-[11px] font-medium text-[#82796b]">장르</span>
            <button
              id="filter-genre-all"
              type="button"
              onClick={() => onSelectGenre('all')}
              className={`rounded px-2 py-1 text-xs transition-colors ${
                selectedGenre === 'all'
                  ? 'bg-[#d49b35] font-semibold text-[#141210]'
                  : 'bg-[#211e19] text-[#b4aa99] hover:bg-[#2a2620] hover:text-[#efe8dc]'
              }`}
            >
              전체 장르
            </button>
            {genres.map((genre) => (
              <button
                key={genre}
                id={`filter-genre-${genre}`}
                type="button"
                onClick={() => onSelectGenre(genre)}
                className={`rounded px-2 py-1 text-xs transition-colors ${
                  selectedGenre === genre
                    ? 'bg-[#d49b35] font-semibold text-[#141210]'
                    : 'bg-[#211e19] text-[#b4aa99] hover:bg-[#2a2620] hover:text-[#efe8dc]'
                }`}
              >
                {genre}
              </button>
            ))}
          </div>

          {/* 장면 막(SceneType) 필터 */}
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mr-1 text-[11px] font-medium text-[#82796b]">장면</span>
            <button
              id="filter-scene-all"
              type="button"
              onClick={() => onSelectSceneType('all')}
              className={`rounded px-2 py-1 text-xs transition-colors ${
                selectedSceneType === 'all'
                  ? 'bg-[#6f9469] font-semibold text-[#111510]'
                  : 'bg-[#211e19] text-[#b4aa99] hover:bg-[#2a2620] hover:text-[#efe8dc]'
              }`}
            >
              전체 막
            </button>
            {SCENE_TYPES.map((st) => (
              <button
                key={st}
                id={`filter-scene-${st}`}
                type="button"
                onClick={() => onSelectSceneType(st)}
                className={`rounded px-2 py-1 text-xs transition-colors ${
                  selectedSceneType === st
                    ? 'bg-[#6f9469] font-semibold text-[#111510]'
                    : 'bg-[#211e19] text-[#b4aa99] hover:bg-[#2a2620] hover:text-[#efe8dc]'
                }`}
              >
                {st}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* 1996→2003 연대기 작품 썸네일 레일 */}
      <div className="mt-3">
        {filteredGames.length === 0 ? (
          <div className="archive-inset rounded-md px-4 py-4 text-center text-xs text-[#b4aa99]">
            조건에 맞는 스크린샷 작품이 없습니다.{' '}
            <button
              type="button"
              onClick={onResetFilters}
              className="font-semibold text-[#e7be6d] underline underline-offset-2"
            >
              전체 작품으로 되돌리기
            </button>
          </div>
        ) : (
          <div className="archive-scroll flex gap-2 overflow-x-auto pb-1.5">
            {filteredGames.map((game) => {
              const globalOrder = allGames.findIndex((g) => g.gameId === game.gameId) + 1;
              const isActive = game.gameId === activeGameId;
              const totalFrames = game.scenes.reduce((acc, sc) => acc + sc.frames.length, 0);
              const viewedCount = game.scenes.reduce(
                (acc, sc) =>
                  acc +
                  sc.frames.filter((fr) =>
                    viewedFrameKeys.has(`${game.gameId}::${sc.sceneId}::${fr.id}`),
                  ).length,
                0,
              );
              const isDone = totalFrames > 0 && viewedCount === totalFrames;

              return (
                <button
                  key={game.gameId}
                  ref={isActive ? activeCardRef : null}
                  id={`timeline-game-${game.gameId}`}
                  type="button"
                  onClick={() => onSelectGame(game.gameId)}
                  className={`group flex min-w-[186px] shrink-0 items-center gap-2.5 rounded-md border p-2 text-left transition-all sm:min-w-[202px] ${
                    isActive
                      ? 'border-[#c94a2f] bg-[#251d18]'
                      : 'border-[#2d2923] bg-[#1b1915] hover:border-[#4b4338] hover:bg-[#23201b]'
                  }`}
                >
                  {/* 원작 4:3 커버 미니 썸네일 */}
                  <div className="h-11 w-14 shrink-0 overflow-hidden rounded border border-[#332e27] bg-[#0b0a09]">
                    <img
                      src={game.coverImage}
                      alt=""
                      loading="lazy"
                      className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-105"
                    />
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-1">
                      <span
                        className={`font-mono-code text-[10px] font-semibold tracking-wide ${
                          isActive ? 'text-[#e3654a]' : 'text-[#d49b35]'
                        }`}
                      >
                        {String(globalOrder).padStart(2, '0')} · {game.year}
                      </span>
                      {isDone ? (
                        <span
                          title="이 작품 모든 화보 감상 완료"
                          className="inline-flex h-3.5 w-3.5 items-center justify-center rounded-full bg-[#6f9469]/25 text-[#9bc993]"
                        >
                          <Check className="h-2.5 w-2.5" aria-hidden="true" />
                        </span>
                      ) : (
                        <span className="font-mono-code text-[10px] text-[#82796b]">
                          {viewedCount}/{totalFrames}장
                        </span>
                      )}
                    </div>
                    <div className="mt-0.5 truncate text-xs font-semibold text-[#efe8dc] group-hover:text-white">
                      {game.title}
                    </div>
                    <div className="mt-1 h-1 w-full overflow-hidden rounded-full bg-[#2e2a24]">
                      <div
                        className={`h-full transition-all ${
                          isDone ? 'bg-[#6f9469]' : 'bg-[#c94a2f]'
                        }`}
                        style={{
                          width: `${totalFrames > 0 ? Math.round((viewedCount / totalFrames) * 100) : 0}%`,
                        }}
                      />
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
