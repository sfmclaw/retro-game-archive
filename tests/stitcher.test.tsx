// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { act, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useYouTubeStitcher, type UseYouTubeStitcherResult } from '../src/hooks/useYouTubeStitcher';
import type { FlatClipItem, GameEntry } from '../src/types/playlist';
import { validateAndSanitizePlaylist } from '../src/utils/storage';
import { extractYouTubeVideoId, formatTime, parseTimeInput } from '../src/utils/time';

interface MockEvents {
  onReady?: (e: { target: MockPlayer; data: number }) => void;
  onStateChange?: (e: { target: MockPlayer; data: number }) => void;
  onError?: (e: { target: MockPlayer; data: number }) => void;
  onAutoplayBlocked?: (e: { target: MockPlayer; data: number }) => void;
}

class MockPlayer {
  currentTime = 0;
  duration = 600;
  playerState = -1;
  loadVideoByIdCalls: Array<{ videoId: string; startSeconds?: number; endSeconds?: number }> = [];
  seekToCalls: Array<{ seconds: number; allowSeekAhead?: boolean }> = [];
  playCalls = 0;
  pauseCalls = 0;
  unMuteCalls = 0;
  volumeCalls: number[] = [];
  private iframeEl: HTMLIFrameElement;

  constructor(iframeEl: HTMLIFrameElement) {
    this.iframeEl = iframeEl;
  }

  loadVideoById(args: { videoId: string; startSeconds?: number; endSeconds?: number }) {
    this.loadVideoByIdCalls.push(args);
    this.currentTime = args.startSeconds ?? 0;
  }

  cueVideoById(args: { videoId: string; startSeconds?: number; endSeconds?: number }) {
    this.currentTime = args.startSeconds ?? 0;
  }

  playVideo() {
    this.playCalls += 1;
  }

  pauseVideo() {
    this.pauseCalls += 1;
    this.playerState = 2;
  }

  seekTo(seconds: number, allowSeekAhead?: boolean) {
    this.seekToCalls.push({ seconds, allowSeekAhead });
    this.currentTime = seconds;
  }

  getCurrentTime() {
    return this.currentTime;
  }

  getDuration() {
    return this.duration;
  }

  getPlayerState() {
    return this.playerState;
  }

  unMute() {
    this.unMuteCalls += 1;
  }

  setVolume(v: number) {
    this.volumeCalls.push(v);
  }

  getIframe() {
    return this.iframeEl;
  }

  destroy() {
    // 모의 정리
  }
}

const SAMPLE_GAMES: GameEntry[] = [
  {
    gameId: 'game-a',
    title: '창세기전 2',
    year: 1996,
    platform: 'PC (DOS)',
    genre: 'SRPG',
    videoId: 'AAAAAAAAAAA',
    fallbackVideoIds: ['BBBBBBBBBBB', 'CCCCCCCCCCC'],
    clips: [
      {
        startSeconds: 0,
        endSeconds: 60,
        sceneType: '오프닝',
        clipTitle: '오프닝',
        nostalgiaNote: '추억 해설 1',
      },
      {
        startSeconds: 120,
        endSeconds: 180,
        sceneType: '명장면',
        clipTitle: '명장면',
        nostalgiaNote: '추억 해설 2',
      },
    ],
  },
  {
    gameId: 'game-b',
    title: '바람의 나라',
    year: 1996,
    platform: 'PC (Windows)',
    genre: 'MMORPG',
    videoId: 'DDDDDDDDDDD',
    fallbackVideoIds: ['EEEEEEEEEEE'],
    clips: [
      {
        startSeconds: 10,
        endSeconds: 70,
        sceneType: '오프닝',
        clipTitle: '국내성 첫걸음',
        nostalgiaNote: '추억 해설 3',
      },
    ],
  },
];

function buildFlatClips(games: GameEntry[]): FlatClipItem[] {
  const out: FlatClipItem[] = [];
  games.forEach((game, gameIndex) => {
    game.clips.forEach((clip, clipIndex) => {
      out.push({
        clipKey: `${game.gameId}::${clipIndex}`,
        flatIndex: out.length,
        gameIndex,
        clipIndex,
        game,
        clip,
        resolvedVideoId: clip.videoId ?? game.videoId,
      });
    });
  });
  return out;
}

