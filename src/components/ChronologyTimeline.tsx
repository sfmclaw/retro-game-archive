import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Compass,
  Dices,
  Filter,
  Search,
  Sparkles,
  Star,
  X,
} from 'lucide-react';
import type { ArchiveGameEntry, SceneType } from '../types/archive';
import {
  CURATION_THEMES,
  getMacroGenre,
  MACRO_GENRE_ORDER,
  matchesCurationTheme,
  type CurationThemeId,
  type MacroGenre,
} from '../utils/genreCatalog';

interface ChronologyTimelineProps {
  allGames: ArchiveGameEntry[];
  filteredGames: ArchiveGameEntry[];
  years: number[];
  selectedYear: number | 'all';
  selectedGenre: string;
  selectedTheme: CurationThemeId;
  selectedSceneType: SceneType | 'all';
  favoritesOnly: boolean;
  favoriteCount: number;
  searchQuery: string;
  activeGameId: string | null;
  viewedFrameKeys: Set<string>;
  onSelectYear: (year: number | 'all') => void;
  onSelectGenre: (genre: string) => void;
  onSelectTheme: (theme: CurationThemeId) => void;
  onSelectSceneType: (sceneType: SceneType | 'all') => void;
  onToggleFavoritesOnly: () => void;
  onChangeSearchQuery: (query: string) => void;
  onResetFilters: () => void;
  onSelectGame: (gameId: string) => void;
  onRandomGame: () => void;
}

const SCENE_TYPES: SceneType[] = ['오프닝', '명장면', '보스전', '엔딩'];

/**
 * 1996→2003 연대기 작품 썸네일 타임라인, 테마 큐레이션, 랜덤 명작 소환 및 통합 대분류 필터·검색 바.
 */
