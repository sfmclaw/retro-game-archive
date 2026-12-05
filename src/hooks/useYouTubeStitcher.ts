import { useCallback, useEffect, useRef, useState } from 'react';
import type { FlatClipItem, PlayerLifecycle, StitchToast } from '../types/playlist';

// YouTube IFrame Player API 최소 타입 선언
interface YTPlayerVars {
  playsinline?: 0 | 1;
  enablejsapi?: 0 | 1;
  rel?: 0 | 1;
  origin?: string;
}

interface YTLoadVideoByIdArgs {
  videoId: string;
  startSeconds?: number;
  endSeconds?: number;
}

interface YTPlayerInstance {
  loadVideoById: (args: YTLoadVideoByIdArgs) => void;
  cueVideoById: (args: YTLoadVideoByIdArgs) => void;
  playVideo: () => void;
  pauseVideo: () => void;
  seekTo: (seconds: number, allowSeekAhead?: boolean) => void;
  getCurrentTime: () => number;
  getDuration: () => number;
  getPlayerState: () => number;
  unMute: () => void;
  setVolume: (volume: number) => void;
  getIframe: () => HTMLIFrameElement;
  destroy: () => void;
}

interface YTPlayerEvent {
  target: YTPlayerInstance;
  data: number;
}

interface YTGlobal {
  Player: new (
    element: HTMLElement | string,
    options: {
      width?: string | number;
      height?: string | number;
      videoId?: string;
      playerVars?: YTPlayerVars;
      events?: {
        onReady?: (event: YTPlayerEvent) => void;
        onStateChange?: (event: YTPlayerEvent) => void;
        onError?: (event: YTPlayerEvent) => void;
        onAutoplayBlocked?: (event: YTPlayerEvent) => void;
      };
    },
  ) => YTPlayerInstance;
  PlayerState: {
    UNSTARTED: -1;
    ENDED: 0;
    PLAYING: 1;
    PAUSED: 2;
    BUFFERING: 3;
    CUED: 5;
  };
}

declare global {
  interface Window {
    YT?: YTGlobal;
    onYouTubeIframeAPIReady?: () => void;
  }
}

const YT_API_SRC = 'https://www.youtube.com/iframe_api';
const RECOVERABLE_ERROR_CODES = new Set([2, 5, 100, 101, 150, 153]);

let ytApiPromise: Promise<YTGlobal> | null = null;

function loadYouTubeIframeAPI(): Promise<YTGlobal> {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('브라우저 환경이 아닙니다.'));
  }
  if (window.YT && typeof window.YT.Player === 'function') {
    return Promise.resolve(window.YT);
  }
  if (ytApiPromise) return ytApiPromise;

  ytApiPromise = new Promise<YTGlobal>((resolve, reject) => {
    const previousCallback = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      if (typeof previousCallback === 'function') {
        previousCallback();
      }
      if (window.YT && typeof window.YT.Player === 'function') {
        resolve(window.YT);
      } else {
        reject(new Error('YouTube IFrame API 초기화에 실패했습니다.'));
      }
    };

    const existingScript = document.querySelector(`script[src="${YT_API_SRC}"]`);
    if (!existingScript) {
      const script = document.createElement('script');
      script.src = YT_API_SRC;
      script.async = true;
      script.onerror = () => {
        ytApiPromise = null;
        reject(new Error('YouTube IFrame API 스크립트를 불러오지 못했습니다.'));
      };
      document.head.appendChild(script);
    }
  });

  return ytApiPromise;
}

function getYouTubeErrorDescription(code: number): string {
  switch (code) {
    case 2:
      return '잘못된 영상 요청 매개변수(코드 2)';
    case 5:
      return 'HTML5 플레이어 재생 오류(코드 5)';
    case 100:
      return '삭제되었거나 비공개인 영상(코드 100)';
    case 101:
    case 150:
      return '외부 임베드 재생이 차단된 영상(코드 ' + code + ')';
    case 153:
      return '임베드 리퍼러 정책 오류(코드 153)';
    default:
      return `재생 오류(코드 ${code})`;
  }
}

