import { useCallback, useEffect, useRef, useState } from 'react';
import type { ArchiveToast, FlatFrameItem, SlideshowIntervalSec } from '../types/archive';

interface UseArchiveTheaterOptions {
  flatFrames: FlatFrameItem[];
  activeFlatIndex: number;
  slideshowSeconds: SlideshowIntervalSec;
  loopCurrentGame: boolean;
  isLightboxOpen: boolean;
  isModalOverlayOpen: boolean;
  onActiveFlatIndexChange: (nextIndex: number) => void;
  onFrameViewed: (frameKey: string) => void;
  onToggleLightbox: () => void;
  onCloseOverlays: () => void;
  onToggleCrt: () => void;
  onTogglePixelCrisp: () => void;
  onToggleFavoriteCurrent: () => void;
  onCycleViewMode: () => void;
  onToggleShortcutHelp: () => void;
  onRandomGame?: () => void;
}

export interface UseArchiveTheaterResult {
  isSlideshowPlaying: boolean;
  slideshowProgress: number;
  toasts: ArchiveToast[];
  goToFrame: (nextIndex: number, keepSlideshow?: boolean) => void;
  goToActIndex: (actIdx: number) => void;
  goNext: () => void;
  goPrev: () => void;
  goNextGame: () => void;
  goPrevGame: () => void;
  toggleSlideshow: () => void;
  stopSlideshow: () => void;
  startBingeFromBeginning: () => void;
  pushToast: (level: ArchiveToast['level'], message: string) => void;
  dismissToast: (id: number) => void;
}

/**
 * 1996~2003 원작 스크린샷 아카이브 전용 정주행 엔진 훅.
 * 유튜브 IFrame 대신 로컬 WebP 프레임을 프리로딩·슬라이드쇼·4막 점프·단축키로 즉시 전환합니다.
 */