export function ChronologyTimeline({
  allGames,
  filteredGames,
  years,
  selectedYear,
  selectedGenre,
  selectedTheme,
  selectedSceneType,
  favoritesOnly,
  favoriteCount,
  searchQuery,
  activeGameId,
  viewedFrameKeys,
  onSelectYear,
  onSelectGenre,
  onSelectTheme,
  onSelectSceneType,
  onToggleFavoritesOnly,
  onChangeSearchQuery,
  onResetFilters,
  onSelectGame,
  onRandomGame,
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

  const macroGenresWithCounts = useMemo(() => {
    const counts = new Map<MacroGenre, number>();
    for (const g of allGames) {
      const mg = getMacroGenre(g.genre);
      counts.set(mg, (counts.get(mg) ?? 0) + 1);
    }
    return MACRO_GENRE_ORDER.filter((mg) => (counts.get(mg) ?? 0) > 0).map((mg) => ({
      genre: mg,
      count: counts.get(mg) ?? 0,
    }));
  }, [allGames]);

  const themeCounts = useMemo(() => {
    const map = new Map<CurationThemeId, number>();
    for (const t of CURATION_THEMES) {
      map.set(
        t.id,
        t.id === 'all'
          ? allGames.length
          : allGames.filter((g) => matchesCurationTheme(g, t.id)).length,
      );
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
    (selectedTheme !== 'all' ? 1 : 0) +
    (selectedSceneType !== 'all' ? 1 : 0) +
    (favoritesOnly ? 1 : 0) +
    (searchQuery.trim() ? 1 : 0);

  return (
    <section
      aria-label="1996~2003 명작 게임 연대기 타임라인 및 필터"
      className="archive-sheet rounded-lg p-3 sm:p-4"
    >
      {/* 상단 필터 토글(모바일) + 빠른 작품 점프 + 랜덤 명작 + 스크랩북 바 */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-1.5 sm:gap-2">
          <button
            id="btn-toggle-filters"
            type="button"
            onClick={() => setMobileFilterOpen((prev) => !prev)}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-md border border-[#3a332a] bg-[#211e19] px-2.5 py-1.5 text-xs font-medium text-[#efe8dc] hover:bg-[#2b2620] md:hidden"
          >
            <Filter className="h-3.5 w-3.5 text-[#d49b35]" aria-hidden="true" />
            <span>필터·검색</span>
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

          <span className="font-mono-code hidden text-[11px] tracking-wider text-[#82796b] xl:inline">
            CHRONOLOGY // 1996 → 2003 ({filteredGames.length}/{allGames.length}편)
          </span>

          {/* 전 작품 즉시 점프 드롭다운 (모바일·데스크톱 공통) */}
          {filteredGames.length > 0 && (
            <div className="flex min-w-0 flex-1 items-center gap-1.5 sm:max-w-xs">
              <Compass
                className="hidden h-3.5 w-3.5 shrink-0 text-[#d49b35] sm:block"
                aria-hidden="true"
              />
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

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          <button
            id="btn-random-game"
            type="button"
            onClick={onRandomGame}
            disabled={filteredGames.length <= 1}
            title="아직 안 본 명작을 우선으로 랜덤 소환 (단축키 R)"
            className="inline-flex items-center gap-1 rounded-md border border-[#4a3c24] bg-[#241d12] px-2.5 py-1.5 text-xs font-semibold text-[#f3ca78] transition-colors hover:border-[#d49b35] hover:bg-[#2f2617] disabled:opacity-40"
          >
            <Dices className="h-3.5 w-3.5 text-[#d49b35]" aria-hidden="true" />
            <span className="hidden sm:inline">랜덤 명작</span>
            <span className="sm:hidden">랜덤</span>
          </button>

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
            <span className="hidden sm:inline">스크랩북</span>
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
              <span className="hidden sm:inline">초기화</span>
            </button>
          )}
        </div>
      </div>

      {/* 한국 게이머 추억 테마 큐레이션 레일 (모바일·데스크톱 모두 즉시 원탭 전환 가능) */}
      <div
        role="group"
        aria-label="한국 게이머 추억 테마 큐레이션"
        className="archive-scroll mt-2.5 flex items-center gap-1.5 overflow-x-auto pb-1"
      >
        <span className="inline-flex shrink-0 items-center gap-1 text-[11px] font-medium text-[#9b9182]">
          <Sparkles className="h-3 w-3 text-[#d49b35]" aria-hidden="true" />
          테마
        </span>
        {CURATION_THEMES.map((theme) => {
          const isSelected = selectedTheme === theme.id;
          return (
            <button
              key={theme.id}
              id={`filter-theme-${theme.id}`}
              type="button"
              onClick={() => onSelectTheme(theme.id)}
              title={theme.description}
              className={`shrink-0 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                isSelected
                  ? 'border-[#e05d42] bg-[#c94a2f] text-white'
                  : 'border-[#302b24] bg-[#1b1814] text-[#c5bba9] hover:border-[#4b4338] hover:text-[#f2ece1]'
              }`}
            >
              <span className="sm:hidden">{theme.shortLabel}</span>
              <span className="hidden sm:inline">{theme.label}</span>{' '}
              <span className="font-mono-code text-[10px] opacity-80">
                ({themeCounts.get(theme.id) ?? 0})
              </span>
            </button>
          );
        })}
      </div>

      {/* 필터 상세 영역 (데스크톱 항상 표시, 모바일 접이식) */}
      <div
        className={`${
          mobileFilterOpen ? 'mt-2.5 flex' : 'hidden md:mt-2.5 md:flex'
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
                {year} <span className="opacity-75">({yearCounts.get(year) ?? 0})</span>
              </button>
            ))}
          </div>

          {/* 검색창 (작품명·약칭·장면·게임팁·치트 통합 검색) */}
          <div className="relative w-full lg:w-80">
            <Search
              className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#82796b]"
              aria-hidden="true"
            />
            <input
              id="archive-search-input"
              type="search"
              value={searchQuery}
              onChange={(e) => onChangeSearchQuery(e.target.value)}
              placeholder="작품명·약칭·공략·치트 검색 (예: 워3, 카스, 디2, 대항4)"
              aria-label="아카이브 검색"
              className="w-full rounded-md border border-[#332e27] bg-[#141210] py-1.5 pl-8 pr-3 text-xs text-[#efe8dc] placeholder-[#6e6659] focus:border-[#d49b35] focus:outline-none"
            />
          </div>
        </div>

        <div className="flex flex-col gap-2 lg:flex-row lg:items-center lg:justify-between">
          {/* 정돈된 대분류 장르 필터 (25개 파편화 장르 -> 11개 직관적 대분류 + 편수) */}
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
            {macroGenresWithCounts.map(({ genre, count }) => (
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
                {genre}{' '}
                <span className="font-mono-code text-[10px] opacity-75">({count})</span>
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
