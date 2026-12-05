import {
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  Pause,
  Play,
  Repeat,
  RotateCcw,
  SkipBack,
  SkipForward,
  Volume2,
  X,
} from 'lucide-react';
import type { FlatClipItem, PlayerLifecycle, SceneType, StitchToast } from '../types/playlist';
import { buildYouTubeWatchUrl, formatTime } from '../utils/time';

interface PlayerStageProps {
  iframeRef: React.RefObject<HTMLIFrameElement | null>;
  initialIframeSrc: string | null;
  activeItem: FlatClipItem | null;
  totalFilteredClips: number;
  lifecycle: PlayerLifecycle;
  hasStartedSession: boolean;
  isPlayerReady: boolean;
  currentTime: number;
  activeVideoId: string;
  usingFallbackIndex: number;
  autoplayBlocked: boolean;
  isLooping: boolean;
  autoAdvance: boolean;
  isCurrentWatched: boolean;
  resumeClipItem: FlatClipItem | null;
  toasts: StitchToast[];
  onStartBinge: () => void;
  onResumeLastClip: () => void;
  onTogglePlayPause: () => void;
  onPreviousClip: () => void;
  onNextClip: () => void;
  onToggleLoop: () => void;
  onToggleAutoAdvance: () => void;
  onToggleWatched: () => void;
  onSeekWithinClip: (seconds: number) => void;
  onRetryUnmuted: () => void;
  onDismissToast: (id: number) => void;
}

function getSceneBadgeStyle(sceneType: SceneType): string {
  switch (sceneType) {
    case '오프닝':
      return 'border-[#6d8fa8]/40 bg-[#6d8fa8]/15 text-[#9bc0dc]';
    case '명장면':
      return 'border-[#d49b35]/40 bg-[#d49b35]/15 text-[#e8ba62]';
    case '보스전':
      return 'border-[#c94a2f]/45 bg-[#c94a2f]/15 text-[#ef836b]';
    case '엔딩':
      return 'border-[#6f9469]/45 bg-[#6f9469]/15 text-[#9bc494]';
  }
}

function getLifecycleLabel(lifecycle: PlayerLifecycle): string {
  switch (lifecycle) {
    case 'loading-api':
      return '플레이어 준비 중';
    case 'ready':
      return '상영 대기';
    case 'playing':
      return '상영 중';
    case 'paused':
      return '일시정지';
    case 'buffering':
      return '버퍼링 중';
    case 'transitioning':
      return '다음 장면 전환 중';
    case 'ended':
      return '구간 종료';
    case 'error':
      return '영상 오류 복구 중';
  }
}

/**
 * 상영관 메인 스테이지 컴포넌트.
 * [핵심 정책 준수] 16:9 YouTube IFrame 플레이어 영역 위에는 어떠한 오버레이·자막·배지·버튼도
 * 절대 겹치지 않으며, 모든 컨트롤·해설·알림은 플레이어 바깥(상단 또는 하단)에만 배치합니다.
 */