export function useArchiveTheater({
  flatFrames,
  activeFlatIndex,
  slideshowSeconds,
  loopCurrentGame,
  isLightboxOpen,
  isModalOverlayOpen,
  onActiveFlatIndexChange,
  onFrameViewed,
  onToggleLightbox,
  onCloseOverlays,
  onToggleCrt,
  onTogglePixelCrisp,
  onToggleFavoriteCurrent,
  onCycleViewMode,
  onToggleShortcutHelp,
  onRandomGame,
}: UseArchiveTheaterOptions): UseArchiveTheaterResult {
  const [isSlideshowPlaying, setIsSlideshowPlaying] = useState(false);
  const [slideshowProgress, setSlideshowProgress] = useState(0);
  const [toasts, setToasts] = useState<ArchiveToast[]>([]);

  const toastIdRef = useRef(1);
  const elapsedMsRef = useRef(0);
  const activeItem = flatFrames[activeFlatIndex] ?? null;

  const pushToast = useCallback((level: ArchiveToast['level'], message: string) => {
    const id = toastIdRef.current++;
    setToasts((prev) => [...prev.slice(-2), { id, level, message }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3600);
  }, []);

  const dismissToast = useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const goToFrame = useCallback(
    (nextIndex: number, keepSlideshow = false) => {
      if (flatFrames.length === 0) return;
      const clamped = Math.max(0, Math.min(nextIndex, flatFrames.length - 1));
      elapsedMsRef.current = 0;
      setSlideshowProgress(0);
      if (!keepSlideshow) {
        setIsSlideshowPlaying(false);
      }
      onActiveFlatIndexChange(clamped);
    },
    [flatFrames.length, onActiveFlatIndexChange],
  );

  // 현재 작품 내 1~4막(0-based index)의 첫 프레임으로 즉시 이동
  const goToActIndex = useCallback(
    (actIdx: number) => {
      if (!activeItem || actIdx < 0) return;
      const sameGame = flatFrames.filter((f) => f.game.gameId === activeItem.game.gameId);
      const distinctSceneFirsts: FlatFrameItem[] = [];
      for (const item of sameGame) {
        if (
          distinctSceneFirsts.length === 0 ||
          distinctSceneFirsts[distinctSceneFirsts.length - 1].scene.sceneId !== item.scene.sceneId
        ) {
          distinctSceneFirsts.push(item);
        }
      }
      const target = distinctSceneFirsts[actIdx];
      if (target) {
        goToFrame(target.flatIndex, isSlideshowPlaying);
      }
    },
    [activeItem, flatFrames, goToFrame, isSlideshowPlaying],
  );

  const computeNextIndex = useCallback((): { nextIndex: number; wrappedEnd: boolean } => {
    if (flatFrames.length === 0) return { nextIndex: 0, wrappedEnd: true };
    const current = flatFrames[activeFlatIndex];
    if (!current) return { nextIndex: 0, wrappedEnd: true };

    if (loopCurrentGame) {
      const sameGameFrames = flatFrames.filter((f) => f.game.gameId === current.game.gameId);
      const posInGame = sameGameFrames.findIndex((f) => f.flatIndex === current.flatIndex);
      if (posInGame !== -1 && posInGame + 1 < sameGameFrames.length) {
        return { nextIndex: sameGameFrames[posInGame + 1].flatIndex, wrappedEnd: false };
      }
      if (sameGameFrames.length > 0) {
        return { nextIndex: sameGameFrames[0].flatIndex, wrappedEnd: false };
      }
    }

    if (activeFlatIndex + 1 < flatFrames.length) {
      return { nextIndex: activeFlatIndex + 1, wrappedEnd: false };
    }
    return { nextIndex: 0, wrappedEnd: true };
  }, [activeFlatIndex, flatFrames, loopCurrentGame]);

  const goNext = useCallback(() => {
    if (flatFrames.length === 0) return;
    const { nextIndex, wrappedEnd } = computeNextIndex();
    elapsedMsRef.current = 0;
    setSlideshowProgress(0);
    onActiveFlatIndexChange(nextIndex);
    if (wrappedEnd && !loopCurrentGame) {
      pushToast('info', '마지막 장면에 도달하여 1996년 첫 작품으로 돌아왔습니다.');
    }
  }, [computeNextIndex, flatFrames.length, loopCurrentGame, onActiveFlatIndexChange, pushToast]);

  const goPrev = useCallback(() => {
    if (flatFrames.length === 0) return;
    elapsedMsRef.current = 0;
    setSlideshowProgress(0);
    const prevIdx = activeFlatIndex > 0 ? activeFlatIndex - 1 : flatFrames.length - 1;
    onActiveFlatIndexChange(prevIdx);
  }, [activeFlatIndex, flatFrames.length, onActiveFlatIndexChange]);

  const goNextGame = useCallback(() => {
    if (flatFrames.length === 0 || !activeItem) return;
    const currentGameId = activeItem.game.gameId;
    const nextIdx = flatFrames.findIndex(
      (f, idx) => idx > activeFlatIndex && f.game.gameId !== currentGameId,
    );
    if (nextIdx !== -1) {
      goToFrame(nextIdx, isSlideshowPlaying);
    } else {
      goToFrame(0, isSlideshowPlaying);
    }
  }, [activeFlatIndex, activeItem, flatFrames, goToFrame, isSlideshowPlaying]);

  const goPrevGame = useCallback(() => {
    if (flatFrames.length === 0 || !activeItem) return;
    const currentGameId = activeItem.game.gameId;
    const currentGameFirst = flatFrames.findIndex((f) => f.game.gameId === currentGameId);
    if (activeFlatIndex > currentGameFirst && currentGameFirst !== -1) {
      goToFrame(currentGameFirst, isSlideshowPlaying);
      return;
    }
    if (currentGameFirst > 0) {
      const prevGameId = flatFrames[currentGameFirst - 1].game.gameId;
      const prevGameFirst = flatFrames.findIndex((f) => f.game.gameId === prevGameId);
      if (prevGameFirst !== -1) {
        goToFrame(prevGameFirst, isSlideshowPlaying);
        return;
      }
    }
    const lastGameId = flatFrames[flatFrames.length - 1].game.gameId;
    const lastGameFirst = flatFrames.findIndex((f) => f.game.gameId === lastGameId);
    goToFrame(lastGameFirst !== -1 ? lastGameFirst : 0, isSlideshowPlaying);
  }, [activeFlatIndex, activeItem, flatFrames, goToFrame, isSlideshowPlaying]);

  const toggleSlideshow = useCallback(() => {
    if (flatFrames.length === 0) return;
    setIsSlideshowPlaying((prev) => {
      const next = !prev;
      elapsedMsRef.current = 0;
      setSlideshowProgress(0);
      return next;
    });
  }, [flatFrames.length]);

  const stopSlideshow = useCallback(() => {
    elapsedMsRef.current = 0;
    setSlideshowProgress(0);
    setIsSlideshowPlaying(false);
  }, []);

  const startBingeFromBeginning = useCallback(() => {
    if (flatFrames.length === 0) return;
    elapsedMsRef.current = 0;
    setSlideshowProgress(0);
    onActiveFlatIndexChange(0);
    setIsSlideshowPlaying(true);
    pushToast('success', `1996→2003 자동 화보 정주행을 시작합니다 (${slideshowSeconds}초 간격).`);
  }, [flatFrames.length, onActiveFlatIndexChange, pushToast, slideshowSeconds]);

  // 현재 활성 프레임 감상 완료 기록 (180ms 안정화 후 기록)
  useEffect(() => {
    if (!activeItem) return;
    const key = activeItem.frameKey;
    const timer = window.setTimeout(() => {
      onFrameViewed(key);
    }, 180);
    return () => window.clearTimeout(timer);
  }, [activeItem, onFrameViewed]);

  // 인접 스크린샷 백그라운드 프리로딩 (좌우 전환 시 깜빡임 최소화)
  useEffect(() => {
    if (flatFrames.length <= 1) return;
    const candidates = [
      flatFrames[(activeFlatIndex + 1) % flatFrames.length],
      flatFrames[(activeFlatIndex + 2) % flatFrames.length],
      flatFrames[(activeFlatIndex - 1 + flatFrames.length) % flatFrames.length],
    ];
    candidates.forEach((item) => {
      if (!item) return;
      const img = new Image();
      img.decoding = 'async';
      img.src = item.frame.src;
    });
  }, [activeFlatIndex, flatFrames]);

  // 자동 슬라이드쇼 타이머 (100ms 틱)
  useEffect(() => {
    if (!isSlideshowPlaying || flatFrames.length === 0) return;
    const totalMs = slideshowSeconds * 1000;
    const tickMs = 100;

    const timer = window.setInterval(() => {
      elapsedMsRef.current += tickMs;
      const pct = Math.min(100, (elapsedMsRef.current / totalMs) * 100);
      setSlideshowProgress(pct);

      if (elapsedMsRef.current >= totalMs) {
        elapsedMsRef.current = 0;
        setSlideshowProgress(0);
        const { nextIndex, wrappedEnd } = computeNextIndex();
        if (wrappedEnd && !loopCurrentGame) {
          setIsSlideshowPlaying(false);
          pushToast('success', '1996~2003 전체 명작 화보 정주행을 완료했습니다!');
        } else {
          onActiveFlatIndexChange(nextIndex);
        }
      }
    }, tickMs);

    return () => window.clearInterval(timer);
  }, [
    computeNextIndex,
    flatFrames.length,
    isSlideshowPlaying,
    loopCurrentGame,
    onActiveFlatIndexChange,
    pushToast,
    slideshowSeconds,
  ]);

  // 키보드 단축키 지원 (입력 폼 포커스 및 Ctrl/Meta 조합 시 비활성화)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || target?.isContentEditable) {
        return;
      }

      if (e.key === 'Escape' && (isLightboxOpen || isModalOverlayOpen)) {
        e.preventDefault();
        onCloseOverlays();
        return;
      }
      if (e.key === '?') {
        e.preventDefault();
        onToggleShortcutHelp();
        return;
      }
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        goNext();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        goPrev();
      } else if (e.key === 'ArrowDown' && !isLightboxOpen) {
        e.preventDefault();
        goNextGame();
      } else if (e.key === 'ArrowUp' && !isLightboxOpen) {
        e.preventDefault();
        goPrevGame();
      } else if (e.key === '1' || e.key === '2' || e.key === '3' || e.key === '4') {
        e.preventDefault();
        goToActIndex(Number(e.key) - 1);
      } else if (e.key === ' ') {
        e.preventDefault();
        toggleSlideshow();
      } else if (e.key.toLowerCase() === 'f') {
        e.preventDefault();
        onToggleLightbox();
      } else if (e.key.toLowerCase() === 'c') {
        e.preventDefault();
        onToggleCrt();
      } else if (e.key.toLowerCase() === 'p') {
        e.preventDefault();
        onTogglePixelCrisp();
      } else if (e.key.toLowerCase() === 's') {
        e.preventDefault();
        onToggleFavoriteCurrent();
      } else if (e.key.toLowerCase() === 'm' && !isLightboxOpen) {
        e.preventDefault();
        onCycleViewMode();
      } else if (e.key.toLowerCase() === 'r' && !isLightboxOpen && onRandomGame) {
        e.preventDefault();
        onRandomGame();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    goNext,
    goNextGame,
    goPrev,
    goPrevGame,
    goToActIndex,
    isLightboxOpen,
    isModalOverlayOpen,
    onCloseOverlays,
    onCycleViewMode,
    onRandomGame,
    onToggleCrt,
    onToggleFavoriteCurrent,
    onToggleLightbox,
    onTogglePixelCrisp,
    onToggleShortcutHelp,
    toggleSlideshow,
  ]);

  return {
    isSlideshowPlaying,
    slideshowProgress,
    toasts,
    goToFrame,
    goToActIndex,
    goNext,
    goPrev,
    goNextGame,
    goPrevGame,
    toggleSlideshow,
    stopSlideshow,
    startBingeFromBeginning,
    pushToast,
    dismissToast,
  };
}
