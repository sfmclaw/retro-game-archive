import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Calendar,
  Check,
  ChevronDown,
  Cpu,
  Disc,
  Expand,
  Film,
  Grid2x2,
  Layers,
  Monitor,
  Quote,
  Share2,
  Star,
} from 'lucide-react';
import type { ArchiveGameEntry, FlatFrameItem, SceneType } from '../types/archive';
import { MagazineTipsBox } from './MagazineTipsBox';

interface MagazineStoryViewProps {
  filteredGames: ArchiveGameEntry[];
  flatFrames: FlatFrameItem[];
  activeGameId: string | null;
  crtScanlines: boolean;
  pixelCrisp: boolean;
  viewedFrameKeys: Set<string>;
  favoriteFrameKeys: Set<string>;
  onSelectGameIssue: (gameId: string) => void;
  onOpenInTheater: (flatIndex: number) => void;
  onOpenInLightbox: (flatIndex: number) => void;
  onToggleFavorite: (frameKey: string) => void;
  onMarkViewed: (frameKey: string) => void;
  onShareFrame: (item: FlatFrameItem) => void;
  onToggleCrt: () => void;
  onTogglePixelCrisp: () => void;
  onResetFilters: () => void;
}

const ACT_LABELS: Record<SceneType, { num: string; badge: string }> = {
  오프닝: {
    num: 'ACT 01',
    badge: 'border-[#6d8fa8]/45 bg-[#6d8fa8]/15 text-[#b4d4eb]',
  },
  명장면: {
    num: 'ACT 02',
    badge: 'border-[#d49b35]/45 bg-[#d49b35]/15 text-[#f3ca78]',
  },
  보스전: {
    num: 'ACT 03',
    badge: 'border-[#c94a2f]/50 bg-[#c94a2f]/20 text-[#f7ad9c]',
  },
  엔딩: {
    num: 'ACT 04',
    badge: 'border-[#6f9469]/50 bg-[#6f9469]/20 text-[#b4dfb0]',
  },
};

/**
 * 90년대 말 한국 PC 게임 잡지(게임챔프·PC파워진) 회고 특집 기사처럼
 * 작품별 4막(오프닝→명장면→보스전→엔딩) 대형 원작 스크린샷과 추억 해설을
 * 모바일·데스크톱 세로 스크롤로 편안하게 통독하는 스토리북 뷰.
 */