export function PlayerStage({
  iframeRef,
  initialIframeSrc,
  activeItem,
  totalFilteredClips,
  lifecycle,
  hasStartedSession,
  isPlayerReady,
  currentTime,
  activeVideoId,
  usingFallbackIndex,
  autoplayBlocked,
  isLooping,
  autoAdvance,
  isCurrentWatched,
  resumeClipItem,
  toasts,
  onStartBinge,
  onResumeLastClip,
  onTogglePlayPause,
  onPreviousClip,
  onNextClip,
  onToggleLoop,
  onToggleAutoAdvance,
  onToggleWatched,
  onSeekWithinClip,
  onRetryUnmuted,
  onDismissToast,
}: PlayerStageProps) {
  const clipStart = usingFallbackIndex >= 0 ? 0 : (activeItem?.clip.startSeconds ?? 0);
  const rawClipDuration = activeItem
    ? Math.max(10, activeItem.clip.endSeconds - activeItem.clip.startSeconds)
    : 60;
  const clipEnd = usingFallbackIndex >= 0 ? Math.min(rawClipDuration, 150) : (activeItem?.clip.endSeconds ?? 60);
  const clipDuration = Math.max(1, clipEnd - clipStart);
  const elapsedInClip = Math.max(0, Math.min(clipDuration, currentTime - clipStart));
  const progressPercent = Math.min(100, Math.max(0, (elapsedInClip / clipDuration) * 100));

  const watchOriginUrl = activeVideoId
    ? buildYouTubeWatchUrl(activeVideoId, clipStart)
    : 'https://www.youtube.com';

  return (
    <div className="flex flex-col gap-4">
      {/* 1. 플레이어 상단 비겹침 상영 헤더 바 */}
      <div className="archive-sheet rounded-lg p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#2d2923] pb-3">
          <div className="flex flex-wrap items-center gap-2">
            {activeItem && (
              <>
                <span className="font-mono-code rounded bg-[#241f19] px-2 py-0.5 text-xs font-semibold text-[#d49b35]">
                  {activeItem.game.year}
                </span>
                <span className="text-xs text-[#82796b]">{activeItem.game.platform}</span>
                <span className="text-xs text-[#413a31]">|</span>
                <span className="text-xs text-[#b4aa99]">{activeItem.game.genre}</span>
                <span
                  className={`rounded border px-2 py-0.5 text-[11px] font-semibold ${getSceneBadgeStyle(
                    activeItem.clip.sceneType,
                  )}`}
                >
                  {activeItem.clip.sceneType}
                </span>
              </>
            )}
          </div>

          <div className="flex items-center gap-2">
            {usingFallbackIndex >= 0 && (
              <span className="font-mono-code rounded border border-[#d49b35]/40 bg-[#d49b35]/10 px-2 py-0.5 text-[11px] text-[#e8ba62]">
                예비 영상 #{usingFallbackIndex + 1} 재생 중
              </span>
            )}
            <span
              id="player-lifecycle-status"
              className="font-mono-code rounded bg-[#211e19] px-2.5 py-0.5 text-[11px] text-[#b4aa99]"
            >
              {getLifecycleLabel(lifecycle)}
            </span>
          </div>
        </div>

        <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="font-editorial text-xl font-bold tracking-tight text-[#efe8dc] sm:text-2xl">
              {activeItem ? activeItem.game.title : '재생할 게임을 선택해 주세요'}
            </h2>
            <p className="mt-1 text-sm text-[#b4aa99]">
              {activeItem
                ? `${activeItem.clipIndex + 1}번째 장면 · ${activeItem.clip.clipTitle}`
                : '연대기 타임라인에서 작품을 선택하거나 정주행을 시작하세요.'}
            </p>
          </div>

          {/* 첫 화면에서도 플레이어 바깥에 선명히 노출되는 정주행 시작 CTA */}
          <div className="flex flex-wrap items-center gap-2">
            {!hasStartedSession ? (
              <button
                id="start-binge-btn"
                type="button"
                onClick={onStartBinge}
                disabled={!activeItem}
                className="inline-flex items-center gap-2 rounded-md bg-[#c94a2f] px-4 py-2.5 text-sm font-bold text-[#efe8dc] shadow-sm transition-colors hover:bg-[#df5b3f] disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Play className="h-4 w-4 fill-current" aria-hidden="true" />
                1996~2003 추억 정주행 시작
              </button>
            ) : (
              <button
                id="start-binge-btn"
                type="button"
                onClick={onStartBinge}
                className="inline-flex items-center gap-1.5 rounded-md border border-[#413a31] bg-[#211e19] px-3 py-2 text-xs font-semibold text-[#efe8dc] transition-colors hover:border-[#c94a2f] hover:bg-[#2a231e]"
              >
                <RotateCcw className="h-3.5 w-3.5 text-[#df5b3f]" aria-hidden="true" />
                처음부터 정주행
              </button>
            )}

            {!hasStartedSession && resumeClipItem && (
              <button
                id="resume-binge-btn"
                type="button"
                onClick={onResumeLastClip}
                className="inline-flex items-center gap-1.5 rounded-md border border-[#d49b35]/40 bg-[#231f18] px-3.5 py-2.5 text-xs font-semibold text-[#e8ba62] transition-colors hover:bg-[#2d271d]"
              >
                <Play className="h-3.5 w-3.5" aria-hidden="true" />
                이어보기 ({resumeClipItem.game.title})
              </button>
            )}
          </div>
        </div>
      </div>

      {/* 2. 순수 16:9 YouTube IFrame 플레이어 영역 — 오버레이/자막/배지/버튼 절대 금지 */}
      <div
        id="youtube-player-frame-wrapper"
        className="w-full overflow-hidden rounded-lg border border-[#3a332b] bg-black shadow-lg"
      >
        <div className="aspect-video w-full sm:min-h-[270px] lg:min-w-[480px]">
          {initialIframeSrc ? (
            <iframe
              ref={iframeRef}
              id="yt-stitch-iframe"
              title="1996~2003 명작 게임 유튜브 가상 짜깁기 플레이어"
              src={initialIframeSrc}
              className="block h-full w-full border-0"
              referrerPolicy="strict-origin-when-cross-origin"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
              allowFullScreen
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-sm text-[#82796b]">
              아카이브 플레이리스트를 불러오는 중입니다...
            </div>
          )}
        </div>
      </div>

      {/* 3. 자동재생 차단 안내 및 오류/예비영상 전환 토스트 (플레이어 바깥 하단 전용) */}
      {autoplayBlocked && (
        <div
          id="autoplay-blocked-banner"
          role="alert"
          className="flex flex-col gap-3 rounded-lg border border-[#d49b35]/50 bg-[#251f15] p-3.5 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex items-start gap-2.5 text-sm text-[#efe8dc]">
            <Volume2 className="mt-0.5 h-4 w-4 shrink-0 text-[#d49b35]" aria-hidden="true" />
            <div>
              <p className="font-semibold text-[#e8ba62]">브라우저 자동재생이 일시 차단되었습니다</p>
              <p className="mt-0.5 text-xs text-[#b4aa99]">
                오른쪽 &lsquo;소리 켜고 바로 재생&rsquo; 버튼을 누르면 원작 사운드와 함께 이어서 감상할 수 있습니다.
              </p>
            </div>
          </div>
          <button
            id="unmute-retry-btn"
            type="button"
            onClick={onRetryUnmuted}
            className="shrink-0 rounded-md bg-[#d49b35] px-3.5 py-2 text-xs font-bold text-[#141210] transition-colors hover:bg-[#e5ad48]"
          >
            소리 켜고 바로 재생
          </button>
        </div>
      )}

      {toasts.length > 0 && (
        <div aria-live="polite" className="flex flex-col gap-2">
          {toasts.map((toast) => (
            <div
              key={toast.id}
              className={`flex items-start justify-between gap-3 rounded-md border px-3.5 py-2.5 text-xs ${
                toast.level === 'error'
                  ? 'border-[#c94a2f]/60 bg-[#2a1916] text-[#f5b4a6]'
                  : toast.level === 'warn'
                    ? 'border-[#d49b35]/50 bg-[#251f15] text-[#edd091]'
                    : toast.level === 'success'
                      ? 'border-[#6f9469]/50 bg-[#192418] text-[#b4d6ae]'
                      : 'border-[#3b352d] bg-[#1e1b17] text-[#d5ccbe]'
              }`}
            >
              <div className="flex items-start gap-2">
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{toast.message}</span>
              </div>
              <button
                type="button"
                aria-label="알림 닫기"
                onClick={() => onDismissToast(toast.id)}
                className="shrink-0 opacity-75 hover:opacity-100"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}

      {/* 4. 가상 짜깁기 구간 타임코드 & 재생 컨트롤 바 (플레이어 하단 외부) */}
      <div className="archive-sheet rounded-lg p-4">
        {/* 구간 진행률 및 탐색 슬라이더 */}
        <div className="flex flex-col gap-2">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-mono-code text-[#b4aa99]">
              장면 구간{' '}
              <strong className="text-[#efe8dc]">
                {formatTime(clipStart)} — {formatTime(clipEnd)}
              </strong>
            </span>
            <span id="clip-timecode-display" className="font-mono-code text-[#d49b35]">
              {formatTime(elapsedInClip)} / {formatTime(clipDuration)} ({Math.round(progressPercent)}%)
            </span>
          </div>

          <input
            id="clip-seek-slider"
            type="range"
            aria-label="현재 장면 구간 내 재생 위치 이동"
            min={clipStart}
            max={Math.max(clipStart + 1, clipEnd)}
            step={1}
            value={Math.min(clipEnd, Math.max(clipStart, Math.floor(currentTime)))}
            onChange={(e) => onSeekWithinClip(Number(e.target.value))}
            disabled={!isPlayerReady || !activeItem}
            className="archive-range w-full"
          />
        </div>

        {/* 주요 컨트롤 버튼 묶음 */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[#2d2923] pt-3.5">
          <div className="flex flex-wrap items-center gap-2">
            <button
              id="ctrl-prev-clip"
              type="button"
              onClick={onPreviousClip}
              disabled={!activeItem || activeItem.flatIndex <= 0}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#3a332b] bg-[#211e19] px-3 py-2 text-xs font-medium text-[#efe8dc] transition-colors hover:bg-[#2c2720] disabled:cursor-not-allowed disabled:opacity-40"
            >
              <SkipBack className="h-3.5 w-3.5" aria-hidden="true" />
              이전 장면
            </button>

            <button
              id="ctrl-play-pause"
              type="button"
              onClick={onTogglePlayPause}
              disabled={!activeItem}
              className="inline-flex items-center gap-1.5 rounded-md bg-[#c94a2f] px-4 py-2 text-xs font-bold text-[#efe8dc] transition-colors hover:bg-[#df5b3f] disabled:opacity-40"
            >
              {lifecycle === 'playing' ? (
                <>
                  <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                  일시정지
                </>
              ) : (
                <>
                  <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                  {hasStartedSession ? '재생' : '정주행 재생'}
                </>
              )}
            </button>

            <button
              id="ctrl-next-clip"
              type="button"
              onClick={onNextClip}
              disabled={!activeItem || activeItem.flatIndex >= totalFilteredClips - 1}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#3a332b] bg-[#211e19] px-3 py-2 text-xs font-medium text-[#efe8dc] transition-colors hover:bg-[#2c2720] disabled:cursor-not-allowed disabled:opacity-40"
            >
              다음 장면
              <SkipForward className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              id="ctrl-loop-toggle"
              type="button"
              onClick={onToggleLoop}
              aria-pressed={isLooping}
              className={`inline-flex items-center gap-1.5 rounded-md border px-3 py-2 text-xs font-medium transition-colors ${
                isLooping
                  ? 'border-[#d49b35] bg-[#d49b35]/15 text-[#e8ba62]'
                  : 'border-[#3a332b] bg-[#211e19] text-[#b4aa99] hover:text-[#efe8dc]'
              }`}
            >
              <Repeat className="h-3.5 w-3.5" aria-hidden="true" />
              구간 반복
            </button>

            <button
              id="ctrl-auto-advance-toggle"
              type="button"
              onClick={onToggleAutoAdvance}
              aria-pressed={autoAdvance}
              className={`inline-flex items-center gap-1.5 rounded-md border px-3 py-2 text-xs font-medium transition-colors ${
                autoAdvance
                  ? 'border-[#6f9469]/70 bg-[#6f9469]/15 text-[#a7cfa0]'
                  : 'border-[#3a332b] bg-[#211e19] text-[#b4aa99] hover:text-[#efe8dc]'
              }`}
            >
              자동 정주행 {autoAdvance ? 'ON' : 'OFF'}
            </button>

            <button
              id="ctrl-watched-toggle"
              type="button"
              onClick={onToggleWatched}
              disabled={!activeItem}
              aria-pressed={isCurrentWatched}
              className={`inline-flex items-center gap-1.5 rounded-md border px-3 py-2 text-xs font-medium transition-colors ${
                isCurrentWatched
                  ? 'border-[#6f9469] bg-[#6f9469]/20 text-[#b4d6ae]'
                  : 'border-[#3a332b] bg-[#211e19] text-[#b4aa99] hover:text-[#efe8dc]'
              }`}
            >
              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
              {isCurrentWatched ? '시청 완료' : '완료 체크'}
            </button>

            <a
              id="ctrl-open-youtube-original"
              href={watchOriginUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-md border border-[#3a332b] bg-[#1a1814] px-3 py-2 text-xs font-medium text-[#d5ccbe] transition-colors hover:border-[#b4aa99] hover:text-white"
            >
              유튜브 원본 전체 보기
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            </a>
          </div>
        </div>
      </div>

      {/* 5. 잡지 칼럼 스타일 추억 해설 카드 (플레이어 하단 외부) */}
      {activeItem && (
        <article
          aria-label="현재 장면 추억 해설"
          className="archive-sheet rounded-lg border-l-4 border-l-[#c94a2f] p-4 sm:p-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono-code text-[11px] font-semibold tracking-widest text-[#d49b35]">
              ARCHIVE NOTE // 당시 게이머 추억 해설
            </span>
            <span className="font-mono-code text-[11px] text-[#82796b]">
              CLIP #{activeItem.flatIndex + 1} / {totalFilteredClips} · SOURCE {activeVideoId}
            </span>
          </div>
          <h3 className="font-editorial mt-2 text-base font-bold text-[#efe8dc] sm:text-lg">
            [{activeItem.clip.sceneType}] {activeItem.clip.clipTitle}
          </h3>
          <p className="mt-2.5 text-sm leading-7 text-[#cfc6b7]">{activeItem.clip.nostalgiaNote}</p>
        </article>
      )}
    </div>
  );
}