interface UseYouTubeStitcherParams {
  flatClips: FlatClipItem[];
  activeFlatIndex: number;
  isLooping: boolean;
  autoAdvance: boolean;
  onActiveFlatIndexChange: (nextIndex: number) => void;
  onClipWatched: (clipKey: string) => void;
}

export interface UseYouTubeStitcherResult {
  playerContainerRef: React.RefObject<HTMLDivElement | null>;
  initialVideoId: string | null;
  lifecycle: PlayerLifecycle;
  hasStartedSession: boolean;
  isPlayerReady: boolean;
  currentTime: number;
  activeVideoId: string;
  usingFallbackIndex: number;
  autoplayBlocked: boolean;
  lastErrorCode: number | null;
  toasts: StitchToast[];
  dismissToast: (id: number) => void;
  startBingeFromIndex: (targetIndex: number) => void;
  selectAndPlayClip: (targetIndex: number) => void;
  togglePlayPause: () => void;
  playPreviousClip: () => void;
  playNextClip: () => void;
  seekWithinActiveClip: (targetSeconds: number) => void;
  retryUnmutedPlayback: () => void;
}

/**
 * YouTube IFrame Player API 기반 하이브리드 가상 짜깁기(Virtual Stitching) 재생 훅.
 * - iOS Chrome/Safari(WebKit)에서도 onReady 누락 없이 안정적으로 동작하는 컨테이너 마운트 방식
 * - 객체 문법 loadVideoById({ videoId, startSeconds, endSeconds })
 * - PLAYING(1) 상태 전용 200ms 간격 getCurrentTime() 폴링
 * - isTransitioning 전환 잠금 플래그로 ENDED(0) 중복 발화 스킵 버그 차단
 * - 동일 videoId 내 다음 장면 이동 시 seekTo(nextStart, true) 사용
 * - onAutoplayBlocked 안내 및 onError(2, 5, 100, 101, 150) 예비 영상 자동 전환/스킵
 */
