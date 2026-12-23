import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BookMarked,
  BookOpen,
  BookOpenText,
  Camera,
  Film,
  Keyboard,
  LayoutGrid,
  List,
  SlidersHorizontal,
  Star,
  X,
} from 'lucide-react';
import { ArchiveEditor } from './components/ArchiveEditor';
import { ChronologyTimeline } from './components/ChronologyTimeline';
import { GalleryGridView } from './components/GalleryGridView';
import { LightboxModal } from './components/LightboxModal';
import { MagazineStoryView } from './components/MagazineStoryView';
import { MobileDockBar } from './components/MobileDockBar';
import { SceneIndexPanel } from './components/SceneIndexPanel';
import { ScreenshotStage } from './components/ScreenshotStage';
import { StrategyHandbookView } from './components/StrategyHandbookView';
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
import {
  buildArchiveHash,
  buildShareUrl,
  parseArchiveHash,
  shareOrCopyLink,
} from './utils/deepLink';
import {
  getGameNicknames,
  getMacroGenre,
  matchesCurationTheme,
  textMatchesQuery,
  type CurationThemeId,
} from './utils/genreCatalog';

type SidebarTab = 'index' | 'editor';

const SHORTCUT_ITEMS: Array<{ key: string; desc: string }> = [
  { key: '← / →', desc: '이전 / 다음 원작 스크린샷 전환' },
  { key: '↑ / ↓', desc: '이전 / 다음 명작 게임으로 이동' },
  { key: '1 ~ 4', desc: '현재 작품의 1막(오프닝)~4막(엔딩) 즉시 점프' },
  { key: 'R', desc: '랜덤 명작 소환 (아직 안 본 작품 우선)' },
  { key: 'Space', desc: '자동 화보 정주행 시작 / 일시정지' },
  { key: 'M', desc: '감상 모드 순환 (정주행 극장 · 잡지 특집호 · 도감 · 부록 공략집)' },
  { key: 'F', desc: '전체화면 확대 라이트박스 열기 / 닫기' },
  { key: 'C / P', desc: 'CRT 브라운관 스캔라인 / 2D 도트 선명화 토글' },
  { key: 'S', desc: '현재 장면을 내 추억 스크랩북에 저장 / 해제' },
  { key: 'Esc', desc: '전체화면 · 모바일 목차 · 단축키 창 닫기' },
];

