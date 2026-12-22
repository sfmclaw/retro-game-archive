import { useMemo, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronRight,
  Image as ImageIcon,
  Play,
  Search,
  Star,
} from 'lucide-react';
import type { ArchiveGameEntry, FlatFrameItem, SceneType } from '../types/archive';

interface SceneIndexPanelProps {
  filteredGames: ArchiveGameEntry[];
  flatFrames: FlatFrameItem[];
  activeFrameKey: string | null;
  viewedFrameKeys: Set<string>;
  favoriteFrameKeys: Set<string>;
  resumeItem: FlatFrameItem | null;
  onSelectFrame: (flatIndex: number) => void;
  onResumeLastFrame: () => void;
}

const SCENE_DOT_COLOR: Record<SceneType, string> = {
  오프닝: 'bg-[#6d8fa8]',
  명장면: 'bg-[#d49b35]',
  보스전: 'bg-[#c94a2f]',
  엔딩: 'bg-[#6f9469]',
};

/**
 * 우측 사이드바 및 모바일 목차 드로어: 전 작품 4막(오프닝·명장면·보스전·엔딩) 장면 목차.
 * 100편 규모에서도 원하는 작품을 1초 만에 찾을 수 있도록 인라인 작품명·연도 빠른 필터를 제공합니다.
 */
