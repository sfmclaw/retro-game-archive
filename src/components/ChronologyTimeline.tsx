import { Check, Filter } from 'lucide-react';
import type { GameEntry } from '../types/playlist';

interface ChronologyTimelineProps {
  allGames: GameEntry[];
  filteredGames: GameEntry[];
  years: number[];
  genres: string[];
  selectedYear: number | 'all';
  selectedGenre: string;
  activeGameId: string | null;
  watchedClipKeys: Set<string>;
  onSelectYear: (year: number | 'all') => void;
  onSelectGenre: (genre: string) => void;
  onSelectGame: (gameId: string) => void;
}

/**
 * 1996→2003 연대기 타임라인 및 연도/장르 필터 컴포넌트.
 * YouTube 정책 준수를 위해 항상 플레이어 영역 바깥(상단)에 독립 배치됩니다.
 */
export function ChronologyTimeline({
  allGames,
  filteredGames,
  years,
  genres,
  selectedYear,
  selectedGenre,
  activeGameId,
  watchedClipKeys,
  onSelectYear,
  onSelectGenre,
  onSelectGame,
}: ChronologyTimelineProps) {
  return (
    <section
      aria-label="1996~2003 명작 게임 연대기 타임라인 및 필터"
      className="archive-sheet rounded-lg p-4 sm:p-5"
    >
      {/* 상단 필터 바: 연도 & 장르 */}
      <div className="flex flex-col gap-3 border-b border-[#2d2923] pb-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="mr-1.5 inline-flex items-center gap-1.5 text-xs font-medium tracking-wide text-[#82796b]">
            <Filter className="h-3.5 w-3.5 text-[#d49b35]" aria-hidden="true" />
            연도
          </span>
          <button
            id="filter-year-all"
            type="button"
            onClick={() => onSelectYear('all')}
            className={`font-mono-code rounded px-2.5 py-1 text-xs transition-colors ${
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
              className={`font-mono-code rounded px-2.5 py-1 text-xs transition-colors ${
                selectedYear === year
                  ? 'bg-[#c94a2f] font-semibold text-[#efe8dc]'
                  : 'bg-[#211e19] text-[#b4aa99] hover:bg-[#2a2620] hover:text-[#efe8dc]'
              }`}
            >
              {year}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <span className="mr-1.5 text-xs font-medium tracking-wide text-[#82796b]">장르</span>
          <button
            id="filter-genre-all"
            type="button"
            onClick={() => onSelectGenre('all')}
            className={`rounded px-2.5 py-1 text-xs transition-colors ${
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
              className={`rounded px-2.5 py-1 text-xs transition-colors ${
                selectedGenre === genre
                  ? 'bg-[#d49b35] font-semibold text-[#141210]'
                  : 'bg-[#211e19] text-[#b4aa99] hover:bg-[#2a2620] hover:text-[#efe8dc]'
              }`}
            >
              {genre}
            </button>
          ))}
        </div>
      </div>

      {/* 연대기 타임라인 레일 */}
      <div className="mt-4">
        <div className="mb-2 flex items-center justify-between text-xs text-[#82796b]">
          <span className="font-mono-code tracking-wider">CHRONOLOGY // 1996 → 2003</span>
          <span>
            표시 중인 작품 <strong className="font-mono-code text-[#efe8dc]">{filteredGames.length}</strong>편
          </span>
        </div>

        {filteredGames.length === 0 ? (
          <div className="archive-inset rounded-md px-4 py-5 text-center text-sm text-[#b4aa99]">
            선택한 연도·장르 조건에 해당하는 게임이 없습니다. 필터를 &lsquo;전체&rsquo;로 되돌려 보세요.
          </div>
        ) : (
          <div className="archive-scroll flex gap-2.5 overflow-x-auto pb-2">
            {filteredGames.map((game) => {
              const globalOrder = allGames.findIndex((g) => g.gameId === game.gameId) + 1;
              const isActive = game.gameId === activeGameId;
              const watchedCount = game.clips.filter((_, cIdx) =>
                watchedClipKeys.has(`${game.gameId}::${cIdx}`),
              ).length;
              const isGameCompleted = game.clips.length > 0 && watchedCount === game.clips.length;

              return (
                <button
                  key={game.gameId}
                  id={`timeline-game-${game.gameId}`}
                  type="button"
                  onClick={() => onSelectGame(game.gameId)}
                  className={`group relative flex min-w-[168px] shrink-0 flex-col justify-between rounded-md border px-3 py-2.5 text-left transition-all ${
                    isActive
                      ? 'border-[#c94a2f] bg-[#241c17]'
                      : 'border-[#2d2923] bg-[#1c1a16] hover:border-[#4b4338] hover:bg-[#23201b]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`font-mono-code text-[11px] font-semibold tracking-wider ${
                        isActive ? 'text-[#df5b3f]' : 'text-[#d49b35]'
                      }`}
                    >
                      VOL.{String(globalOrder).padStart(2, '0')} · {game.year}
                    </span>
                    {isGameCompleted ? (
                      <span
                        title="모든 장면 시청 완료"
                        className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-[#6f9469]/20 text-[#86b17f]"
                      >
                        <Check className="h-2.5 w-2.5" aria-hidden="true" />
                      </span>
                    ) : (
                      <span className="font-mono-code text-[10px] text-[#82796b]">
                        {watchedCount}/{game.clips.length}
                      </span>
                    )}
                  </div>

                  <div className="mt-1.5 line-clamp-1 text-sm font-semibold text-[#efe8dc] group-hover:text-white">
                    {game.title}
                  </div>

                  <div className="mt-2 flex items-center justify-between gap-2">
                    <span className="text-[11px] text-[#82796b]">{game.genre}</span>
                    <div className="flex gap-1" aria-hidden="true">
                      {game.clips.map((_, cIdx) => {
                        const done = watchedClipKeys.has(`${game.gameId}::${cIdx}`);
                        return (
                          <span
                            key={cIdx}
                            className={`h-1.5 w-3 rounded-sm ${
                              done
                                ? 'bg-[#6f9469]'
                                : isActive
                                  ? 'bg-[#c94a2f]/50'
                                  : 'bg-[#332e27]'
                            }`}
                          />
                        );
                      })}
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
