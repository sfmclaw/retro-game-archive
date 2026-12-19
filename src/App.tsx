import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  Camera,
  Film,
  LayoutGrid,
  List,
  SlidersHorizontal,
  Star,
} from 'lucide-react';
import { ArchiveEditor } from './components/ArchiveEditor';
import { ChronologyTimeline } from './components/ChronologyTimeline';
import { GalleryGridView } from './components/GalleryGridView';
import { LightboxModal } from './components/LightboxModal';
import { MobileDockBar } from './components/MobileDockBar';
import { SceneIndexPanel } from './components/SceneIndexPanel';
import { ScreenshotStage } from './components/ScreenshotStage';
import { useArchiveTheater } from './hooks/useArchiveTheater';
import type {
  ArchiveData,
  ArchiveUserState,
  FlatFrameItem,
  SceneType,
  SlideshowIntervalSec,
  ViewMode,
} from './types/archive';
import {
  clearCustomArchive,
  loadCustomArchive,
  loadUserState,
  saveCustomArchive,
  saveUserState,
  validateAndSanitizeArchive,
} from './utils/archiveStorage';

type SidebarTab = 'index' | 'editor';

export function App() {
  const [defaultArchive, setDefaultArchive] = useState<ArchiveData | null>(null);
  const [archive, setArchive] = useState<ArchiveData | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [viewMode, setViewMode] = useState<ViewMode>('theater');
  const [selectedYear, setSelectedYear] = useState<number | 'all'>('all');
  const [selectedGenre, setSelectedGenre] = useState<string>('all');
  const [selectedSceneType, setSelectedSceneType] = useState<SceneType | 'all'>('all');
  const [favoritesOnly, setFavoritesOnly] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>('');

  const [activeFlatIndex, setActiveFlatIndex] = useState<number>(0);
  const [loopCurrentGame, setLoopCurrentGame] = useState<boolean>(false);
  const [isLightboxOpen, setIsLightboxOpen] = useState<boolean>(false);
  const [sidebarTab, setSidebarTab] = useState<SidebarTab>('index');
  const [editorResetVersion, setEditorResetVersion] = useState<number>(0);

  const [userState, setUserState] = useState<ArchiveUserState>(() => loadUserState());

  // 상대 경로(./data/archive.json)로 시각 검증 완료된 원작 스크린샷 아카이브 로드
  useEffect(() => {
    let mounted = true;
    fetch('./data/archive.json')
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then((raw) => {
        if (!mounted) return;
        const { data, error } = validateAndSanitizeArchive(raw);
        if (error || !data) {
          setLoadError(error ?? '아카이브 데이터를 해석하지 못했습니다.');
          return;
        }
        setDefaultArchive(data);
        const custom = loadCustomArchive();
        setArchive(custom ?? data);
      })
      .catch(() => {
        if (mounted) {
          setLoadError('public/data/archive.json 파일을 불러오지 못했습니다.');
        }
      });

    return () => {
      mounted = false;
    };
  }, []);

  const allGames = useMemo(() => archive?.games ?? [], [archive]);

  const years = useMemo(
    () => Array.from(new Set(allGames.map((g) => g.year))).sort((a, b) => a - b),
    [allGames],
  );

  const genres = useMemo(() => Array.from(new Set(allGames.map((g) => g.genre))), [allGames]);

  const viewedSet = useMemo(
    () => new Set(userState.viewedFrameKeys),
    [userState.viewedFrameKeys],
  );

  const favoriteSet = useMemo(
    () => new Set(userState.favoriteFrameKeys),
    [userState.favoriteFrameKeys],
  );

  // 전체 아카이브 프레임 총합
  const totalAllFrames = useMemo(
    () =>
      allGames.reduce(
        (sum, g) => sum + g.scenes.reduce((scSum, sc) => scSum + sc.frames.length, 0),
        0,
      ),
    [allGames],
  );

  // 연도·장르·장면 유형·검색어·스크랩북 조건에 맞는 1차원 정주행 프레임 시퀀스 생성
  const { filteredGames, flatFrames } = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    const matchedGames = [];
    const list: FlatFrameItem[] = [];

    for (let gIdx = 0; gIdx < allGames.length; gIdx += 1) {
      const game = allGames[gIdx];
      if (selectedYear !== 'all' && game.year !== selectedYear) continue;
      if (selectedGenre !== 'all' && game.genre !== selectedGenre) continue;

      const gameMatchesQuery =
        !query ||
        game.title.toLowerCase().includes(query) ||
        (game.originalTitle?.toLowerCase().includes(query) ?? false) ||
        game.genre.toLowerCase().includes(query) ||
        String(game.year).includes(query) ||
        game.dossier.developer.toLowerCase().includes(query) ||
        game.dossier.keywords.some((kw) => kw.toLowerCase().includes(query));

      const gameFramesTemp: Array<{
        sceneIndex: number;
        frameIndexInScene: number;
        scene: (typeof game.scenes)[number];
        frame: (typeof game.scenes)[number]['frames'][number];
      }> = [];

      game.scenes.forEach((scene, sIdx) => {
        if (selectedSceneType !== 'all' && scene.sceneType !== selectedSceneType) return;
        const sceneMatchesQuery =
          gameMatchesQuery ||
          scene.sceneTitle.toLowerCase().includes(query) ||
          scene.nostalgiaNote.toLowerCase().includes(query) ||
          scene.sceneType.includes(query);

        scene.frames.forEach((frame, fIdx) => {
          const frameKey = `${game.gameId}::${scene.sceneId}::${frame.id}`;
          if (favoritesOnly && !favoriteSet.has(frameKey)) return;
          const frameMatchesQuery =
            sceneMatchesQuery ||
            frame.caption.toLowerCase().includes(query) ||
            (frame.momentTag?.toLowerCase().includes(query) ?? false);
          if (!frameMatchesQuery) return;

          gameFramesTemp.push({
            sceneIndex: sIdx,
            frameIndexInScene: fIdx,
            scene,
            frame,
          });
        });
      });

      if (gameFramesTemp.length > 0) {
        const gamePosition = matchedGames.length;
        matchedGames.push(game);
        const totalInGame = gameFramesTemp.length;
        gameFramesTemp.forEach((entry, idxInGame) => {
          list.push({
            frameKey: `${game.gameId}::${entry.scene.sceneId}::${entry.frame.id}`,
            sceneKey: `${game.gameId}::${entry.scene.sceneId}`,
            flatIndex: list.length,
            gameIndex: gamePosition,
            sceneIndex: entry.sceneIndex,
            frameIndexInScene: entry.frameIndexInScene,
            frameIndexInGame: idxInGame,
            totalFramesInGame: totalInGame,
            game,
            scene: entry.scene,
            frame: entry.frame,
          });
        });
      }
    }

    return { filteredGames: matchedGames, flatFrames: list };
  }, [
    allGames,
    selectedYear,
    selectedGenre,
    selectedSceneType,
    favoritesOnly,
    favoriteSet,
    searchQuery,
  ]);

  const safeActiveIndex =
    flatFrames.length > 0 ? Math.min(activeFlatIndex, flatFrames.length - 1) : 0;
  const activeItem = flatFrames[safeActiveIndex] ?? null;

  const currentGameFrames = useMemo(() => {
    if (!activeItem) return [];
    return flatFrames.filter((f) => f.game.gameId === activeItem.game.gameId);
  }, [activeItem, flatFrames]);

  const resumeItem = useMemo(() => {
    if (!userState.lastFrameKey) return null;
    return flatFrames.find((f) => f.frameKey === userState.lastFrameKey) ?? null;
  }, [flatFrames, userState.lastFrameKey]);

  const persistState = useCallback((updater: (prev: ArchiveUserState) => ArchiveUserState) => {
    setUserState((prev) => {
      const next = updater(prev);
      saveUserState(next);
      return next;
    });
  }, []);

  const markFrameViewed = useCallback(
    (frameKey: string) => {
      persistState((prev) => {
        const nextViewed = new Set(prev.viewedFrameKeys);
        nextViewed.add(frameKey);
        return {
          ...prev,
          viewedFrameKeys: Array.from(nextViewed),
          lastFrameKey: frameKey,
          updatedAt: new Date().toISOString(),
        };
      });
    },
    [persistState],
  );

  const toggleFavorite = useCallback(
    (frameKey: string) => {
      persistState((prev) => {
        const nextFav = new Set(prev.favoriteFrameKeys);
        if (nextFav.has(frameKey)) nextFav.delete(frameKey);
        else nextFav.add(frameKey);
        return {
          ...prev,
          favoriteFrameKeys: Array.from(nextFav),
          updatedAt: new Date().toISOString(),
        };
      });
    },
    [persistState],
  );

  const toggleFavoriteCurrent = useCallback(() => {
    if (activeItem) toggleFavorite(activeItem.frameKey);
  }, [activeItem, toggleFavorite]);

  const toggleCrt = useCallback(() => {
    persistState((prev) => ({
      ...prev,
      crtScanlines: !prev.crtScanlines,
      updatedAt: new Date().toISOString(),
    }));
  }, [persistState]);

  const togglePixelCrisp = useCallback(() => {
    persistState((prev) => ({
      ...prev,
      pixelCrisp: !prev.pixelCrisp,
      updatedAt: new Date().toISOString(),
    }));
  }, [persistState]);

  const changeSlideshowSeconds = useCallback(
    (sec: SlideshowIntervalSec) => {
      persistState((prev) => ({
        ...prev,
        slideshowSeconds: sec,
        updatedAt: new Date().toISOString(),
      }));
    },
    [persistState],
  );

  const handleActiveIndexChange = useCallback(
    (nextIndex: number) => {
      setActiveFlatIndex(nextIndex);
      const target = flatFrames[nextIndex];
      if (target) {
        persistState((prev) => ({
          ...prev,
          lastFrameKey: target.frameKey,
          updatedAt: new Date().toISOString(),
        }));
      }
    },
    [flatFrames, persistState],
  );

  const theater = useArchiveTheater({
    flatFrames,
    activeFlatIndex: safeActiveIndex,
    slideshowSeconds: userState.slideshowSeconds,
    loopCurrentGame,
    isLightboxOpen,
    onActiveFlatIndexChange: handleActiveIndexChange,
    onFrameViewed: markFrameViewed,
    onToggleLightbox: () => setIsLightboxOpen((prev) => !prev),
    onCloseLightbox: () => setIsLightboxOpen(false),
    onToggleCrt: toggleCrt,
    onToggleFavoriteCurrent: toggleFavoriteCurrent,
  });

  const handleResetFilters = () => {
    setSelectedYear('all');
    setSelectedGenre('all');
    setSelectedSceneType('all');
    setFavoritesOnly(false);
    setSearchQuery('');
    setActiveFlatIndex(0);
  };

  const handleSelectGame = (gameId: string) => {
    const idx = flatFrames.findIndex((f) => f.game.gameId === gameId);
    if (idx !== -1) {
      theater.goToFrame(idx);
      setViewMode('theater');
    }
  };

  const handleSelectInTheater = (flatIndex: number) => {
    theater.goToFrame(flatIndex);
    setViewMode('theater');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenInLightbox = (flatIndex: number) => {
    theater.goToFrame(flatIndex);
    setIsLightboxOpen(true);
  };

  const handleUpdateArchive = (next: ArchiveData) => {
    setArchive(next);
    const saved = saveCustomArchive(next);
    if (!saved) {
      theater.pushToast('warn', '브라우저 저장 공간이 부족해 현재 세션에만 반영되었습니다.');
    }
  };

  const handleResetDefaultArchive = () => {
    if (!defaultArchive) return;
    clearCustomArchive();
    setArchive(defaultArchive);
    handleResetFilters();
    setEditorResetVersion((v) => v + 1);
  };

  const handleJumpToGameScene = (gameId: string, sceneId: string) => {
    handleResetFilters();
    const targetList = archive?.games ?? [];
    let offset = 0;
    for (const g of targetList) {
      for (const sc of g.scenes) {
        if (g.gameId === gameId && sc.sceneId === sceneId) {
          setActiveFlatIndex(offset);
          setViewMode('theater');
          return;
        }
        offset += sc.frames.length;
      }
    }
  };

  return (
    <div className="min-h-screen bg-[#0f0e0c] pb-20 text-[#efe8dc] md:pb-0">
      {/* 상단 잡지 아카이브 마스트헤드 (모바일 컴팩트 / 데스크톱 에디토리얼) */}
      <header className="border-b border-[#2d2923] bg-[#141210]/95">
        <div className="mx-auto flex max-w-[1440px] flex-col gap-2.5 px-3.5 py-3 sm:px-6 sm:py-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[#82796b]">
              <span className="font-mono-code font-semibold tracking-widest text-[#c94a2f]">
                ISSUE 1996—2003
              </span>
              <span>·</span>
              <span>한국 PC 게임 잡지 화보 아카이브</span>
            </div>
            <h1 className="font-editorial mt-1 break-keep text-xl font-black tracking-tight text-[#efe8dc] sm:text-2xl lg:text-3xl">
              1996~2003 명작 게임 원작 스크린샷 화보집
            </h1>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 sm:justify-start">
            {/* 감상 모드 전환: 화보 정주행 극장 vs 전체 화보 갤러리 */}
            <div
              role="tablist"
              aria-label="감상 모드 선택"
              className="inline-flex rounded-md border border-[#322d26] bg-[#1b1915] p-0.5 text-xs"
            >
              <button
                id="mode-theater"
                role="tab"
                aria-selected={viewMode === 'theater'}
                type="button"
                onClick={() => setViewMode('theater')}
                className={`inline-flex items-center gap-1.5 rounded px-3 py-1.5 font-semibold transition-colors ${
                  viewMode === 'theater'
                    ? 'bg-[#c94a2f] text-white'
                    : 'text-[#b4aa99] hover:text-[#efe8dc]'
                }`}
              >
                <Film className="h-3.5 w-3.5" aria-hidden="true" />
                <span>정주행 극장</span>
              </button>
              <button
                id="mode-gallery"
                role="tab"
                aria-selected={viewMode === 'gallery'}
                type="button"
                onClick={() => {
                  theater.stopSlideshow();
                  setViewMode('gallery');
                }}
                className={`inline-flex items-center gap-1.5 rounded px-3 py-1.5 font-semibold transition-colors ${
                  viewMode === 'gallery'
                    ? 'bg-[#c94a2f] text-white'
                    : 'text-[#b4aa99] hover:text-[#efe8dc]'
                }`}
              >
                <LayoutGrid className="h-3.5 w-3.5" aria-hidden="true" />
                <span>전체 화보 ({flatFrames.length})</span>
              </button>
            </div>

            {/* 감상 통계 뱃지 */}
            <div className="hidden items-center gap-2 text-xs sm:flex">
              <div className="archive-inset flex items-center gap-1.5 rounded-md px-2.5 py-1.5">
                <Camera className="h-3.5 w-3.5 text-[#d49b35]" aria-hidden="true" />
                <span className="text-[#b4aa99]">원작 화보</span>
                <strong className="font-mono-code text-[#efe8dc]">
                  {allGames.length}편 · {totalAllFrames}장
                </strong>
              </div>
              <div className="archive-inset flex items-center gap-1.5 rounded-md px-2.5 py-1.5">
                <BookOpen className="h-3.5 w-3.5 text-[#6f9469]" aria-hidden="true" />
                <span className="text-[#b4aa99]">감상</span>
                <strong id="header-viewed-count" className="font-mono-code text-[#a7cfa0]">
                  {viewedSet.size}/{totalAllFrames}
                </strong>
              </div>
              <div className="archive-inset flex items-center gap-1.5 rounded-md px-2.5 py-1.5">
                <Star className="h-3.5 w-3.5 text-[#f3ca78]" fill="currentColor" aria-hidden="true" />
                <strong id="header-fav-count" className="font-mono-code text-[#f3ca78]">
                  {favoriteSet.size}
                </strong>
              </div>
            </div>
          </div>
        </div>
      </header>

      <main className="mx-auto flex max-w-[1440px] flex-col gap-4 px-3.5 py-3.5 sm:px-6 sm:py-5">
        {loadError && (
          <div
            role="alert"
            className="rounded-lg border border-[#c94a2f] bg-[#2a1916] p-4 text-sm text-[#f5b4a6]"
          >
            {loadError}
          </div>
        )}

        {/* 1996→2003 연대기 타임라인 및 접이식 필터·검색 바 */}
        <ChronologyTimeline
          allGames={allGames}
          filteredGames={filteredGames}
          years={years}
          genres={genres}
          selectedYear={selectedYear}
          selectedGenre={selectedGenre}
          selectedSceneType={selectedSceneType}
          favoritesOnly={favoritesOnly}
          favoriteCount={favoriteSet.size}
          searchQuery={searchQuery}
          activeGameId={activeItem?.game.gameId ?? null}
          viewedFrameKeys={viewedSet}
          onSelectYear={(y) => {
            setSelectedYear(y);
            setActiveFlatIndex(0);
          }}
          onSelectGenre={(g) => {
            setSelectedGenre(g);
            setActiveFlatIndex(0);
          }}
          onSelectSceneType={(st) => {
            setSelectedSceneType(st);
            setActiveFlatIndex(0);
          }}
          onToggleFavoritesOnly={() => {
            setFavoritesOnly((prev) => !prev);
            setActiveFlatIndex(0);
          }}
          onChangeSearchQuery={(q) => {
            setSearchQuery(q);
            setActiveFlatIndex(0);
          }}
          onResetFilters={handleResetFilters}
          onSelectGame={handleSelectGame}
        />

        {/* 메인 콘텐츠 영역 */}
        {viewMode === 'gallery' ? (
          <GalleryGridView
            key={`${selectedYear}-${selectedGenre}-${selectedSceneType}-${favoritesOnly}-${searchQuery}`}
            flatFrames={flatFrames}
            activeFrameKey={activeItem?.frameKey ?? null}
            viewedFrameKeys={viewedSet}
            favoriteFrameKeys={favoriteSet}
            onSelectInTheater={handleSelectInTheater}
            onOpenInLightbox={handleOpenInLightbox}
            onToggleFavorite={toggleFavorite}
            onResetFilters={handleResetFilters}
          />
        ) : (
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(520px,1.62fr)_minmax(340px,1fr)] lg:items-start">
            <ScreenshotStage
              activeItem={activeItem}
              currentGameFrames={currentGameFrames}
              totalFilteredFrames={flatFrames.length}
              isSlideshowPlaying={theater.isSlideshowPlaying}
              slideshowProgress={theater.slideshowProgress}
              slideshowSeconds={userState.slideshowSeconds}
              loopCurrentGame={loopCurrentGame}
              crtScanlines={userState.crtScanlines}
              pixelCrisp={userState.pixelCrisp}
              viewedFrameKeys={viewedSet}
              favoriteFrameKeys={favoriteSet}
              resumeItem={resumeItem}
              toasts={theater.toasts}
              onStartBinge={theater.startBingeFromBeginning}
              onResumeLastFrame={() => {
                if (resumeItem) theater.goToFrame(resumeItem.flatIndex);
              }}
              onToggleSlideshow={theater.toggleSlideshow}
              onChangeSlideshowSeconds={changeSlideshowSeconds}
              onPrevFrame={theater.goPrev}
              onNextFrame={theater.goNext}
              onPrevGame={theater.goPrevGame}
              onNextGame={theater.goNextGame}
              onSelectFrame={(idx) => theater.goToFrame(idx)}
              onToggleLoopGame={() => setLoopCurrentGame((prev) => !prev)}
              onToggleCrt={toggleCrt}
              onTogglePixelCrisp={togglePixelCrisp}
              onToggleFavorite={toggleFavorite}
              onOpenLightbox={() => setIsLightboxOpen(true)}
              onDismissToast={theater.dismissToast}
            />

            {/* 우측 사이드바: 작품별 장면 목차 & 인라인 스크린샷 아카이브 편집기 */}
            <aside
              aria-label="작품별 장면 목차 및 아카이브 편집기"
              className="archive-sheet rounded-lg p-3.5 sm:p-4"
            >
              <div className="mb-3.5 grid grid-cols-2 gap-1.5 rounded-md bg-[#13110f] p-1">
                <button
                  id="tab-scene-index"
                  type="button"
                  onClick={() => setSidebarTab('index')}
                  className={`inline-flex items-center justify-center gap-1.5 rounded py-2 text-xs font-semibold transition-colors ${
                    sidebarTab === 'index'
                      ? 'bg-[#26221c] text-[#efe8dc] shadow-sm'
                      : 'text-[#82796b] hover:text-[#cfc6b7]'
                  }`}
                >
                  <List className="h-3.5 w-3.5 text-[#d49b35]" aria-hidden="true" />
                  작품별 장면 목차
                </button>
                <button
                  id="tab-archive-editor"
                  type="button"
                  onClick={() => setSidebarTab('editor')}
                  className={`inline-flex items-center justify-center gap-1.5 rounded py-2 text-xs font-semibold transition-colors ${
                    sidebarTab === 'editor'
                      ? 'bg-[#26221c] text-[#efe8dc] shadow-sm'
                      : 'text-[#82796b] hover:text-[#cfc6b7]'
                  }`}
                >
                  <SlidersHorizontal className="h-3.5 w-3.5 text-[#c94a2f]" aria-hidden="true" />
                  아카이브 편집기
                </button>
              </div>

              {sidebarTab === 'index' ? (
                <SceneIndexPanel
                  filteredGames={filteredGames}
                  flatFrames={flatFrames}
                  activeFrameKey={activeItem?.frameKey ?? null}
                  viewedFrameKeys={viewedSet}
                  favoriteFrameKeys={favoriteSet}
                  resumeItem={resumeItem}
                  onSelectFrame={(idx) => theater.goToFrame(idx)}
                  onResumeLastFrame={() => {
                    if (resumeItem) theater.goToFrame(resumeItem.flatIndex);
                  }}
                />
              ) : archive ? (
                <ArchiveEditor
                  key={editorResetVersion}
                  archive={archive}
                  activeGameId={activeItem?.game.gameId ?? null}
                  onUpdateArchive={handleUpdateArchive}
                  onResetDefault={handleResetDefaultArchive}
                  onJumpToGameScene={handleJumpToGameScene}
                />
              ) : null}
            </aside>
          </div>
        )}
      </main>

      <footer className="mt-8 border-t border-[#26221d] bg-[#12100e] py-5">
        <div className="mx-auto flex max-w-[1440px] flex-col gap-2 px-4 text-xs text-[#82796b] sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <p>
            1996~2003 명작 PC 게임 원작 스크린샷 화보 아카이브 · 외부 영상 버퍼링 없이 원작 오리지널 화면만 엄선해 제공합니다.
          </p>
          <p className="font-mono-code">
            로컬 WebP 정적 호스팅 · 원본 4:3 비율 보존 · 모바일/데스크톱 최적화
          </p>
        </div>
      </footer>

      {/* 아이폰 크롬 등 모바일 하단 엄지 컨트롤 바 */}
      {viewMode === 'theater' && activeItem && !isLightboxOpen && (
        <MobileDockBar
          isSlideshowPlaying={theater.isSlideshowPlaying}
          isFavorite={favoriteSet.has(activeItem.frameKey)}
          currentNumber={activeItem.flatIndex + 1}
          totalCount={flatFrames.length}
          onPrev={theater.goPrev}
          onNext={theater.goNext}
          onToggleSlideshow={theater.toggleSlideshow}
          onOpenLightbox={() => setIsLightboxOpen(true)}
          onToggleFavorite={() => toggleFavorite(activeItem.frameKey)}
        />
      )}

      {/* 원탭 전체화면 확대 라이트박스 */}
      {isLightboxOpen && activeItem && (
        <LightboxModal
          item={activeItem}
          totalFilteredFrames={flatFrames.length}
          isSlideshowPlaying={theater.isSlideshowPlaying}
          isFavorite={favoriteSet.has(activeItem.frameKey)}
          crtScanlines={userState.crtScanlines}
          pixelCrisp={userState.pixelCrisp}
          onClose={() => setIsLightboxOpen(false)}
          onPrev={theater.goPrev}
          onNext={theater.goNext}
          onToggleSlideshow={theater.toggleSlideshow}
          onToggleFavorite={() => toggleFavorite(activeItem.frameKey)}
          onToggleCrt={toggleCrt}
        />
      )}
    </div>
  );
}

export default App;
