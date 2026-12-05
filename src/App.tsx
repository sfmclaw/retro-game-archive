import { useCallback, useEffect, useMemo, useState } from 'react';
import { BookOpen, Film, ListVideo, SlidersHorizontal } from 'lucide-react';
import { ChronologyTimeline } from './components/ChronologyTimeline';
import { ClipIndexPanel } from './components/ClipIndexPanel';
import { PlayerStage } from './components/PlayerStage';
import { PlaylistEditor } from './components/PlaylistEditor';
import { useYouTubeStitcher } from './hooks/useYouTubeStitcher';
import type { FlatClipItem, PlaylistData, WatchProgressState } from './types/playlist';
import {
  clearCustomPlaylist,
  loadCustomPlaylist,
  loadWatchProgress,
  saveCustomPlaylist,
  saveWatchProgress,
  validateAndSanitizePlaylist,
} from './utils/storage';

type SidebarTab = 'index' | 'editor';

export function App() {
  const [defaultPlaylist, setDefaultPlaylist] = useState<PlaylistData | null>(null);
  const [playlist, setPlaylist] = useState<PlaylistData | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [selectedYear, setSelectedYear] = useState<number | 'all'>('all');
  const [selectedGenre, setSelectedGenre] = useState<string>('all');
  const [activeFlatIndex, setActiveFlatIndex] = useState<number>(0);
  const [isLooping, setIsLooping] = useState<boolean>(false);
  const [autoAdvance, setAutoAdvance] = useState<boolean>(true);
  const [sidebarTab, setSidebarTab] = useState<SidebarTab>('index');
  const [watchProgress, setWatchProgress] = useState<WatchProgressState>(() => loadWatchProgress());

  // 상대 경로(./data/playlist.json)로 기본 검증 플레이리스트 로드
  useEffect(() => {
    let active = true;
    fetch('./data/playlist.json')
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then((raw) => {
        if (!active) return;
        const { data, error } = validateAndSanitizePlaylist(raw);
        if (error || !data) {
          setLoadError(error ?? '플레이리스트 데이터를 해석하지 못했습니다.');
          return;
        }
        setDefaultPlaylist(data);
        const custom = loadCustomPlaylist();
        setPlaylist(custom ?? data);
      })
      .catch(() => {
        if (active) {
          setLoadError('public/data/playlist.json 파일을 불러오지 못했습니다.');
        }
      });

    return () => {
      active = false;
    };
  }, []);

  const allGames = useMemo(() => playlist?.games ?? [], [playlist]);

  const years = useMemo(
    () => Array.from(new Set(allGames.map((g) => g.year))).sort((a, b) => a - b),
    [allGames],
  );

  const genres = useMemo(
    () => Array.from(new Set(allGames.map((g) => g.genre))),
    [allGames],
  );

  const filteredGames = useMemo(
    () =>
      allGames.filter((g) => {
        if (selectedYear !== 'all' && g.year !== selectedYear) return false;
        if (selectedGenre !== 'all' && g.genre !== selectedGenre) return false;
        return true;
      }),
    [allGames, selectedYear, selectedGenre],
  );

  const flatClips: FlatClipItem[] = useMemo(() => {
    const list: FlatClipItem[] = [];
    filteredGames.forEach((game, gameIndex) => {
      game.clips.forEach((clip, clipIndex) => {
        list.push({
          clipKey: `${game.gameId}::${clipIndex}`,
          flatIndex: list.length,
          gameIndex,
          clipIndex,
          game,
          clip,
          resolvedVideoId: clip.videoId ?? game.videoId,
        });
      });
    });
    return list;
  }, [filteredGames]);

  // 전체 플레이리스트 기준 클립 총합 및 시청 완료 세트
  const totalAllClips = useMemo(
    () => allGames.reduce((sum, g) => sum + g.clips.length, 0),
    [allGames],
  );

  const watchedSet = useMemo(
    () => new Set(watchProgress.watchedClipKeys),
    [watchProgress.watchedClipKeys],
  );

  // 필터 변경으로 인덱스가 범위를 벗어나면 0으로 보정
  const safeActiveIndex =
    flatClips.length > 0 ? Math.min(activeFlatIndex, flatClips.length - 1) : 0;
  const activeItem = flatClips[safeActiveIndex] ?? null;

  const resumeClipItem = useMemo(() => {
    if (!watchProgress.lastClipKey) return null;
    return flatClips.find((fc) => fc.clipKey === watchProgress.lastClipKey) ?? null;
  }, [flatClips, watchProgress.lastClipKey]);

  const markClipWatched = useCallback((clipKey: string) => {
    setWatchProgress((prev) => {
      const nextSet = new Set(prev.watchedClipKeys);
      nextSet.add(clipKey);
      const next: WatchProgressState = {
        watchedClipKeys: Array.from(nextSet),
        lastClipKey: clipKey,
        updatedAt: new Date().toISOString(),
      };
      saveWatchProgress(next);
      return next;
    });
  }, []);

  const toggleClipWatched = useCallback((clipKey: string) => {
    setWatchProgress((prev) => {
      const nextSet = new Set(prev.watchedClipKeys);
      if (nextSet.has(clipKey)) {
        nextSet.delete(clipKey);
      } else {
        nextSet.add(clipKey);
      }
      const next: WatchProgressState = {
        ...prev,
        watchedClipKeys: Array.from(nextSet),
        updatedAt: new Date().toISOString(),
      };
      saveWatchProgress(next);
      return next;
    });
  }, []);

  const handleActiveIndexChange = useCallback(
    (nextIdx: number) => {
      setActiveFlatIndex(nextIdx);
      const item = flatClips[nextIdx];
      if (item) {
        setWatchProgress((prev) => {
          const next: WatchProgressState = {
            ...prev,
            lastClipKey: item.clipKey,
            updatedAt: new Date().toISOString(),
          };
          saveWatchProgress(next);
          return next;
        });
      }
    },
    [flatClips],
  );

  const stitcher = useYouTubeStitcher({
    flatClips,
    activeFlatIndex: safeActiveIndex,
    isLooping,
    autoAdvance,
    onActiveFlatIndexChange: handleActiveIndexChange,
    onClipWatched: markClipWatched,
  });

  const handleSelectGame = (gameId: string) => {
    const firstClipIdx = flatClips.findIndex((fc) => fc.game.gameId === gameId);
    if (firstClipIdx !== -1) {
      stitcher.selectAndPlayClip(firstClipIdx);
    }
  };

  const handleStartBinge = () => {
    if (flatClips.length === 0) return;
    stitcher.startBingeFromIndex(0);
  };

  const handleResumeLastClip = () => {
    if (!resumeClipItem) return;
    stitcher.selectAndPlayClip(resumeClipItem.flatIndex);
  };

  const handleUpdatePlaylist = (next: PlaylistData) => {
    setPlaylist(next);
    saveCustomPlaylist(next);
  };

  const [editorResetVersion, setEditorResetVersion] = useState(0);

  const handleResetDefault = () => {
    if (!defaultPlaylist) return;
    clearCustomPlaylist();
    setPlaylist(defaultPlaylist);
    setSelectedYear('all');
    setSelectedGenre('all');
    setActiveFlatIndex(0);
    setEditorResetVersion((v) => v + 1);
  };

  const handlePlayFromEditor = (gameId: string, clipIndex: number) => {
    setSelectedYear('all');
    setSelectedGenre('all');
    // 필터 초기화 후 다음 렌더에 맞춰 직접 flatIndex 계산
    const allList = playlist?.games ?? [];
    let offset = 0;
    for (const g of allList) {
      if (g.gameId === gameId) {
        stitcher.selectAndPlayClip(offset + clipIndex);
        return;
      }
      offset += g.clips.length;
    }
  };

  return (
    <div className="min-h-screen bg-[#0f0e0c] text-[#efe8dc]">
      {/* 상단 잡지 아카이브 마스트헤드 */}
      <header className="border-b border-[#2d2923] bg-[#141210]/95">
        <div className="mx-auto flex max-w-[1440px] flex-col gap-3 px-4 py-4 sm:px-6 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#82796b]">
              <span className="font-mono-code font-semibold tracking-widest text-[#c94a2f]">
                ISSUE 1996—2003
              </span>
              <span>·</span>
              <span>한국 PC 게임 잡지 아카이브 · 유튜브 가상 짜깁기 극장</span>
            </div>
            <h1 className="font-editorial mt-1.5 text-2xl font-black tracking-tight text-[#efe8dc] sm:text-3xl">
              1996~2003 명작 게임 추억 정주행 아카이브
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs">
            <div className="archive-inset flex items-center gap-2 rounded-md px-3 py-2">
              <Film className="h-3.5 w-3.5 text-[#d49b35]" aria-hidden="true" />
              <span className="text-[#b4aa99]">수록 작품</span>
              <strong className="font-mono-code text-[#efe8dc]">{allGames.length}편</strong>
            </div>
            <div className="archive-inset flex items-center gap-2 rounded-md px-3 py-2">
              <BookOpen className="h-3.5 w-3.5 text-[#6f9469]" aria-hidden="true" />
              <span className="text-[#b4aa99]">시청 완료</span>
              <strong id="header-watched-count" className="font-mono-code text-[#a7cfa0]">
                {watchedSet.size}/{totalAllClips}
              </strong>
            </div>
          </div>
        </div>
      </header>

      <main className="mx-auto flex max-w-[1440px] flex-col gap-5 px-4 py-5 sm:px-6">
        {loadError && (
          <div
            role="alert"
            className="rounded-lg border border-[#c94a2f] bg-[#2a1916] p-4 text-sm text-[#f5b4a6]"
          >
            {loadError}
          </div>
        )}

        {/* 1996→2003 연대기 타임라인 및 연도/장르 필터 (플레이어 상단 외부) */}
        <ChronologyTimeline
          allGames={allGames}
          filteredGames={filteredGames}
          years={years}
          genres={genres}
          selectedYear={selectedYear}
          selectedGenre={selectedGenre}
          activeGameId={activeItem?.game.gameId ?? null}
          watchedClipKeys={watchedSet}
          onSelectYear={(y) => {
            setSelectedYear(y);
            setActiveFlatIndex(0);
          }}
          onSelectGenre={(g) => {
            setSelectedGenre(g);
            setActiveFlatIndex(0);
          }}
          onSelectGame={handleSelectGame}
        />

        {/* 메인 2단 구성: 좌측 상영 극장 + 우측 구간 목차/플레이리스트 편집기 */}
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(520px,1.58fr)_minmax(340px,1fr)] lg:items-start">
          <PlayerStage
            playerContainerRef={stitcher.playerContainerRef}
            initialVideoId={stitcher.initialVideoId}
            activeItem={activeItem}
            totalFilteredClips={flatClips.length}
            lifecycle={stitcher.lifecycle}
            hasStartedSession={stitcher.hasStartedSession}
            isPlayerReady={stitcher.isPlayerReady}
            currentTime={stitcher.currentTime}
            activeVideoId={stitcher.activeVideoId}
            usingFallbackIndex={stitcher.usingFallbackIndex}
            autoplayBlocked={stitcher.autoplayBlocked}
            isLooping={isLooping}
            autoAdvance={autoAdvance}
            isCurrentWatched={activeItem ? watchedSet.has(activeItem.clipKey) : false}
            resumeClipItem={resumeClipItem}
            toasts={stitcher.toasts}
            onStartBinge={handleStartBinge}
            onResumeLastClip={handleResumeLastClip}
            onTogglePlayPause={stitcher.togglePlayPause}
            onPreviousClip={stitcher.playPreviousClip}
            onNextClip={stitcher.playNextClip}
            onToggleLoop={() => setIsLooping((prev) => !prev)}
            onToggleAutoAdvance={() => setAutoAdvance((prev) => !prev)}
            onToggleWatched={() => {
              if (activeItem) toggleClipWatched(activeItem.clipKey);
            }}
            onSeekWithinClip={stitcher.seekWithinActiveClip}
            onRetryUnmuted={stitcher.retryUnmutedPlayback}
            onDismissToast={stitcher.dismissToast}
          />

          {/* 우측 사이드바: 게임별 구간 목차 & 인라인 플레이리스트 편집기 */}
          <aside
            aria-label="게임별 구간 목차 및 플레이리스트 편집기"
            className="archive-sheet rounded-lg p-4"
          >
            <div className="mb-3.5 grid grid-cols-2 gap-1.5 rounded-md bg-[#13110f] p-1">
              <button
                id="tab-clip-index"
                type="button"
                onClick={() => setSidebarTab('index')}
                className={`inline-flex items-center justify-center gap-1.5 rounded py-2 text-xs font-semibold transition-colors ${
                  sidebarTab === 'index'
                    ? 'bg-[#26221c] text-[#efe8dc] shadow-sm'
                    : 'text-[#82796b] hover:text-[#cfc6b7]'
                }`}
              >
                <ListVideo className="h-3.5 w-3.5 text-[#d49b35]" aria-hidden="true" />
                게임별 구간 목차
              </button>
              <button
                id="tab-playlist-editor"
                type="button"
                onClick={() => setSidebarTab('editor')}
                className={`inline-flex items-center justify-center gap-1.5 rounded py-2 text-xs font-semibold transition-colors ${
                  sidebarTab === 'editor'
                    ? 'bg-[#26221c] text-[#efe8dc] shadow-sm'
                    : 'text-[#82796b] hover:text-[#cfc6b7]'
                }`}
              >
                <SlidersHorizontal className="h-3.5 w-3.5 text-[#c94a2f]" aria-hidden="true" />
                플레이리스트 편집기
              </button>
            </div>

            {sidebarTab === 'index' ? (
              <ClipIndexPanel
                filteredGames={filteredGames}
                flatClips={flatClips}
                activeClipKey={activeItem?.clipKey ?? null}
                watchedClipKeys={watchedSet}
                resumeClipItem={resumeClipItem}
                onSelectClip={stitcher.selectAndPlayClip}
                onToggleClipWatched={toggleClipWatched}
                onResumeLastClip={handleResumeLastClip}
              />
            ) : playlist ? (
              <PlaylistEditor
                key={editorResetVersion}
                playlist={playlist}
                activeGameId={activeItem?.game.gameId ?? null}
                onUpdatePlaylist={handleUpdatePlaylist}
                onResetDefault={handleResetDefault}
                onPlayGameClip={handlePlayFromEditor}
              />
            ) : null}
          </aside>
        </div>
      </main>

      <footer className="mt-8 border-t border-[#26221d] bg-[#12100e] py-5">
        <div className="mx-auto flex max-w-[1440px] flex-col gap-2 px-4 text-xs text-[#82796b] sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <p>
            1996~2003 명작 PC 게임 유튜브 가상 짜깁기(Virtual Stitching) 아카이브 · 원작 공개 영상만 임베드 재생합니다.
          </p>
          <p className="font-mono-code">
            YouTube IFrame Player API 정책 준수 · 오버레이 0% · API 통계 미저장
          </p>
        </div>
      </footer>
    </div>
  );
}

export default App;