export function MagazineStoryView({
  filteredGames,
  flatFrames,
  activeGameId,
  crtScanlines,
  pixelCrisp,
  viewedFrameKeys,
  favoriteFrameKeys,
  onSelectGameIssue,
  onOpenInTheater,
  onOpenInLightbox,
  onToggleFavorite,
  onMarkViewed,
  onShareFrame,
  onToggleCrt,
  onTogglePixelCrisp,
  onResetFilters,
}: MagazineStoryViewProps) {
  const [readAllIssues, setReadAllIssues] = useState(false);
  const [visibleIssueLimit, setVisibleIssueLimit] = useState(5);
  const articleTopRef = useRef<HTMLElement | null>(null);

  // frameKey -> FlatFrameItem 빠른 조회 맵
  const flatByKey = useMemo(() => {
    const map = new Map<string, FlatFrameItem>();
    for (const item of flatFrames) {
      map.set(item.frameKey, item);
    }
    return map;
  }, [flatFrames]);

  const activeIssueIndex = useMemo(() => {
    if (filteredGames.length === 0) return 0;
    const idx = filteredGames.findIndex((g) => g.gameId === activeGameId);
    return idx >= 0 ? idx : 0;
  }, [activeGameId, filteredGames]);

  const gamesToRender = useMemo(() => {
    if (filteredGames.length === 0) return [];
    if (readAllIssues) return filteredGames.slice(0, visibleIssueLimit);
    return [filteredGames[activeIssueIndex]];
  }, [activeIssueIndex, filteredGames, readAllIssues, visibleIssueLimit]);

  // 스크롤로 실제 화면 중앙에 들어온 화보는 자동으로 감상 완료에 기록
  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return undefined;
    const nodes = document.querySelectorAll<HTMLElement>('[data-magazine-frame-key]');
    if (nodes.length === 0) return undefined;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            const key = (entry.target as HTMLElement).dataset.magazineFrameKey;
            if (key) onMarkViewed(key);
          }
        }
      },
      { threshold: 0.55 },
    );

    nodes.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [gamesToRender, onMarkViewed]);

  if (filteredGames.length === 0 || flatFrames.length === 0) {
    return (
      <section className="archive-sheet rounded-lg p-10 text-center">
        <p className="text-sm text-[#c5bba9]">
          선택한 필터 조건에 해당하는 특집호 화보가 없습니다.
        </p>
        <button
          type="button"
          onClick={onResetFilters}
          className="mt-3 rounded-md bg-[#c94a2f] px-4 py-2 text-xs font-semibold text-white hover:bg-[#df5b3f]"
        >
          전체 특집호 다시 보기
        </button>
      </section>
    );
  }

  const prevGame =
    activeIssueIndex > 0 ? filteredGames[activeIssueIndex - 1] : null;
  const nextGame =
    activeIssueIndex + 1 < filteredGames.length ? filteredGames[activeIssueIndex + 1] : null;

  const jumpToIssue = (gameId: string) => {
    onSelectGameIssue(gameId);
    if (articleTopRef.current && typeof articleTopRef.current.scrollIntoView === 'function') {
      articleTopRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <section
      ref={articleTopRef}
      id="magazine-story-view"
      aria-label="PC 게임 잡지 특집호 세로 통독 뷰"
      className="flex flex-col gap-5"
    >
      {/* 상단 특집호 컨트롤 바 */}
      <div className="archive-sheet flex flex-wrap items-center justify-between gap-2.5 rounded-lg px-3.5 py-3 sm:px-5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono-code text-[11px] font-semibold tracking-wider text-[#d49b35]">
            RETRO SPECIAL FEATURE
          </span>
          <label htmlFor="magazine-issue-select" className="sr-only">
            읽을 작품 특집호 선택
          </label>
          <select
            id="magazine-issue-select"
            value={filteredGames[activeIssueIndex]?.gameId ?? ''}
            disabled={readAllIssues}
            onChange={(e) => jumpToIssue(e.target.value)}
            className="rounded-md border border-[#3a332a] bg-[#141210] px-2.5 py-1.5 text-xs font-semibold text-[#f2ece1] focus:border-[#d49b35] focus:outline-none disabled:opacity-50"
          >
            {filteredGames.map((g, idx) => (
              <option key={g.gameId} value={g.gameId}>
                제{idx + 1}호 · [{g.year}] {g.title}
              </option>
            ))}
          </select>

          <button
            id="btn-magazine-all-games"
            type="button"
            onClick={() => setReadAllIssues((prev) => !prev)}
            className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors ${
              readAllIssues
                ? 'border-[#d49b35] bg-[#d49b35]/20 text-[#f3ca78]'
                : 'border-[#332e27] bg-[#211e19] text-[#c5bba9] hover:text-[#f2ece1]'
            }`}
          >
            <Layers className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              {readAllIssues
                ? `${filteredGames.length}편 연대기 연속 펼침 중`
                : `${filteredGames.length}편 연대기 연속 읽기`}
            </span>
          </button>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onToggleCrt}
            className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1.5 text-xs transition-colors ${
              crtScanlines
                ? 'border-[#6f9469] bg-[#6f9469]/20 text-[#b4dfb0]'
                : 'border-[#332e27] bg-[#211e19] text-[#c5bba9] hover:text-[#f2ece1]'
            }`}
          >
            <Monitor className="h-3.5 w-3.5" aria-hidden="true" />
            <span>CRT</span>
          </button>
          <button
            type="button"
            onClick={onTogglePixelCrisp}
            className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1.5 text-xs transition-colors ${
              pixelCrisp
                ? 'border-[#6d8fa8] bg-[#6d8fa8]/20 text-[#b6d5ec]'
                : 'border-[#332e27] bg-[#211e19] text-[#c5bba9] hover:text-[#f2ece1]'
            }`}
          >
            <Grid2x2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>도트 선명</span>
          </button>
        </div>
      </div>

      {/* 작품별 잡지 특집호 본문 */}
      {gamesToRender.map((game) => {
        const gameFrames = flatFrames.filter((f) => f.game.gameId === game.gameId);
        const viewedInGame = gameFrames.filter((f) => viewedFrameKeys.has(f.frameKey)).length;
        let figCounter = 0;

        return (
          <article
            key={game.gameId}
            id={`magazine-article-${game.gameId}`}
            className="archive-sheet overflow-hidden rounded-lg"
          >
            {/* 특집호 표지 마스트헤드 */}
            <header className="border-b border-[#2e2a24] bg-[#141210] px-4 py-5 sm:px-8 sm:py-7">
              <div className="mx-auto max-w-4xl">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#9b9182]">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono-code rounded bg-[#c94a2f] px-2 py-0.5 font-semibold text-white">
                      {game.year} MASTERPIECE
                    </span>
                    <span>{game.genre}</span>
                    <span>·</span>
                    <span>{game.platform}</span>
                  </div>
                  <span className="font-mono-code text-[#d49b35]">
                    수록 화보 {gameFrames.length}장 (감상 {viewedInGame}/{gameFrames.length})
                  </span>
                </div>

                <h2 className="font-editorial mt-2.5 break-keep text-2xl font-black tracking-tight text-[#f2ece1] sm:text-3xl">
                  {game.title}
                </h2>
                {game.originalTitle && (
                  <p className="font-mono-code mt-1 text-xs text-[#9b9182]">{game.originalTitle}</p>
                )}

                {/* 명대사 리드 인용구 */}
                <blockquote className="mt-4 flex items-start gap-2.5 rounded-md border border-[#2e2a24] bg-[#1a1714] px-3.5 py-3 sm:px-4">
                  <Quote className="mt-0.5 h-4 w-4 shrink-0 text-[#c94a2f]" aria-hidden="true" />
                  <p className="font-editorial break-keep text-sm font-semibold leading-relaxed text-[#f2ece1] sm:text-base">
                    {game.dossier.iconicQuote}
                  </p>
                </blockquote>

                {/* 잡지 회고 리드 칼럼 */}
                <p className="mt-4 break-keep text-sm leading-7 text-[#d8d0c3] sm:text-[15px]">
                  {game.dossier.magazineColumn}
                </p>

                {/* 당시 패키지 제원 요약 박스 */}
                <dl className="mt-4 grid grid-cols-2 gap-2 text-xs lg:grid-cols-4">
                  <div className="archive-inset rounded px-3 py-2">
                    <dt className="flex items-center gap-1 text-[10px] text-[#9b9182]">
                      <Calendar className="h-3 w-3 text-[#d49b35]" aria-hidden="true" />
                      출시 시기
                    </dt>
                    <dd className="mt-0.5 font-medium text-[#f2ece1]">{game.dossier.releaseDate}</dd>
                  </div>
                  <div className="archive-inset rounded px-3 py-2">
                    <dt className="text-[10px] text-[#9b9182]">개발 · 유통</dt>
                    <dd className="mt-0.5 font-medium text-[#f2ece1]">{game.dossier.developer}</dd>
                  </div>
                  <div className="archive-inset rounded px-3 py-2">
                    <dt className="flex items-center gap-1 text-[10px] text-[#9b9182]">
                      <Cpu className="h-3 w-3 text-[#6d8fa8]" aria-hidden="true" />
                      원작 해상도
                    </dt>
                    <dd className="font-mono-code mt-0.5 font-medium text-[#f2ece1]">
                      {game.dossier.nativeResolution}
                    </dd>
                  </div>
                  <div className="archive-inset rounded px-3 py-2">
                    <dt className="flex items-center gap-1 text-[10px] text-[#9b9182]">
                      <Disc className="h-3 w-3 text-[#6f9469]" aria-hidden="true" />
                      매체 사양
                    </dt>
                    <dd className="mt-0.5 font-medium text-[#f2ece1]">{game.dossier.mediaSpec}</dd>
                  </div>
                </dl>

                {/* 편집부 공략 팁 & 비기 메모 박스 */}
                {game.dossier.magazineTips.length > 0 && (
                  <div className="mt-4">
                    <MagazineTipsBox
                      id={`magazine-tips-${game.gameId}`}
                      gameTitle={game.title}
                      tips={game.dossier.magazineTips}
                    />
                  </div>
                )}
              </div>
            </header>

            {/* 4막(오프닝 → 명장면 → 보스전 → 엔딩) 세로 스토리 전개 */}
            <div className="mx-auto flex max-w-4xl flex-col gap-8 px-4 py-6 sm:px-8 sm:py-8">
              {game.scenes.map((scene) => {
                const sceneItems = scene.frames
                  .map((fr) => flatByKey.get(`${game.gameId}::${scene.sceneId}::${fr.id}`))
                  .filter((it): it is FlatFrameItem => Boolean(it));

                if (sceneItems.length === 0) return null;
                const actMeta = ACT_LABELS[scene.sceneType];

                return (
                  <section
                    key={scene.sceneId}
                    aria-label={`${game.title} ${scene.sceneType}`}
                    className="flex flex-col gap-4"
                  >
                    <div className="flex flex-col gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`font-mono-code rounded border px-2 py-0.5 text-[11px] font-semibold ${actMeta.badge}`}
                        >
                          {actMeta.num} · {scene.sceneType}
                        </span>
                        <span className="font-mono-code text-[11px] text-[#9b9182]">
                          원작 화보 {sceneItems.length}컷
                        </span>
                      </div>
                      <h3 className="font-editorial break-keep text-lg font-bold text-[#f2ece1] sm:text-xl">
                        {scene.sceneTitle}
                      </h3>
                      <p className="break-keep text-sm leading-7 text-[#cfc6b7]">
                        {scene.nostalgiaNote}
                      </p>
                    </div>

                    {/* 해당 막의 대형 4:3 원작 화보 플레이트 목록 */}
                    <div className="flex flex-col gap-5">
                      {sceneItems.map((item) => {
                        figCounter += 1;
                        const isFav = favoriteFrameKeys.has(item.frameKey);
                        const isViewed = viewedFrameKeys.has(item.frameKey);

                        return (
                          <figure
                            key={item.frameKey}
                            data-magazine-frame-key={item.frameKey}
                            className="overflow-hidden rounded-md border border-[#2e2a24] bg-[#13110e]"
                          >
                            <div className="museum-canvas relative flex aspect-[4/3] w-full items-center justify-center p-1.5 sm:p-3">
                              <div
                                className={`relative flex h-full w-full items-center justify-center ${
                                  crtScanlines ? 'crt-scanlines' : ''
                                }`}
                              >
                                <img
                                  src={item.frame.src}
                                  alt={`${game.title} ${scene.sceneType} — ${item.frame.caption}`}
                                  loading="lazy"
                                  decoding="async"
                                  onClick={() => onOpenInLightbox(item.flatIndex)}
                                  className={`max-h-full max-w-full cursor-zoom-in select-none rounded-[2px] border border-[#26221c] object-contain shadow-[0_10px_28px_rgba(0,0,0,0.6)] ${
                                    pixelCrisp ? 'pixel-crisp' : ''
                                  }`}
                                />
                              </div>
                            </div>

                            <figcaption className="flex flex-col gap-2.5 border-t border-[#26221d] bg-[#171411] px-3.5 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-4">
                              <div className="min-w-0">
                                <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                                  <span className="font-mono-code font-semibold text-[#d49b35]">
                                    FIG.{String(figCounter).padStart(2, '0')}
                                  </span>
                                  {item.frame.momentTag && (
                                    <span className="rounded bg-[#24201b] px-1.5 py-0.5 text-[#dfd8cb]">
                                      {item.frame.momentTag}
                                    </span>
                                  )}
                                  <span className="font-mono-code text-[#9b9182]">
                                    {item.frame.width}×{item.frame.height}
                                  </span>
                                  {isViewed && (
                                    <span className="inline-flex items-center gap-0.5 text-[#8eb987]">
                                      <Check className="h-3 w-3" aria-hidden="true" />
                                      감상
                                    </span>
                                  )}
                                </div>
                                <p className="mt-1 break-keep text-sm leading-relaxed text-[#f2ece1]">
                                  {item.frame.caption}
                                </p>
                              </div>

                              <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => onToggleFavorite(item.frameKey)}
                                  className={`inline-flex items-center gap-1 rounded border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                                    isFav
                                      ? 'border-[#d49b35] bg-[#d49b35]/20 text-[#f3ca78]'
                                      : 'border-[#332e27] bg-[#211e19] text-[#c5bba9] hover:text-[#f2ece1]'
                                  }`}
                                >
                                  <Star
                                    className="h-3.5 w-3.5"
                                    fill={isFav ? 'currentColor' : 'none'}
                                    aria-hidden="true"
                                  />
                                  <span>{isFav ? '스크랩됨' : '스크랩'}</span>
                                </button>

                                <button
                                  type="button"
                                  onClick={() => onShareFrame(item)}
                                  className="inline-flex items-center gap-1 rounded border border-[#332e27] bg-[#211e19] px-2.5 py-1.5 text-xs text-[#c5bba9] hover:text-[#f2ece1]"
                                >
                                  <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
                                  <span>공유</span>
                                </button>

                                <button
                                  type="button"
                                  onClick={() => onOpenInLightbox(item.flatIndex)}
                                  className="inline-flex items-center gap-1 rounded border border-[#332e27] bg-[#211e19] px-2.5 py-1.5 text-xs text-[#f2ece1] hover:border-[#d49b35]"
                                >
                                  <Expand className="h-3.5 w-3.5 text-[#d49b35]" aria-hidden="true" />
                                  <span>확대</span>
                                </button>

                                <button
                                  type="button"
                                  onClick={() => onOpenInTheater(item.flatIndex)}
                                  className="inline-flex items-center gap-1 rounded bg-[#26221c] px-2.5 py-1.5 text-xs font-medium text-[#e7be6d] hover:bg-[#c94a2f] hover:text-white"
                                >
                                  <Film className="h-3.5 w-3.5" aria-hidden="true" />
                                  <span>극장</span>
                                </button>
                              </div>
                            </figcaption>
                          </figure>
                        );
                      })}
                    </div>

                    <div className="magazine-rule mt-2" aria-hidden="true" />
                  </section>
                );
              })}
            </div>
          </article>
        );
      })}

      {/* 연속 읽기 모드일 때 5편씩 안전하게 추가 펼치기 */}
      {readAllIssues && visibleIssueLimit < filteredGames.length && (
        <div className="archive-sheet flex flex-wrap items-center justify-center gap-2 rounded-lg p-4">
          <button
            id="btn-magazine-load-more"
            type="button"
            onClick={() => setVisibleIssueLimit((prev) => prev + 5)}
            className="inline-flex items-center gap-1.5 rounded-md bg-[#c94a2f] px-4 py-2 text-xs font-semibold text-white hover:bg-[#df5b3f]"
          >
            <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              다음 특집호 {Math.min(5, filteredGames.length - visibleIssueLimit)}편 더 보기 (현재{' '}
              {gamesToRender.length}/{filteredGames.length}편)
            </span>
          </button>
        </div>
      )}

      {/* 단일 특집호 모드일 때 이전/다음 작품 특집호 이동 카드 */}
      {!readAllIssues && (prevGame || nextGame) && (
        <nav
          aria-label="이전 및 다음 작품 특집호 이동"
          className="grid grid-cols-1 gap-3 sm:grid-cols-2"
        >
          {prevGame ? (
            <button
              id="btn-magazine-prev-game"
              type="button"
              onClick={() => jumpToIssue(prevGame.gameId)}
              className="archive-sheet flex items-center gap-3 rounded-lg p-4 text-left transition-colors hover:border-[#d49b35]"
            >
              <ArrowLeft className="h-5 w-5 shrink-0 text-[#d49b35]" aria-hidden="true" />
              <div className="min-w-0">
                <span className="font-mono-code text-[11px] text-[#9b9182]">
                  이전 특집호 읽기
                </span>
                <p className="font-editorial mt-0.5 truncate text-base font-bold text-[#f2ece1]">
                  [{prevGame.year}] {prevGame.title}
                </p>
              </div>
            </button>
          ) : (
            <div className="hidden sm:block" />
          )}

          {nextGame && (
            <button
              id="btn-magazine-next-game"
              type="button"
              onClick={() => jumpToIssue(nextGame.gameId)}
              className="archive-sheet flex items-center justify-between gap-3 rounded-lg border-[#c94a2f]/50 bg-[#201814] p-4 text-left transition-colors hover:border-[#c94a2f]"
            >
              <div className="min-w-0">
                <span className="font-mono-code inline-flex items-center gap-1 text-[11px] font-semibold text-[#ec775e]">
                  <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                  다음 특집호 이어 읽기
                </span>
                <p className="font-editorial mt-0.5 truncate text-base font-bold text-[#f2ece1]">
                  [{nextGame.year}] {nextGame.title}
                </p>
              </div>
              <ArrowRight className="h-5 w-5 shrink-0 text-[#ec775e]" aria-hidden="true" />
            </button>
          )}
        </nav>
      )}
    </section>
  );
}