describe('1996~2003 명작 게임 플레이리스트 데이터 및 유틸리티 검증', () => {
  it('public/data/playlist.json이 12편·48클립 스키마를 충족하고 YouTube 통계 필드가 없어야 한다', () => {
    const filePath = path.resolve(process.cwd(), 'public/data/playlist.json');
    const rawText = readFileSync(filePath, 'utf-8');
    const rawJson = JSON.parse(rawText);

    // 금지된 YouTube API 통계 키가 파일 원문 어디에도 없어야 함
    for (const forbidden of ['viewCount', 'likeCount', 'commentCount', 'subscriberCount']) {
      expect(rawText.includes(`"${forbidden}"`)).toBe(false);
    }

    const { data, error } = validateAndSanitizePlaylist(rawJson);
    expect(error).toBeNull();
    expect(data).not.toBeNull();
    expect(data!.games).toHaveLength(12);

    const totalClips = data!.games.reduce((sum, g) => sum + g.clips.length, 0);
    expect(totalClips).toBe(48);

    // 연도순 정렬 및 fallbackVideoIds 1~2개 확인
    for (let i = 0; i < data!.games.length; i += 1) {
      const g = data!.games[i];
      expect(g.year).toBeGreaterThanOrEqual(1996);
      expect(g.year).toBeLessThanOrEqual(2003);
      expect(g.fallbackVideoIds.length).toBeGreaterThanOrEqual(1);
      if (i > 0) {
        expect(g.year).toBeGreaterThanOrEqual(data!.games[i - 1].year);
      }
      for (const c of g.clips) {
        expect(c.endSeconds).toBeGreaterThan(c.startSeconds);
        expect(c.nostalgiaNote.length).toBeGreaterThan(20);
      }
    }
  });

  it('유튜브 URL 파싱과 MM:SS / H:MM:SS 시간 변환이 정확히 동작해야 한다', () => {
    expect(extractYouTubeVideoId('https://www.youtube.com/watch?v=tSqzhSI9PsU&t=42s')).toBe('tSqzhSI9PsU');
    expect(extractYouTubeVideoId('https://youtu.be/3qqGJYtFymU?si=abc')).toBe('3qqGJYtFymU');
    expect(extractYouTubeVideoId('https://www.youtube.com/embed/uMx24MNfn_M')).toBe('uMx24MNfn_M');
    expect(extractYouTubeVideoId('4tiEoA8Sgrs')).toBe('4tiEoA8Sgrs');
    expect(extractYouTubeVideoId('not-a-valid-url')).toBeNull();

    expect(parseTimeInput('02:30')).toBe(150);
    expect(parseTimeInput('1:25:19')).toBe(5119);
    expect(parseTimeInput('99:99')).toBeNull();
    expect(formatTime(150)).toBe('02:30');
    expect(formatTime(5119)).toBe('1:25:19');
  });
});

