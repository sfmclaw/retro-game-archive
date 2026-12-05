import { Check, CheckCircle2, Clock, History, Play } from 'lucide-react';
import type { FlatClipItem, GameEntry, SceneType } from '../types/playlist';
import { formatTime } from '../utils/time';

interface ClipIndexPanelProps {
  filteredGames: GameEntry[];
  flatClips: FlatClipItem[];
  activeClipKey: string | null;
  watchedClipKeys: Set<string>;
  resumeClipItem: FlatClipItem | null;
  onSelectClip: (flatIndex: number) => void;
  onToggleClipWatched: (clipKey: string) => void;
  onResumeLastClip: () => void;
}

function getSceneTagTone(sceneType: SceneType): string {
  switch (sceneType) {
    case '오프닝':
      return 'text-[#9bc0dc] bg-[#6d8fa8]/15';
    case '명장면':
      return 'text-[#e8ba62] bg-[#d49b35]/15';
    case '보스전':
      return 'text-[#ef836b] bg-[#c94a2f]/15';
    case '엔딩':
      return 'text-[#9bc494] bg-[#6f9469]/15';
  }
}

/**
 * 게임별 구간 목차 및 시청 완료/이어보기 사이드 패널.
 * 모든 목차 탐색과 완료 체크 UI는 플레이어 바깥(우측 사이드바)에 배치됩니다.
 */
export function ClipIndexPanel({
  filteredGames,
  flatClips,
  activeClipKey,
  watchedClipKeys,
  resumeClipItem,
  onSelectClip,
  onToggleClipWatched,
  onResumeLastClip,
}: ClipIndexPanelProps) {
  const flatIndexByKey = new Map<string, number>();
  for (const fc of flatClips) {
    flatIndexByKey.set(fc.clipKey, fc.flatIndex);
  }

  return (
    <div className="flex flex-col gap-3">
      {/* 이어보기 안내 카드 */}
      {resumeClipItem && resumeClipItem.clipKey !== activeClipKey && (
        <div className="archive-inset flex items-center justify-between gap-3 rounded-md p-3">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#d49b35]">
              <History className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>최근 시청 위치 저장됨</span>
            </div>
            <p className="mt-0.5 truncate text-xs text-[#efe8dc]">
              {resumeClipItem.game.title} · {resumeClipItem.clip.clipTitle}
            </p>
          </div>
          <button
            id="sidebar-resume-btn"
            type="button"
            onClick={onResumeLastClip}
            className="shrink-0 rounded bg-[#d49b35] px-2.5 py-1.5 text-[11px] font-bold text-[#141210] transition-colors hover:bg-[#e5ad48]"
          >
            이어보기
          </button>
        </div>
      )}

      {/* 게임별 구간 목차 목록 */}
      <div className="archive-scroll flex max-h-[680px] flex-col gap-3 overflow-y-auto pr-1">
        {filteredGames.map((game) => {
          const watchedInGame = game.clips.filter((_, idx) =>
            watchedClipKeys.has(`${game.gameId}::${idx}`),
          ).length;
          const isActiveGame = game.clips.some((_, idx) => `${game.gameId}::${idx}` === activeClipKey);

          return (
            <div
              key={game.gameId}
              className={`rounded-md border transition-colors ${
                isActiveGame
                  ? 'border-[#c94a2f]/60 bg-[#1d1915]'
                  : 'border-[#2d2923] bg-[#161411]'
              }`}
            >
              <div className="flex items-center justify-between gap-2 border-b border-[#2a2620] px-3.5 py-2.5">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-mono-code text-[11px] font-semibold text-[#d49b35]">
                      {game.year}
                    </span>
                    <span className="truncate text-sm font-bold text-[#efe8dc]">{game.title}</span>
                  </div>
                  <div className="mt-0.5 text-[11px] text-[#82796b]">
                    {game.platform} · {game.genre}
                  </div>
                </div>
                <span className="font-mono-code shrink-0 text-[11px] text-[#82796b]">
                  {watchedInGame}/{game.clips.length}
                </span>
              </div>

              <ul className="divide-y divide-[#24211c]">
                {game.clips.map((clip, clipIdx) => {
                  const clipKey = `${game.gameId}::${clipIdx}`;
                  const flatIndex = flatIndexByKey.get(clipKey) ?? 0;
                  const isCurrent = clipKey === activeClipKey;
                  const isWatched = watchedClipKeys.has(clipKey);
                  const dur = Math.max(1, clip.endSeconds - clip.startSeconds);

                  return (
                    <li
                      key={clipKey}
                      className={`flex items-start gap-2 px-3 py-2.5 transition-colors ${
                        isCurrent ? 'bg-[#2a1f1a]' : 'hover:bg-[#1e1b17]'
                      }`}
                    >
                      <button
                        type="button"
                        aria-label={`${game.title} ${clip.clipTitle} 시청 완료 전환`}
                        onClick={() => onToggleClipWatched(clipKey)}
                        className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded border transition-colors ${
                          isWatched
                            ? 'border-[#6f9469] bg-[#6f9469]/20 text-[#9bc494]'
                            : 'border-[#3d372e] text-transparent hover:border-[#82796b]'
                        }`}
                      >
                        <Check className="h-3 w-3" aria-hidden="true" />
                      </button>

                      <button
                        id={`clip-item-${game.gameId}-${clipIdx}`}
                        type="button"
                        onClick={() => onSelectClip(flatIndex)}
                        className="min-w-0 flex-1 text-left"
                      >
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${getSceneTagTone(
                              clip.sceneType,
                            )}`}
                          >
                            {clip.sceneType}
                          </span>
                          <span className="font-mono-code inline-flex items-center gap-1 text-[10px] text-[#82796b]">
                            <Clock className="h-2.5 w-2.5" aria-hidden="true" />
                            {formatTime(clip.startSeconds)}~{formatTime(clip.endSeconds)} ({formatTime(dur)})
                          </span>
                        </div>
                        <div
                          className={`mt-1 line-clamp-2 text-xs leading-5 ${
                            isCurrent ? 'font-semibold text-[#efe8dc]' : 'text-[#cfc6b7]'
                          }`}
                        >
                          {clip.clipTitle}
                        </div>
                      </button>

                      <button
                        type="button"
                        aria-label={`${clip.clipTitle} 바로 재생`}
                        onClick={() => onSelectClip(flatIndex)}
                        className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded transition-colors ${
                          isCurrent
                            ? 'bg-[#c94a2f] text-[#efe8dc]'
                            : 'bg-[#221f1a] text-[#82796b] hover:bg-[#312c24] hover:text-[#efe8dc]'
                        }`}
                      >
                        {isCurrent ? (
                          <Play className="h-3 w-3 fill-current" aria-hidden="true" />
                        ) : isWatched ? (
                          <CheckCircle2 className="h-3 w-3 text-[#6f9469]" aria-hidden="true" />
                        ) : (
                          <Play className="h-3 w-3" aria-hidden="true" />
                        )}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          );
        })}
      </div>
    </div>
  );
}