export function useYouTubeStitcher({
  flatClips,
  activeFlatIndex,
  isLooping,
  autoAdvance,
  onActiveFlatIndexChange,
  onClipWatched,
}: UseYouTubeStitcherParams): UseYouTubeStitcherResult {
  const playerContainerRef = useRef<HTMLDivElement | null>(null);
  const playerRef = useRef<YTPlayerInstance | null>(null);

  const firstAvailableVideoId =
    flatClips[Math.min(activeFlatIndex, Math.max(0, flatClips.length - 1))]?.resolvedVideoId ?? null;

  // 최초 1회 확정된 초기 videoId (이후 전환은 loadVideoById / seekTo로만 처리)
  const [initialVideoId, setInitialVideoId] = useState<string | null>(() => firstAvailableVideoId);

  if (!initialVideoId && firstAvailableVideoId) {
    setInitialVideoId(firstAvailableVideoId);
  }

  const [lifecycle, setLifecycle] = useState<PlayerLifecycle>('loading-api');
  const [hasStartedSession, setHasStartedSession] = useState(false);
  const [isPlayerReady, setIsPlayerReady] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [activeVideoId, setActiveVideoId] = useState<string>(firstAvailableVideoId ?? '');
  const [usingFallbackIndex, setUsingFallbackIndex] = useState<number>(-1);
  const [autoplayBlocked, setAutoplayBlocked] = useState(false);
  const [lastErrorCode, setLastErrorCode] = useState<number | null>(null);
  const [toasts, setToasts] = useState<StitchToast[]>([]);

  // 콜백/폴링 내부에서 최신 값을 동기적으로 참조하기 위한 ref 묶음 (effect에서 동기화)
  const flatClipsRef = useRef(flatClips);
  const activeFlatIndexRef = useRef(activeFlatIndex);
  const isLoopingRef = useRef(isLooping);
  const autoAdvanceRef = useRef(autoAdvance);
  const onActiveIndexChangeRef = useRef(onActiveFlatIndexChange);
  const onClipWatchedRef = useRef(onClipWatched);

  useEffect(() => {
    flatClipsRef.current = flatClips;
    activeFlatIndexRef.current = activeFlatIndex;
    isLoopingRef.current = isLooping;
    autoAdvanceRef.current = autoAdvance;
    onActiveIndexChangeRef.current = onActiveFlatIndexChange;
    onClipWatchedRef.current = onClipWatched;
  }, [flatClips, activeFlatIndex, isLooping, autoAdvance, onActiveFlatIndexChange, onClipWatched]);

  // 상태 머신 핵심 잠금 및 추적 ref
  const isTransitioningRef = useRef(false);
  const transitionReleaseTimerRef = useRef<number | null>(null);
  const pollIntervalRef = useRef<number | null>(null);
  const loadedVideoIdRef = useRef<string | null>(null);
  const loadedMaxEndRef = useRef<number>(0);
  const activeBoundsRef = useRef<{ start: number; end: number }>({ start: 0, end: 60 });
  const hasPlayedCurrentClipRef = useRef(false);
  const fallbackAttemptRef = useRef(-1);
  const consecutiveErrorSkipsRef = useRef(0);
  const pendingStartIndexRef = useRef<number | null>(null);
  const toastCounterRef = useRef(1);

  const pushToast = useCallback((level: StitchToast['level'], message: string) => {
    const id = toastCounterRef.current++;
    setToasts((prev) => [...prev.slice(-3), { id, level, message }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 6500);
  }, []);

  const dismissToast = useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const stopPolling = useCallback(() => {
    if (pollIntervalRef.current !== null) {
      window.clearInterval(pollIntervalRef.current);
      pollIntervalRef.current = null;
    }
  }, []);

  const clearTransitionTimer = useCallback(() => {
    if (transitionReleaseTimerRef.current !== null) {
      window.clearTimeout(transitionReleaseTimerRef.current);
      transitionReleaseTimerRef.current = null;
    }
  }, []);

  const armTransitionLock = useCallback(
    (fallbackUnlockMs = 2200) => {
      isTransitioningRef.current = true;
      setLifecycle('transitioning');
      clearTransitionTimer();
      transitionReleaseTimerRef.current = window.setTimeout(() => {
        isTransitioningRef.current = false;
      }, fallbackUnlockMs);
    },
    [clearTransitionTimer],
  );

  // 현재 클립 재생 실행 핵심 함수 (동일 videoId는 seekTo, 다른 videoId는 loadVideoById 객체 문법)
  const executeClipPlayback = useCallback(
    (
      targetIndex: number,
      opts?: {
        fromUserGesture?: boolean;
        fallbackIndex?: number;
        resetErrorStreak?: boolean;
      },
    ) => {
      const clips = flatClipsRef.current;
      if (clips.length === 0) return;
      const clampedIndex = ((targetIndex % clips.length) + clips.length) % clips.length;
      const item = clips[clampedIndex];
      if (!item) return;

      const player = playerRef.current;
      if (!player) {
        pendingStartIndexRef.current = clampedIndex;
        onActiveIndexChangeRef.current(clampedIndex);
        return;
      }

      if (opts?.resetErrorStreak !== false) {
        consecutiveErrorSkipsRef.current = 0;
      }

      const fbIndex = opts?.fallbackIndex ?? -1;
      fallbackAttemptRef.current = fbIndex;
      setUsingFallbackIndex(fbIndex);

      const targetVideoId =
        fbIndex >= 0 ? (item.game.fallbackVideoIds[fbIndex] ?? item.resolvedVideoId) : item.resolvedVideoId;

      // 예비 영상으로 전환 시 영상 길이가 다를 수 있으므로 0초부터 클립 길이(최대 150초)만큼 안전 재생
      const originalDuration = Math.max(10, item.clip.endSeconds - item.clip.startSeconds);
      const startSeconds = fbIndex >= 0 ? 0 : item.clip.startSeconds;
      const endSeconds = fbIndex >= 0 ? Math.min(originalDuration, 150) : item.clip.endSeconds;

      // 같은 게임의 동일 videoId가 공유하는 최대 종료 시각을 계산해 seekTo 시
      // 이전 클립의 endSeconds가 YouTube 내부에서 조기 ENDED를 유발하지 않도록 보호
      const sameVideoMaxEnd =
        fbIndex >= 0
          ? endSeconds
          : Math.max(
              endSeconds,
              ...clips
                .filter((c) => c.game.gameId === item.game.gameId && c.resolvedVideoId === targetVideoId)
                .map((c) => c.clip.endSeconds),
            );

      stopPolling();
      armTransitionLock(2600);
      hasPlayedCurrentClipRef.current = false;
      activeBoundsRef.current = { start: startSeconds, end: endSeconds };
      activeFlatIndexRef.current = clampedIndex;
      setActiveVideoId(targetVideoId);
      setCurrentTime(startSeconds);
      setLastErrorCode(null);
      setHasStartedSession(true);
      onActiveIndexChangeRef.current(clampedIndex);

      if (opts?.fromUserGesture) {
        setAutoplayBlocked(false);
        try {
          player.unMute();
          player.setVolume(100);
        } catch {
          // 일부 브라우저 상태에서는 재생 직전 볼륨 호출을 무시할 수 있음
        }
      }

      // 같은 videoId 내에서 이동할 때는 seekTo(nextStart, true)로 버퍼링 없이 즉시 점프
      const canUseSeekTo =
        fbIndex < 0 &&
        loadedVideoIdRef.current === targetVideoId &&
        loadedMaxEndRef.current >= endSeconds;

      try {
        if (canUseSeekTo) {
          player.seekTo(startSeconds, true);
          player.playVideo();
        } else {
          loadedVideoIdRef.current = targetVideoId;
          loadedMaxEndRef.current = sameVideoMaxEnd;
          player.loadVideoById({
            videoId: targetVideoId,
            startSeconds,
            endSeconds: sameVideoMaxEnd,
          });
        }
      } catch {
        // 예외 발생 시 loadVideoById로 한 번 더 시도
        loadedVideoIdRef.current = targetVideoId;
        loadedMaxEndRef.current = sameVideoMaxEnd;
        player.loadVideoById({
          videoId: targetVideoId,
          startSeconds,
          endSeconds: sameVideoMaxEnd,
        });
      }
    },
    [armTransitionLock, stopPolling],
  );

  // 클립 종료 시점 도달 처리 (폴링 및 ENDED(0) 공통 진입점 — isTransitioning으로 중복 호출 완벽 차단)
  const handleClipCompleted = useCallback(
    (_source: 'poll' | 'ended') => {
      if (isTransitioningRef.current) return;

      const clips = flatClipsRef.current;
      const currentIdx = activeFlatIndexRef.current;
      const currentItem = clips[currentIdx];
      if (!currentItem) return;

      stopPolling();
      onClipWatchedRef.current(currentItem.clipKey);

      // 구간 반복 모드인 경우 현재 클립 시작으로 seekTo
      if (isLoopingRef.current) {
        const player = playerRef.current;
        if (player) {
          armTransitionLock(1800);
          const { start } = activeBoundsRef.current;
          setCurrentTime(start);
          player.seekTo(start, true);
          player.playVideo();
        }
        return;
      }

      // 자동 정주행이 꺼져 있으면 정지
      if (!autoAdvanceRef.current) {
        setLifecycle('ended');
        try {
          playerRef.current?.pauseVideo();
        } catch {
          // 무시
        }
        return;
      }

      // 다음 클립 또는 다음 게임으로 자동 전환
      const nextIdx = currentIdx + 1;
      if (nextIdx < clips.length) {
        executeClipPlayback(nextIdx, { fromUserGesture: false, fallbackIndex: -1 });
      } else {
        setLifecycle('ended');
        pushToast('success', '1996~2003 명작 게임 정주행의 모든 장면을 완주했습니다!');
      }
    },
    [armTransitionLock, executeClipPlayback, pushToast, stopPolling],
  );

  // PLAYING(1) 상태 전용 200ms 폴링 시작
  const startPolling = useCallback(() => {
    stopPolling();
    pollIntervalRef.current = window.setInterval(() => {
      const player = playerRef.current;
      if (!player) return;

      let state = -1;
      let t = 0;
      try {
        state = player.getPlayerState();
        t = player.getCurrentTime();
      } catch {
        return;
      }

      // PLAYING(1) 상태가 아니면 폴링 중단
      if (state !== 1) {
        stopPolling();
        return;
      }

      const { start, end } = activeBoundsRef.current;
      setCurrentTime(t);

      // 전환 직후에는 새 클립 구간에 실제로 안착했을 때 잠금 해제
      if (isTransitioningRef.current) {
        if (t >= start - 2 && t < end - 1) {
          isTransitioningRef.current = false;
          clearTransitionTimer();
          setLifecycle('playing');
          hasPlayedCurrentClipRef.current = true;
        }
        return;
      }

      hasPlayedCurrentClipRef.current = true;

      // 구간 종료 0.35초 전 선제 감지로 ENDED(0)와 경합 없이 깔끔하게 전환
      if (t >= end - 0.35) {
        handleClipCompleted('poll');
      }
    }, 200);
  }, [clearTransitionTimer, handleClipCompleted, stopPolling]);

  // onError(2, 5, 100, 101, 150, 153) 발생 시 예비 영상 자동 전환 또는 다음 클립 스킵
  const handlePlayerError = useCallback(
    (code: number) => {
      stopPolling();
      setLastErrorCode(code);
      setLifecycle('error');

      const clips = flatClipsRef.current;
      const currentIdx = activeFlatIndexRef.current;
      const item = clips[currentIdx];
      if (!item) return;

      const reason = getYouTubeErrorDescription(code);
      const nextFallbackIdx = fallbackAttemptRef.current + 1;

      if (RECOVERABLE_ERROR_CODES.has(code) && nextFallbackIdx < item.game.fallbackVideoIds.length) {
        const nextVid = item.game.fallbackVideoIds[nextFallbackIdx];
        pushToast(
          'warn',
          `${item.game.title}: ${reason} — 예비 영상(${nextVid})으로 자동 전환합니다.`,
        );
        executeClipPlayback(currentIdx, {
          fromUserGesture: false,
          fallbackIndex: nextFallbackIdx,
          resetErrorStreak: false,
        });
        return;
      }

      // 예비 영상도 모두 실패했거나 없는 경우 다음 게임/클립으로 안전 스킵 (연속 차단 환경에서 무한 연쇄 스킵 방지)
      consecutiveErrorSkipsRef.current += 1;
      if (consecutiveErrorSkipsRef.current >= 2) {
        pushToast(
          'error',
          `${reason}가 연속 발생해 자동 스킵을 멈췄습니다. 우측 하단 '유튜브 원본 전체 보기'로 감상하거나 편집기에서 다른 영상으로 교체할 수 있습니다.`,
        );
        isTransitioningRef.current = false;
        return;
      }

      // 같은 게임의 동일 실패 영상을 반복 시도하지 않도록 다음 게임의 첫 클립을 우선 탐색
      let nextIdx = clips.findIndex((c, idx) => idx > currentIdx && c.game.gameId !== item.game.gameId);
      if (nextIdx === -1) {
        nextIdx = currentIdx + 1 < clips.length ? currentIdx + 1 : -1;
      }

      if (nextIdx !== -1) {
        pushToast(
          'warn',
          `${item.game.title}: ${reason} — 재생 가능한 예비 영상이 없어 '${clips[nextIdx].game.title}'(으)로 건너뜁니다.`,
        );
        executeClipPlayback(nextIdx, {
          fromUserGesture: false,
          fallbackIndex: -1,
          resetErrorStreak: false,
        });
      } else {
        pushToast('error', `${item.game.title}: ${reason} — 더 이상 건너뛸 다음 장면이 없습니다.`);
        isTransitioningRef.current = false;
      }
    },
    [executeClipPlayback, pushToast, stopPolling],
  );

  // YouTube IFrame Player API 로드 및 바닐라 자식 노드에 플레이어 생성 (iOS Chrome/Safari onReady 레이스 방지)
  useEffect(() => {
    const container = playerContainerRef.current;
    if (!initialVideoId || !container) return;

    let cancelled = false;

    const enforceIframePolicy = (iframe: HTMLIFrameElement | null | undefined) => {
      if (!iframe) return;
      iframe.id = 'yt-stitch-iframe';
      iframe.title = '1996~2003 명작 게임 유튜브 가상 짜깁기 플레이어';
      iframe.className = 'block h-full w-full border-0';
      iframe.setAttribute('referrerpolicy', 'strict-origin-when-cross-origin');
      iframe.setAttribute(
        'allow',
        'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share',
      );
      iframe.setAttribute('allowfullscreen', '');
    };

    loadYouTubeIframeAPI()
      .then((YT) => {
        if (cancelled) return;

        container.innerHTML = '';
        const mountNode = document.createElement('div');
        mountNode.id = 'yt-stitch-iframe';
        container.appendChild(mountNode);

        const player = new YT.Player(mountNode, {
          width: '100%',
          height: '100%',
          videoId: initialVideoId,
          playerVars: {
            playsinline: 1,
            enablejsapi: 1,
            rel: 0,
            origin: window.location.origin,
          },
          events: {
            onReady: (event) => {
              if (cancelled) return;
              playerRef.current = event.target;
              try {
                enforceIframePolicy(event.target.getIframe());
              } catch {
                // 무시
              }
              setIsPlayerReady(true);
              setLifecycle('ready');

              const firstItem = flatClipsRef.current[activeFlatIndexRef.current];
              if (firstItem) {
                loadedVideoIdRef.current = firstItem.resolvedVideoId;
                setActiveVideoId(firstItem.resolvedVideoId);
                activeBoundsRef.current = {
                  start: firstItem.clip.startSeconds,
                  end: firstItem.clip.endSeconds,
                };
              }

              // 사용자가 API 준비 직전에 시작 버튼을 이미 눌렀다면 즉시 재생 실행
              if (pendingStartIndexRef.current !== null) {
                const pending = pendingStartIndexRef.current;
                pendingStartIndexRef.current = null;
                executeClipPlayback(pending, { fromUserGesture: true });
              }
            },
            onStateChange: (event) => {
              if (cancelled) return;
              const state = event.data;
              if (state === 1) {
                // PLAYING(1)
                setAutoplayBlocked(false);
                consecutiveErrorSkipsRef.current = 0;

                // 예비 영상 재생 시 실제 영상 길이가 예상 종료 시각보다 짧으면 안전 보정
                if (fallbackAttemptRef.current >= 0) {
                  try {
                    const dur = event.target.getDuration();
                    if (dur > 5 && activeBoundsRef.current.end > dur - 1) {
                      activeBoundsRef.current.end = Math.floor(dur - 1);
                    }
                  } catch {
                    // 무시
                  }
                }

                // 현재 시각이 새 클립 범위 안이면 즉시 전환 잠금 해제
                try {
                  const now = event.target.getCurrentTime();
                  setCurrentTime(now);
                  if (now >= activeBoundsRef.current.start - 2 && now < activeBoundsRef.current.end - 1) {
                    isTransitioningRef.current = false;
                    clearTransitionTimer();
                    hasPlayedCurrentClipRef.current = true;
                  }
                } catch {
                  // 무시
                }
                setLifecycle(isTransitioningRef.current ? 'transitioning' : 'playing');
                startPolling();
              } else if (state === 2) {
                // PAUSED(2)
                stopPolling();
                if (!isTransitioningRef.current) {
                  setLifecycle('paused');
                }
              } else if (state === 3) {
                // BUFFERING(3)
                stopPolling();
                if (!isTransitioningRef.current) {
                  setLifecycle('buffering');
                }
              } else if (state === 0) {
                // ENDED(0) — 전환 중이거나 아직 재생 시작 전 발생한 중복 발화 차단
                stopPolling();
                if (!isTransitioningRef.current && hasPlayedCurrentClipRef.current) {
                  handleClipCompleted('ended');
                }
              }
            },
            onError: (event) => {
              if (cancelled) return;
              handlePlayerError(event.data);
            },
            onAutoplayBlocked: () => {
              if (cancelled) return;
              stopPolling();
              isTransitioningRef.current = false;
              setAutoplayBlocked(true);
              setLifecycle('paused');
              pushToast(
                'warn',
                '브라우저 자동재생 정책으로 재생이 일시 차단되었습니다. 아래 "소리 켜고 바로 재생" 버튼을 눌러 주세요.',
              );
            },
          },
        });

        playerRef.current = player;
        enforceIframePolicy(container.querySelector('iframe'));
      })
      .catch(() => {
        if (!cancelled) {
          setLifecycle('error');
          pushToast('error', 'YouTube IFrame Player API를 불러오는 중 문제가 발생했습니다.');
        }
      });

    return () => {
      cancelled = true;
      stopPolling();
      clearTransitionTimer();
      try {
        playerRef.current?.destroy();
      } catch {
        // 무시
      }
      playerRef.current = null;
      container.innerHTML = '';
    };
    // 최초 videoId 확정 시 1회만 플레이어 인스턴스를 생성합니다.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialVideoId]);

  // 재생 시작 전 필터/선택이 바뀐 경우 구간 ref만 조용히 동기화
  useEffect(() => {
    const item = flatClips[activeFlatIndex];
    if (item && !hasStartedSession) {
      activeBoundsRef.current = {
        start: item.clip.startSeconds,
        end: item.clip.endSeconds,
      };
    }
  }, [activeFlatIndex, flatClips, hasStartedSession]);

  const startBingeFromIndex = useCallback(
    (targetIndex: number) => {
      executeClipPlayback(targetIndex, { fromUserGesture: true, fallbackIndex: -1 });
    },
    [executeClipPlayback],
  );

  const selectAndPlayClip = useCallback(
    (targetIndex: number) => {
      executeClipPlayback(targetIndex, { fromUserGesture: true, fallbackIndex: -1 });
    },
    [executeClipPlayback],
  );

  const togglePlayPause = useCallback(() => {
    const player = playerRef.current;
    if (!player || !isPlayerReady) {
      startBingeFromIndex(activeFlatIndexRef.current);
      return;
    }
    if (!hasStartedSession) {
      startBingeFromIndex(activeFlatIndexRef.current);
      return;
    }
    try {
      const state = player.getPlayerState();
      if (state === 1) {
        player.pauseVideo();
      } else {
        setAutoplayBlocked(false);
        player.unMute();
        player.playVideo();
      }
    } catch {
      startBingeFromIndex(activeFlatIndexRef.current);
    }
  }, [hasStartedSession, isPlayerReady, startBingeFromIndex]);

  const playPreviousClip = useCallback(() => {
    const prev = activeFlatIndexRef.current - 1;
    if (prev >= 0) {
      executeClipPlayback(prev, { fromUserGesture: true, fallbackIndex: -1 });
    }
  }, [executeClipPlayback]);

  const playNextClip = useCallback(() => {
    const next = activeFlatIndexRef.current + 1;
    if (next < flatClipsRef.current.length) {
      executeClipPlayback(next, { fromUserGesture: true, fallbackIndex: -1 });
    }
  }, [executeClipPlayback]);

  const seekWithinActiveClip = useCallback(
    (targetSeconds: number) => {
      const player = playerRef.current;
      const { start, end } = activeBoundsRef.current;
      const clamped = Math.max(start, Math.min(end - 0.5, targetSeconds));
      setCurrentTime(clamped);
      if (player && isPlayerReady) {
        try {
          player.seekTo(clamped, true);
        } catch {
          // 무시
        }
      }
    },
    [isPlayerReady],
  );

  const retryUnmutedPlayback = useCallback(() => {
    const player = playerRef.current;
    setAutoplayBlocked(false);
    if (!player) {
      startBingeFromIndex(activeFlatIndexRef.current);
      return;
    }
    try {
      player.unMute();
      player.setVolume(100);
      player.playVideo();
    } catch {
      startBingeFromIndex(activeFlatIndexRef.current);
    }
  }, [startBingeFromIndex]);

  const currentClipCandidate = flatClips[activeFlatIndex];
  const displayedVideoId = hasStartedSession
    ? activeVideoId
    : (currentClipCandidate?.resolvedVideoId ?? activeVideoId);
  const displayedCurrentTime = hasStartedSession
    ? currentTime
    : (currentClipCandidate?.clip.startSeconds ?? currentTime);

  return {
    playerContainerRef,
    initialVideoId,
    lifecycle,
    hasStartedSession,
    isPlayerReady,
    currentTime: displayedCurrentTime,
    activeVideoId: displayedVideoId,
    usingFallbackIndex,
    autoplayBlocked,
    lastErrorCode,
    toasts,
    dismissToast,
    startBingeFromIndex,
    selectAndPlayClip,
    togglePlayPause,
    playPreviousClip,
    playNextClip,
    seekWithinActiveClip,
    retryUnmutedPlayback,
  };
}