export function SceneIndexPanel({
  filteredGames,
  flatFrames,
  activeFrameKey,
  viewedFrameKeys,
  favoriteFrameKeys,
  resumeItem,
  onSelectFrame,
  onResumeLastFrame,
}: SceneIndexPanelProps) {
  const [manualOpenIds, setManualOpenIds] = useState<Record<string, boolean>>({});
  const [quickFilter, setQuickFilter] = useState('');

  const activeGameId = activeFrameKey ? activeFrameKey.split('::')[0] : null;

  const { sceneMap, framesByGame } = useMemo(() => {
    const sMap = new Map<string, FlatFrameItem[]>();
    const gMap = new Map<string, FlatFrameItem[]>();
    for (const item of flatFrames) {
      const sArr = sMap.get(item.sceneKey);
      if (sArr) sArr.push(item);
      else sMap.set(item.sceneKey, [item]);

      const gArr = gMap.get(item.game.gameId);
      if (gArr) gArr.push(item);
      else gMap.set(item.game.gameId, [item]);
    }
    return { sceneMap: sMap, framesByGame: gMap };
  }, [flatFrames]);

  const displayedGames = useMemo(() => {
    const q = quickFilter.trim().toLowerCase();
    if (!q) return filteredGames;
    return filteredGames.filter(
      (g) =>
        g.title.toLowerCase().includes(q) ||
        (g.originalTitle?.toLowerCase().includes(q) ?? false) ||
        String(g.year).includes(q) ||
        g.genre.toLowerCase().includes(q),
    );
  }, [filteredGames, quickFilter]);

  const toggleGameOpen = (gameId: string, currentlyOpen: boolean) => {
    setManualOpenIds((prev) => ({
      ...prev,
      [gameId]: !currentlyOpen,
    }));
  };

  return (
    <div className="flex flex-col gap-2.5">
      {resumeItem && resumeItem.frameKey !== activeFrameKey && (
        <button
          type="button"
          onClick={onResumeLastFrame}
          className="flex w-full items-center justify-between gap-2 rounded-md border border-[#d49b35]/45 bg-[#231d14] px-3 py-2.5 text-left text-xs transition-colors hover:bg-[#2c2418]"
        >
          <div className="min-w-0">
            <div className="font-mono-code text-[10px] font-semibold text-[#e7be6d]">
              RESUME ARCHIVE
            </div>
            <div className="mt-0.5 truncate font-medium text-[#efe8dc]">
              {resumeItem.game.title} · {resumeItem.scene.sceneType} 이어보기
            </div>
          </div>
          <Play className="h-3.5 w-3.5 shrink-0 text-[#d49b35]" aria-hidden="true" />
        </button>
      )}

      {/* 100편 규모 목차 인라인 빠른 검색 */}
      <div className="relative">
        <Search
          className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#82796b]"
          aria-hidden="true"
        />
        <input
          id="scene-index-filter"
          type="search"
          value={quickFilter}
          onChange={(e) => setQuickFilter(e.target.value)}
          placeholder={`목차 내 작품 빠른 찾기 (${filteredGames.length}편)...`}
          aria-label="목차 내 작품 빠른 찾기"
          className="w-full rounded-md border border-[#332e27] bg-[#141210] py-1.5 pl-8 pr-3 text-xs text-[#efe8dc] placeholder-[#6e6659] focus:border-[#d49b35] focus:outline-none"
        />
      </div>

      <div className="archive-scroll flex max-h-[640px] flex-col gap-1.5 overflow-y-auto pr-1">
        {displayedGames.length === 0 ? (
          <div className="archive-inset rounded-md p-5 text-center text-xs text-[#82796b]">
            표시할 장면 목차가 없습니다.
          </div>
        ) : (
          displayedGames.map((game) => {
            const gameFlatFrames = framesByGame.get(game.gameId) ?? [];
            if (gameFlatFrames.length === 0) return null;

            const viewedInGame = gameFlatFrames.filter((f) =>
              viewedFrameKeys.has(f.frameKey),
            ).length;
            const isCurrentGame = game.gameId === activeGameId;
            const isExpanded =
              game.gameId in manualOpenIds ? manualOpenIds[game.gameId] : isCurrentGame;
            const isGameDone = viewedInGame === gameFlatFrames.length;

            return (
              <div
                key={game.gameId}
                className={`rounded-md border transition-colors ${
                  isCurrentGame
                    ? 'border-[#c94a2f]/60 bg-[#191512]'
                    : 'border-[#2a2620] bg-[#151310]'
                }`}
              >
                <div className="flex items-center justify-between gap-2 px-2.5 py-2">
                  <button
                    type="button"
                    onClick={() => toggleGameOpen(game.gameId, isExpanded)}
                    aria-expanded={isExpanded}
                    className="flex min-w-0 flex-1 items-center gap-2 text-left"
                  >
                    {isExpanded ? (
                      <ChevronDown className="h-3.5 w-3.5 shrink-0 text-[#d49b35]" aria-hidden="true" />
                    ) : (
                      <ChevronRight className="h-3.5 w-3.5 shrink-0 text-[#82796b]" aria-hidden="true" />
                    )}
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono-code text-[10px] font-semibold text-[#d49b35]">
                          {game.year}
                        </span>
                        <span className="text-[10px] text-[#82796b]">{game.genre}</span>
                      </div>
                      <h3 className="truncate text-sm font-bold text-[#efe8dc]">{game.title}</h3>
                    </div>
                  </button>

                  <div className="flex shrink-0 items-center gap-1.5">
                    {!isExpanded && (
                      <button
                        type="button"
                        onClick={() => onSelectFrame(gameFlatFrames[0].flatIndex)}
                        className="rounded bg-[#24201b] px-2 py-1 text-[10px] font-medium text-[#dfd8cb] hover:bg-[#c94a2f] hover:text-white"
                      >
                        보기
                      </button>
                    )}
                    <span
                      className={`font-mono-code rounded px-1.5 py-0.5 text-[10px] ${
                        isGameDone
                          ? 'bg-[#6f9469]/20 text-[#9bc993]'
                          : 'bg-[#211e19] text-[#b4aa99]'
                      }`}
                    >
                      {viewedInGame}/{gameFlatFrames.length}장
                    </span>
                  </div>
                </div>

                {isExpanded && (
                  <div className="flex flex-col gap-1.5 border-t border-[#25211c] p-2">
                    {game.scenes.map((scene) => {
                      const key = `${game.gameId}::${scene.sceneId}`;
                      const items = sceneMap.get(key);
                      if (!items || items.length === 0) return null;

                      const isSceneActive = items.some((it) => it.frameKey === activeFrameKey);
                      const viewedCount = items.filter((it) =>
                        viewedFrameKeys.has(it.frameKey),
                      ).length;
                      const favCount = items.filter((it) =>
                        favoriteFrameKeys.has(it.frameKey),
                      ).length;
                      const isAllViewed = viewedCount === items.length;
                      const thumb = items[0].frame.src;

                      return (
                        <button
                          key={key}
                          id={`index-scene-${game.gameId}-${scene.sceneId}`}
                          type="button"
                          onClick={() => onSelectFrame(items[0].flatIndex)}
                          className={`group flex w-full items-center gap-2.5 rounded border p-1.5 text-left transition-colors ${
                            isSceneActive
                              ? 'border-[#c94a2f] bg-[#261c17]'
                              : 'border-transparent bg-[#1b1915] hover:border-[#3c352c] hover:bg-[#23201b]'
                          }`}
                        >
                          <div className="h-10 w-13 shrink-0 overflow-hidden rounded border border-[#2e2a24] bg-[#0a0908]">
                            <img
                              src={thumb}
                              alt=""
                              loading="lazy"
                              decoding="async"
                              className="h-full w-full object-cover"
                            />
                          </div>

                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5">
                              <span
                                className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                                  SCENE_DOT_COLOR[scene.sceneType]
                                }`}
                                aria-hidden="true"
                              />
                              <span className="text-[11px] font-semibold text-[#e7be6d]">
                                {scene.sceneType}
                              </span>
                              <span className="font-mono-code inline-flex items-center gap-0.5 text-[10px] text-[#82796b]">
                                <ImageIcon className="h-2.5 w-2.5" aria-hidden="true" />
                                {items.length}장
                              </span>
                              {favCount > 0 && (
                                <Star
                                  className="h-2.5 w-2.5 text-[#f3ca78]"
                                  fill="currentColor"
                                  aria-hidden="true"
                                />
                              )}
                            </div>
                            <div className="mt-0.5 truncate text-xs text-[#dfd8cb] group-hover:text-white">
                              {scene.sceneTitle}
                            </div>
                          </div>

                          <div className="shrink-0">
                            {isAllViewed ? (
                              <span
                                title="감상 완료"
                                className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-[#6f9469]/20 text-[#9bc993]"
                              >
                                <Check className="h-3 w-3" aria-hidden="true" />
                              </span>
                            ) : (
                              <span className="font-mono-code text-[10px] text-[#82796b]">
                                {viewedCount}/{items.length}
                              </span>
                            )}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