describe('YouTube 가상 짜깁기(Virtual Stitching) 하이브리드 상태 머신 검증', () => {
  let mockPlayer: MockPlayer | null = null;
  let capturedEvents: MockEvents = {};
  let latestHook: UseYouTubeStitcherResult | null = null;

  beforeEach(() => {
    vi.useFakeTimers();
    mockPlayer = null;
    capturedEvents = {};
    latestHook = null;

    // 전역 window.YT 모의 객체 주입
    (window as unknown as { YT: unknown }).YT = {
      PlayerState: { UNSTARTED: -1, ENDED: 0, PLAYING: 1, PAUSED: 2, BUFFERING: 3, CUED: 5 },
      Player: class {
        constructor(el: HTMLIFrameElement, cfg: { events?: MockEvents }) {
          mockPlayer = new MockPlayer(el);
          capturedEvents = cfg.events ?? {};
          return mockPlayer;
        }
      },
    };
  });

  afterEach(() => {
    vi.useRealTimers();
    delete (window as unknown as { YT?: unknown }).YT;
  });

  function mountHarness(options?: { isLooping?: boolean; autoAdvance?: boolean }) {
    const flatClips = buildFlatClips(SAMPLE_GAMES);
    const watched: string[] = [];
    let currentIndex = 0;

    function Harness({ activeIndex, loop, auto }: { activeIndex: number; loop: boolean; auto: boolean }) {
      const hook = useYouTubeStitcher({
        flatClips,
        activeFlatIndex: activeIndex,
        isLooping: loop,
        autoAdvance: auto,
        onActiveFlatIndexChange: (next) => {
          currentIndex = next;
          rerender(<Harness activeIndex={currentIndex} loop={loop} auto={auto} />);
        },
        onClipWatched: (k) => {
          watched.push(k);
        },
      });
      latestHook = hook;
      return hook.initialIframeSrc ? (
        <iframe
          ref={hook.iframeRef}
          src={hook.initialIframeSrc}
          referrerPolicy="strict-origin-when-cross-origin"
          title="test-iframe"
        />
      ) : null;
    }

    const { rerender } = render(
      <Harness
        activeIndex={0}
        loop={options?.isLooping ?? false}
        auto={options?.autoAdvance ?? true}
      />,
    );

    act(() => {
      capturedEvents.onReady?.({ target: mockPlayer!, data: 0 });
    });

    return {
      getCurrentIndex: () => currentIndex,
      watched,
    };
  }

  it('정주행 시작 → 동일 videoId seekTo 전환(중복 스킵 방지) → 다음 게임 loadVideoById 전환이 정확히 동작한다', async () => {
    const { getCurrentIndex, watched } = mountHarness();
    await act(async () => {
      await Promise.resolve();
    });

    // 1) 정주행 시작: 음소거 해제 + 객체 문법 loadVideoById 호출
    act(() => {
      latestHook!.startBingeFromIndex(0);
    });
    expect(mockPlayer!.unMuteCalls).toBe(1);
    expect(mockPlayer!.volumeCalls).toEqual([100]);
    expect(mockPlayer!.loadVideoByIdCalls).toHaveLength(1);
    expect(mockPlayer!.loadVideoByIdCalls[0]).toEqual({
      videoId: 'AAAAAAAAAAA',
      startSeconds: 0,
      endSeconds: 180,
    });

    // 2) PLAYING(1) 진입 후 200ms 폴링으로 Clip 1 종료 직전 도달
    act(() => {
      mockPlayer!.playerState = 1;
      mockPlayer!.currentTime = 5;
      capturedEvents.onStateChange?.({ target: mockPlayer!, data: 1 });
    });
    expect(latestHook!.lifecycle).toBe('playing');

    // 종료 시각 도달(59.8s >= 60 - 0.35) + 동시에 ENDED(0)가 중복 발화해도 Clip 2(인덱스 1)로 1회만 이동해야 함
    act(() => {
      mockPlayer!.currentTime = 59.8;
      vi.advanceTimersByTime(200);
      // ENDED(0) 중복 발화 시뮬레이션
      mockPlayer!.playerState = 0;
      capturedEvents.onStateChange?.({ target: mockPlayer!, data: 0 });
    });

    expect(getCurrentIndex()).toBe(1); // Clip 3(인덱스 2)로 중복 스킵되지 않아야 함!
    expect(watched).toContain('game-a::0');
    // 동일 videoId이므로 loadVideoById가 아니라 seekTo(120, true) 사용
    expect(mockPlayer!.loadVideoByIdCalls).toHaveLength(1);
    expect(mockPlayer!.seekToCalls[0]).toEqual({ seconds: 120, allowSeekAhead: true });

    // 3) Clip 2 정상 재생 후 종료 시 다음 게임(game-b, 다른 videoId)으로 loadVideoById 전환
    act(() => {
      mockPlayer!.playerState = 1;
      mockPlayer!.currentTime = 122;
      capturedEvents.onStateChange?.({ target: mockPlayer!, data: 1 });
    });
    act(() => {
      mockPlayer!.currentTime = 179.8;
      vi.advanceTimersByTime(200);
      capturedEvents.onStateChange?.({ target: mockPlayer!, data: 0 });
    });

    expect(getCurrentIndex()).toBe(2);
    expect(watched).toContain('game-a::1');
    expect(mockPlayer!.loadVideoByIdCalls).toHaveLength(2);
    expect(mockPlayer!.loadVideoByIdCalls[1]).toEqual({
      videoId: 'DDDDDDDDDDD',
      startSeconds: 10,
      endSeconds: 70,
    });
  });

  it('onError(150) 발생 시 fallbackVideoIds를 순차 시도한 뒤 다음 게임으로 안전 스킵한다', async () => {
    const { getCurrentIndex } = mountHarness();
    await act(async () => {
      await Promise.resolve();
    });

    act(() => {
      latestHook!.startBingeFromIndex(0);
    });

    // 주 영상 오류 -> fallback #1(BBBBBBBBBBB) 자동 전환
    act(() => {
      capturedEvents.onError?.({ target: mockPlayer!, data: 150 });
    });
    expect(mockPlayer!.loadVideoByIdCalls.at(-1)?.videoId).toBe('BBBBBBBBBBB');
    expect(getCurrentIndex()).toBe(0);

    // fallback #1 오류 -> fallback #2(CCCCCCCCCCC) 자동 전환
    act(() => {
      capturedEvents.onError?.({ target: mockPlayer!, data: 101 });
    });
    expect(mockPlayer!.loadVideoByIdCalls.at(-1)?.videoId).toBe('CCCCCCCCCCC');
    expect(getCurrentIndex()).toBe(0);

    // fallback #2까지 오류 -> 다음 게임(game-b, 인덱스 2)으로 자동 스킵
    act(() => {
      capturedEvents.onError?.({ target: mockPlayer!, data: 100 });
    });
    expect(getCurrentIndex()).toBe(2);
    expect(mockPlayer!.loadVideoByIdCalls.at(-1)?.videoId).toBe('DDDDDDDDDDD');
  });

  it('onAutoplayBlocked 발생 시 안내 상태를 표시하고 소리 켜고 재시도가 동작한다', async () => {
    mountHarness();
    await act(async () => {
      await Promise.resolve();
    });

    act(() => {
      capturedEvents.onAutoplayBlocked?.({ target: mockPlayer!, data: 0 });
    });
    expect(latestHook!.autoplayBlocked).toBe(true);

    act(() => {
      latestHook!.retryUnmutedPlayback();
    });
    expect(latestHook!.autoplayBlocked).toBe(false);
    expect(mockPlayer!.unMuteCalls).toBeGreaterThanOrEqual(1);
    expect(mockPlayer!.playCalls).toBeGreaterThanOrEqual(1);
  });
});