export function App() {
  const [defaultArchive, setDefaultArchive] = useState<ArchiveData | null>(null);
  const [archive, setArchive] = useState<ArchiveData | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [viewMode, setViewMode] = useState<ViewMode>(() => {
    if (typeof window === 'undefined') return 'theater';
    return parseArchiveHash(window.location.hash).mode ?? 'theater';
  });
  const [selectedYear, setSelectedYear] = useState<number | 'all'>('all');
  const [selectedGenre, setSelectedGenre] = useState<string>('all');
  const [selectedTheme, setSelectedTheme] = useState<CurationThemeId>('all');
  const [selectedSceneType, setSelectedSceneType] = useState<SceneType | 'all'>('all');
  const [favoritesOnly, setFavoritesOnly] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>('');

  const [activeFlatIndex, setActiveFlatIndex] = useState<number>(0);
  const [loopCurrentGame, setLoopCurrentGame] = useState<boolean>(false);
  const [isLightboxOpen, setIsLightboxOpen] = useState<boolean>(false);
  const [isMobileIndexOpen, setIsMobileIndexOpen] = useState<boolean>(false);
  const [isShortcutHelpOpen, setIsShortcutHelpOpen] = useState<boolean>(false);
  const [sidebarTab, setSidebarTab] = useState<SidebarTab>('index');
  const [editorResetVersion, setEditorResetVersion] = useState<number>(0);

  const [userState, setUserState] = useState<ArchiveUserState>(() => loadUserState());
  const initialDeepLinkAppliedRef = useRef<boolean>(false);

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

  // 모바일 목차 드로어 오픈 시 배경 스크롤 잠금
  useEffect(() => {
    if (!isMobileIndexOpen) return undefined;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [isMobileIndexOpen]);

  const allGames = useMemo(() => archive?.games ?? [], [archive]);

  const years = useMemo(
    () => Array.from(new Set(allGames.map((g) => g.year))).sort((a, b) => a - b),
    [allGames],
  );

  const viewedSet = useMemo(
    () => new Set(userState.viewedFrameKeys),
    [userState.viewedFrameKeys],
  );

  const favoriteSet = useMemo(
    () => new Set(userState.favoriteFrameKeys),
    [userState.favoriteFrameKeys],
  );

  const totalAllFrames = useMemo(
    () =>
      allGames.reduce(
        (sum, g) => sum + g.scenes.reduce((scSum, sc) => scSum + sc.frames.length, 0),
        0,
      ),
    [allGames],
  );

  // 연도·대분류 장르·테마 큐레이션·장면 유형·약칭/띄어쓰기 무관 검색어·스크랩북 조건에 맞는 1차원 정주행 시퀀스 생성
  const { filteredGames, flatFrames } = useMemo(() => {
    const query = searchQuery.trim();
    const qNorm = query.toLowerCase().replace(/[\s\-_:·.,!?'"+/()[\]]+/g, '');
    // '카스' 검색 시 '루카스아츠(LucasArts)'가 오탐 매칭되는 현상을 막기 위해, 등록된 약칭과 정확히 일치하는 작품이 있으면 약칭·제목·키워드 일치를 우선 적용
    const hasExactNicknameTarget =
      qNorm.length >= 2 &&
      allGames.some((g) =>
        getGameNicknames(g.gameId).some(
          (nn) => nn.toLowerCase().replace(/[\s\-_:·.,!?'"+/()[\]]+/g, '') === qNorm,
        ),
      );

    const matchedGames = [];
    const list: FlatFrameItem[] = [];

    for (let gIdx = 0; gIdx < allGames.length; gIdx += 1) {
      const game = allGames[gIdx];
      if (selectedYear !== 'all' && game.year !== selectedYear) continue;
      if (
        selectedGenre !== 'all' &&
        getMacroGenre(game.genre) !== selectedGenre &&
        game.genre !== selectedGenre
      ) {
        continue;
      }
      if (!matchesCurationTheme(game, selectedTheme)) continue;

      const nicknames = getGameNicknames(game.gameId);
      const exactNicknameHit =
        qNorm.length >= 2 &&
        nicknames.some(
          (nn) => nn.toLowerCase().replace(/[\s\-_:·.,!?'"+/()[\]]+/g, '') === qNorm,
        );

      const gameMatchesQuery = !query
        ? true
        : hasExactNicknameTarget
          ? exactNicknameHit ||
            game.title.toLowerCase().replace(/[\s\-_:·.,!?'"+/()[\]]+/g, '').startsWith(qNorm) ||
            game.dossier.keywords.some(
              (kw) => kw.toLowerCase().replace(/[\s\-_:·.,!?'"+/()[\]]+/g, '') === qNorm,
            )
          : textMatchesQuery(game.title, query) ||
            textMatchesQuery(game.originalTitle, query) ||
            textMatchesQuery(game.genre, query) ||
            textMatchesQuery(getMacroGenre(game.genre), query) ||
            String(game.year).includes(query) ||
            textMatchesQuery(game.dossier.developer, query) ||
            textMatchesQuery(game.dossier.publisher, query) ||
            game.dossier.keywords.some((kw) => textMatchesQuery(kw, query)) ||
            nicknames.some((nn) => textMatchesQuery(nn, query)) ||
            game.dossier.magazineTips.some((tip) => textMatchesQuery(tip, query));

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
          (!hasExactNicknameTarget &&
            (textMatchesQuery(scene.sceneTitle, query) ||
              textMatchesQuery(scene.nostalgiaNote, query) ||
              textMatchesQuery(scene.sceneType, query)));

        scene.frames.forEach((frame, fIdx) => {
          const frameKey = `${game.gameId}::${scene.sceneId}::${frame.id}`;
          if (favoritesOnly && !favoriteSet.has(frameKey)) return;
          const frameMatchesQuery =
            sceneMatchesQuery ||
            (!hasExactNicknameTarget &&
              (textMatchesQuery(frame.caption, query) ||
                textMatchesQuery(frame.momentTag, query)));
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
    selectedTheme,
    selectedSceneType,
    favoritesOnly,
    favoriteSet,
    searchQuery,
  ]);

  // 초기 URL 해시 딥링크(#game=...&frame=...&mode=...) 복원 및 외부 해시 변경 대응
  useEffect(() => {
    if (!archive || flatFrames.length === 0) return undefined;

    const applyFromHash = (hashStr: string) => {
      const parsed = parseArchiveHash(hashStr);
      if (parsed.mode) {
        setViewMode(parsed.mode);
      }
      if (parsed.gameId) {
        const exactIdx = parsed.frameId
          ? flatFrames.findIndex(
              (f) => f.game.gameId === parsed.gameId && f.frame.id === parsed.frameId,
            )
          : -1;
        const gameFirstIdx =
          exactIdx !== -1
            ? exactIdx
            : flatFrames.findIndex((f) => f.game.gameId === parsed.gameId);
        if (gameFirstIdx !== -1) {
          setActiveFlatIndex(gameFirstIdx);
        }
      }
    };

    if (!initialDeepLinkAppliedRef.current) {
      initialDeepLinkAppliedRef.current = true;
      if (window.location.hash) {
        applyFromHash(window.location.hash);
      }
    }

    const onHashChange = () => applyFromHash(window.location.hash);
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, [archive, flatFrames]);

  const safeActiveIndex =
    flatFrames.length > 0 ? Math.min(activeFlatIndex, flatFrames.length - 1) : 0;
  const activeItem = flatFrames[safeActiveIndex] ?? null;

  // 현재 감상 위치를 URL 해시에 조용히 반영 (새로고침 및 주소창 공유 시 위치 유지)
  useEffect(() => {
    if (!initialDeepLinkAppliedRef.current || !activeItem) return;
    const nextHash = buildArchiveHash({
      gameId: activeItem.game.gameId,
      frameId: activeItem.frame.id,
      mode: viewMode,
    });
    if (nextHash && window.location.hash !== nextHash) {
      window.history.replaceState(null, '', nextHash);
    }
  }, [activeItem, viewMode]);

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
        if (prev.viewedFrameKeys.includes(frameKey) && prev.lastFrameKey === frameKey) {
          return prev;
        }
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

  const cycleViewMode = useCallback(() => {
    setViewMode((prev) =>
      prev === 'theater'
        ? 'magazine'
        : prev === 'magazine'
          ? 'gallery'
          : prev === 'gallery'
            ? 'handbook'
            : 'theater',
    );
  }, []);

  const randomToastHandlerRef = useRef<((msg: string) => void) | null>(null);

  const handleRandomGame = useCallback(() => {
    if (filteredGames.length === 0) return;
    const currentGid = activeItem?.game.gameId ?? null;
    const candidates =
      filteredGames.length > 1
        ? filteredGames.filter((g) => g.gameId !== currentGid)
        : filteredGames;

    // 아직 한 장도 보지 않은 작품을 우선 추천
    const unviewedGames = candidates.filter((g) =>
      g.scenes.every((sc) =>
        sc.frames.every((fr) => !viewedSet.has(`${g.gameId}::${sc.sceneId}::${fr.id}`)),
      ),
    );
    const pool = unviewedGames.length > 0 ? unviewedGames : candidates;
    const picked = pool[Math.floor(Math.random() * pool.length)];
    if (!picked) return;

    const nextIdx = flatFrames.findIndex((f) => f.game.gameId === picked.gameId);
    if (nextIdx !== -1) {
      handleActiveIndexChange(nextIdx);
      if (viewMode === 'gallery' || viewMode === 'handbook') {
        setViewMode('theater');
      }
      randomToastHandlerRef.current?.(
        `랜덤 추억 소환: [${picked.year}] ${picked.title} (${picked.genre})`,
      );
    }
  }, [activeItem?.game.gameId, filteredGames, flatFrames, handleActiveIndexChange, viewMode, viewedSet]);

  const theater = useArchiveTheater({
    flatFrames,
    activeFlatIndex: safeActiveIndex,
    slideshowSeconds: userState.slideshowSeconds,
    loopCurrentGame,
    isLightboxOpen,
    isModalOverlayOpen: isMobileIndexOpen || isShortcutHelpOpen,
    onActiveFlatIndexChange: handleActiveIndexChange,
    onFrameViewed: markFrameViewed,
    onToggleLightbox: () => setIsLightboxOpen((prev) => !prev),
    onCloseOverlays: () => {
      setIsLightboxOpen(false);
      setIsMobileIndexOpen(false);
      setIsShortcutHelpOpen(false);
    },
    onToggleCrt: toggleCrt,
    onTogglePixelCrisp: togglePixelCrisp,
    onToggleFavoriteCurrent: toggleFavoriteCurrent,
    onCycleViewMode: cycleViewMode,
    onToggleShortcutHelp: () => setIsShortcutHelpOpen((prev) => !prev),
    onRandomGame: handleRandomGame,
  });

  useEffect(() => {
    randomToastHandlerRef.current = (msg: string) => {
      theater.stopSlideshow();
      theater.pushToast('info', msg);
    };
  }, [theater]);

  const handleShareItem = useCallback(
    async (item: FlatFrameItem) => {
      const shareUrl = buildShareUrl({
        gameId: item.game.gameId,
        frameId: item.frame.id,
        mode: viewMode === 'magazine' ? 'magazine' : 'theater',
      });
      const outcome = await shareOrCopyLink({
        title: `[${item.game.year}] ${item.game.title} — ${item.scene.sceneType}`,
        text: `${item.frame.caption} (1996~2003 명작 게임 원작 스크린샷 화보집)`,
        url: shareUrl,
      });
      if (outcome === 'copied') {
        theater.pushToast('success', '이 명장면의 바로가기 링크를 클립보드에 복사했습니다.');
      } else if (outcome === 'shared') {
        theater.pushToast('success', '명장면 바로가기 링크를 공유했습니다.');
      } else if (outcome === 'failed') {
        theater.pushToast('warn', '주소창의 링크를 직접 복사해 공유해 주세요.');
      }
    },
    [theater, viewMode],
  );

  const handleResetFilters = () => {
    setSelectedYear('all');
    setSelectedGenre('all');
    setSelectedTheme('all');
    setSelectedSceneType('all');
    setFavoritesOnly(false);
    setSearchQuery('');
    setActiveFlatIndex(0);
  };

  // 타임라인에서 작품을 눌렀을 때: 잡지 특집호 모드면 특집호 유지, 도감/부록이면 극장으로 자연스럽게 전환
  const handleSelectGame = (gameId: string) => {
    const idx = flatFrames.findIndex((f) => f.game.gameId === gameId);
    if (idx !== -1) {
      theater.goToFrame(idx);
      if (viewMode === 'gallery' || viewMode === 'handbook') {
        setViewMode('theater');
      }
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
    <div className="min-h-screen bg-[#0f0e0c] pb-20 text-[#f2ece1] md:pb-0">
      {/* 상단 잡지 아카이브 마스트헤드 */}
      <header className="border-b border-[#2e2a24] bg-[#141210]/95">
        <div className="mx-auto flex max-w-[1440px] flex-col gap-2.5 px-3.5 py-3 sm:px-6 sm:py-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[#9b9182]">
                <span className="font-mono-code font-semibold tracking-widest text-[#e05d42]">
                  ISSUE 1996—2003
                </span>
                <span>·</span>
                <span>한국 PC 게임 잡지 화보 & 공략 아카이브</span>
              </div>
              <h1 className="font-editorial mt-1 break-keep text-lg font-black tracking-tight text-[#f2ece1] sm:text-2xl lg:text-3xl">
                1996~2003 명작 게임 원작 스크린샷 화보집
              </h1>
            </div>

            {/* 모바일에서도 내 감상 진행률과 스크랩 현황이 한눈에 보이도록 컴팩트 뱃지 제공 */}
            <div className="flex shrink-0 items-center gap-1.5 text-[11px] sm:hidden">
              <span className="archive-inset font-mono-code inline-flex items-center gap-1 rounded px-2 py-1 text-[#a7cfa0]">
                <BookOpen className="h-3 w-3 text-[#6f9469]" aria-hidden="true" />
                {viewedSet.size}/{totalAllFrames}
              </span>
              {favoriteSet.size > 0 && (
                <span className="archive-inset font-mono-code inline-flex items-center gap-0.5 rounded px-1.5 py-1 text-[#f3ca78]">
                  <Star className="h-3 w-3" fill="currentColor" aria-hidden="true" />
                  {favoriteSet.size}
                </span>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 sm:justify-start">
            {/* 4가지 감상 모드 전환: 정주행 극장 · 잡지 특집호 · 도감/화보 · 별책부록 공략집 */}
            <div
              role="tablist"
              aria-label="감상 모드 선택"
              className="grid w-full grid-cols-4 rounded-md border border-[#342f28] bg-[#1b1915] p-0.5 text-xs sm:inline-flex sm:w-auto"
            >
              <button
                id="mode-theater"
                role="tab"
                aria-selected={viewMode === 'theater'}
                type="button"
                onClick={() => setViewMode('theater')}
                className={`inline-flex items-center justify-center gap-1 rounded px-2 py-1.5 font-semibold transition-colors sm:gap-1.5 sm:px-3 ${
                  viewMode === 'theater'
                    ? 'bg-[#c94a2f] text-white'
                    : 'text-[#c5bba9] hover:text-[#f2ece1]'
                }`}
              >
                <Film className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span className="sm:hidden">극장</span>
                <span className="hidden sm:inline">정주행 극장</span>
              </button>

              <button
                id="mode-magazine"
                role="tab"
                aria-selected={viewMode === 'magazine'}
                type="button"
                onClick={() => {
                  theater.stopSlideshow();
                  setViewMode('magazine');
                }}
                className={`inline-flex items-center justify-center gap-1 rounded px-2 py-1.5 font-semibold transition-colors sm:gap-1.5 sm:px-3 ${
                  viewMode === 'magazine'
                    ? 'bg-[#c94a2f] text-white'
                    : 'text-[#c5bba9] hover:text-[#f2ece1]'
                }`}
              >
                <BookOpenText className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span className="sm:hidden">특집호</span>
                <span className="hidden sm:inline">잡지 특집호</span>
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
                className={`inline-flex items-center justify-center gap-1 rounded px-2 py-1.5 font-semibold transition-colors sm:gap-1.5 sm:px-3 ${
                  viewMode === 'gallery'
                    ? 'bg-[#c94a2f] text-white'
                    : 'text-[#c5bba9] hover:text-[#f2ece1]'
                }`}
              >
                <LayoutGrid className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span className="sm:hidden">도감</span>
                <span className="hidden sm:inline">도감 · 화보</span>
              </button>

              <button
                id="mode-handbook"
                role="tab"
                aria-selected={viewMode === 'handbook'}
                type="button"
                onClick={() => {
                  theater.stopSlideshow();
                  setViewMode('handbook');
                }}
                className={`inline-flex items-center justify-center gap-1 rounded px-2 py-1.5 font-semibold transition-colors sm:gap-1.5 sm:px-3 ${
                  viewMode === 'handbook'
                    ? 'bg-[#c94a2f] text-white'
                    : 'text-[#c5bba9] hover:text-[#f2ece1]'
                }`}
              >
                <BookMarked className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span className="sm:hidden">공략집</span>
                <span className="hidden sm:inline">부록 공략집</span>
              </button>
            </div>

            {/* 데스크톱 감상 통계 뱃지 & 단축키 도움말 */}
            <div className="hidden items-center gap-2 text-xs sm:flex">
              <div className="archive-inset flex items-center gap-1.5 rounded-md px-2.5 py-1.5">
                <Camera className="h-3.5 w-3.5 text-[#d49b35]" aria-hidden="true" />
                <span className="text-[#c5bba9]">원작 화보</span>
                <strong className="font-mono-code text-[#f2ece1]">
                  {allGames.length}편 · {totalAllFrames}장
                </strong>
              </div>
              <div className="archive-inset flex items-center gap-1.5 rounded-md px-2.5 py-1.5">
                <BookOpen className="h-3.5 w-3.5 text-[#6f9469]" aria-hidden="true" />
                <span className="text-[#c5bba9]">감상</span>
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
              <button
                id="btn-shortcut-help"
                type="button"
                onClick={() => setIsShortcutHelpOpen(true)}
                title="키보드 단축키 안내 (?)"
                aria-label="키보드 단축키 안내"
                className="archive-inset hidden items-center gap-1 rounded-md px-2.5 py-1.5 text-[#c5bba9] transition-colors hover:border-[#d49b35] hover:text-[#f2ece1] lg:inline-flex"
              >
                <Keyboard className="h-3.5 w-3.5 text-[#d49b35]" aria-hidden="true" />
                <span>단축키</span>
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* 비-극장 모드(잡지 특집호/도감/공략집)에서의 공유 완료 등 글로벌 토스트 표시 */}
      {viewMode !== 'theater' && theater.toasts.length > 0 && (
        <div
          aria-live="polite"
          className="fixed right-4 top-4 z-50 flex max-w-sm flex-col gap-1.5"
        >
          {theater.toasts.map((t) => (
            <div
              key={t.id}
              className="flex items-center justify-between gap-2.5 rounded-md border border-[#6f9469]/60 bg-[#172116]/95 px-3.5 py-2.5 text-xs text-[#c5e8c0] shadow-lg"
            >
              <span>{t.message}</span>
              <button
                type="button"
                onClick={() => theater.dismissToast(t.id)}
                aria-label="알림 닫기"
                className="rounded p-0.5 opacity-80 hover:opacity-100"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          ))}
        </div>
      )}

      <main className="mx-auto flex max-w-[1440px] flex-col gap-4 px-3.5 py-3.5 sm:px-6 sm:py-5">
        {loadError && (
          <div
            role="alert"
            className="rounded-lg border border-[#c94a2f] bg-[#2a1916] p-4 text-sm text-[#f5b4a6]"
          >
            {loadError}
          </div>
        )}

        {/* 1996→2003 연대기 타임라인, 테마 큐레이션, 랜덤 명작 및 통합 필터·검색 바 */}
        <ChronologyTimeline
          allGames={allGames}
          filteredGames={filteredGames}
          years={years}
          selectedYear={selectedYear}
          selectedGenre={selectedGenre}
          selectedTheme={selectedTheme}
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
          onSelectTheme={(th) => {
            setSelectedTheme(th);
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
          onRandomGame={handleRandomGame}
        />

        {/* 메인 콘텐츠 영역 */}
        {viewMode === 'handbook' ? (
          <StrategyHandbookView
            filteredGames={filteredGames}
            activeGameId={activeItem?.game.gameId ?? null}
            onSelectGameInTheater={(gid) => {
              const idx = flatFrames.findIndex((f) => f.game.gameId === gid);
              if (idx !== -1) handleSelectInTheater(idx);
            }}
            onSelectGameInMagazine={(gid) => {
              const idx = flatFrames.findIndex((f) => f.game.gameId === gid);
              if (idx !== -1) theater.goToFrame(idx);
              theater.stopSlideshow();
              setViewMode('magazine');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onResetFilters={handleResetFilters}
          />
        ) : viewMode === 'gallery' ? (
          <GalleryGridView
            key={`${selectedYear}-${selectedGenre}-${selectedTheme}-${selectedSceneType}-${favoritesOnly}-${searchQuery}`}
            filteredGames={filteredGames}
            flatFrames={flatFrames}
            activeGameId={activeItem?.game.gameId ?? null}
            activeFrameKey={activeItem?.frameKey ?? null}
            viewedFrameKeys={viewedSet}
            favoriteFrameKeys={favoriteSet}
            onSelectGameInTheater={(gid) => {
              const idx = flatFrames.findIndex((f) => f.game.gameId === gid);
              if (idx !== -1) handleSelectInTheater(idx);
            }}
            onSelectGameInMagazine={(gid) => {
              const idx = flatFrames.findIndex((f) => f.game.gameId === gid);
              if (idx !== -1) theater.goToFrame(idx);
              theater.stopSlideshow();
              setViewMode('magazine');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onSelectInTheater={handleSelectInTheater}
            onOpenInLightbox={handleOpenInLightbox}
            onToggleFavorite={toggleFavorite}
            onResetFilters={handleResetFilters}
          />
        ) : viewMode === 'magazine' ? (
          <MagazineStoryView
            filteredGames={filteredGames}
            flatFrames={flatFrames}
            activeGameId={activeItem?.game.gameId ?? null}
            crtScanlines={userState.crtScanlines}
            pixelCrisp={userState.pixelCrisp}
            viewedFrameKeys={viewedSet}
            favoriteFrameKeys={favoriteSet}
            onSelectGameIssue={(gid) => {
              const idx = flatFrames.findIndex((f) => f.game.gameId === gid);
              if (idx !== -1) theater.goToFrame(idx);
            }}
            onOpenInTheater={handleSelectInTheater}
            onOpenInLightbox={handleOpenInLightbox}
            onToggleFavorite={toggleFavorite}
            onMarkViewed={markFrameViewed}
            onShareFrame={handleShareItem}
            onToggleCrt={toggleCrt}
            onTogglePixelCrisp={togglePixelCrisp}
            onResetFilters={handleResetFilters}
          />
        ) : (
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(520px,1.62fr)_minmax(340px,1fr)] lg:items-start">
            <ScreenshotStage
              activeItem={activeItem}
              currentGameFrames={currentGameFrames}
              totalGamesCount={filteredGames.length}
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
              onShareCurrent={() => {
                if (activeItem) void handleShareItem(activeItem);
              }}
              onSwitchToMagazine={() => {
                theater.stopSlideshow();
                setViewMode('magazine');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              onOpenHandbook={() => {
                theater.stopSlideshow();
                setViewMode('handbook');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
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
                      ? 'bg-[#26221c] text-[#f2ece1] shadow-sm'
                      : 'text-[#9b9182] hover:text-[#dfd8cb]'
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
                      ? 'bg-[#26221c] text-[#f2ece1] shadow-sm'
                      : 'text-[#9b9182] hover:text-[#dfd8cb]'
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
        <div className="mx-auto flex max-w-[1440px] flex-col gap-2 px-4 text-xs text-[#9b9182] sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <p>
            1996~2003 명작 PC 게임 원작 스크린샷 화보 & 공략 아카이브 · 외부 영상 버퍼링 없이 원작 오리지널 화면만 엄선해 제공합니다.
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
          onOpenIndexDrawer={() => setIsMobileIndexOpen(true)}
          onOpenLightbox={() => setIsLightboxOpen(true)}
          onToggleFavorite={() => toggleFavorite(activeItem.frameKey)}
        />
      )}

      {/* 모바일 전용 전 작품·4막 빠른 이동 바텀시트 드로어 */}
      {isMobileIndexOpen && (
        <div
          id="mobile-index-drawer"
          role="dialog"
          aria-modal="true"
          aria-label="모바일 작품 및 4막 빠른 이동 목차"
          className="fixed inset-0 z-50 flex flex-col justify-end bg-black/75 md:hidden"
        >
          <button
            type="button"
            aria-label="목차 배경 닫기"
            onClick={() => setIsMobileIndexOpen(false)}
            className="flex-1 cursor-default"
          />
          <div className="safe-bottom-bar flex max-h-[80dvh] flex-col rounded-t-xl border-t border-[#3a332a] bg-[#161411] px-3.5 pt-3 shadow-2xl">
            <div className="mb-2.5 flex items-center justify-between border-b border-[#2a251f] pb-2.5">
              <div>
                <span className="font-mono-code text-[10px] font-semibold tracking-wider text-[#d49b35]">
                  QUICK CHAPTER JUMP
                </span>
                <h2 className="font-editorial text-sm font-bold text-[#f2ece1]">
                  1996~2003 전 {filteredGames.length}편 · 4막 빠른 이동
                </h2>
              </div>
              <button
                id="btn-close-mobile-index"
                type="button"
                onClick={() => setIsMobileIndexOpen(false)}
                aria-label="목차 닫기"
                className="rounded bg-[#26221c] p-1.5 text-[#f2ece1] hover:bg-[#c94a2f]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
            <div className="overflow-y-auto pb-3">
              <SceneIndexPanel
                filteredGames={filteredGames}
                flatFrames={flatFrames}
                activeFrameKey={activeItem?.frameKey ?? null}
                viewedFrameKeys={viewedSet}
                favoriteFrameKeys={favoriteSet}
                resumeItem={resumeItem}
                onSelectFrame={(idx) => {
                  theater.goToFrame(idx);
                  setIsMobileIndexOpen(false);
                }}
                onResumeLastFrame={() => {
                  if (resumeItem) {
                    theater.goToFrame(resumeItem.flatIndex);
                    setIsMobileIndexOpen(false);
                  }
                }}
              />
            </div>
          </div>
        </div>
      )}

      {/* 데스크톱 키보드 단축키 안내 모달 */}
      {isShortcutHelpOpen && (
        <div
          id="shortcut-help-modal"
          role="dialog"
          aria-modal="true"
          aria-label="키보드 단축키 안내"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
        >
          <div className="archive-sheet w-full max-w-md rounded-lg p-5">
            <div className="flex items-center justify-between border-b border-[#2e2a24] pb-3">
              <div className="flex items-center gap-2">
                <Keyboard className="h-4 w-4 text-[#d49b35]" aria-hidden="true" />
                <h2 className="font-editorial text-base font-bold text-[#f2ece1]">
                  정주행 키보드 단축키 안내
                </h2>
              </div>
              <button
                id="btn-close-shortcut-help"
                type="button"
                onClick={() => setIsShortcutHelpOpen(false)}
                aria-label="단축키 안내 닫기"
                className="rounded bg-[#26221c] p-1 text-[#d8d0c3] hover:bg-[#c94a2f] hover:text-white"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
            <dl className="mt-3.5 flex flex-col gap-2 text-xs">
              {SHORTCUT_ITEMS.map((sc) => (
                <div
                  key={sc.key}
                  className="flex items-center justify-between gap-3 rounded border border-[#292520] bg-[#141210] px-3 py-2"
                >
                  <dt className="font-mono-code rounded bg-[#24201b] px-2 py-0.5 font-semibold text-[#e7be6d]">
                    {sc.key}
                  </dt>
                  <dd className="text-right text-[#dfd8cb]">{sc.desc}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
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
          onTogglePixelCrisp={togglePixelCrisp}
          onShareCurrent={() => {
            void handleShareItem(activeItem);
          }}
        />
      )}
    </div>
  );
}

export default App;
