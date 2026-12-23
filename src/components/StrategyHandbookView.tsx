import { useMemo, useState } from 'react';
import {
  ArrowUp,
  BookMarked,
  BookOpenText,
  Film,
  Search,
  Sparkles,
  Terminal,
  X,
} from 'lucide-react';
import type { ArchiveGameEntry } from '../types/archive';
import {
  extractCheatCodesFromTip,
  getGameNicknames,
  textMatchesQuery,
} from '../utils/genreCatalog';
import { TipBodyWithCopyChips } from './MagazineTipsBox';

export type HandbookTipCategory = 'all' | 'cheat' | 'growth' | 'combat' | 'secret';

interface StrategyHandbookViewProps {
  filteredGames: ArchiveGameEntry[];
  activeGameId: string | null;
  onSelectGameInTheater: (gameId: string) => void;
  onSelectGameInMagazine: (gameId: string) => void;
  onResetFilters: () => void;
}

const CATEGORY_TABS: Array<{ id: HandbookTipCategory; label: string }> = [
  { id: 'all', label: '전체 공략·비기' },
  { id: 'cheat', label: '치트 · 콘솔 명령' },
  { id: 'growth', label: '초반 · 육성 · 경영' },
  { id: 'combat', label: '전투 · 보스 · 전술' },
  { id: 'secret', label: '비기 · 숨김 · 엔딩' },
];

function classifyTipMatches(rawTip: string, category: HandbookTipCategory): boolean {
  if (category === 'all') return true;
  const tagMatch = rawTip.match(/^\[([^\]]+)\]/);
  const tag = tagMatch ? tagMatch[1] : '';

  if (category === 'cheat') {
    return (
      /치트|콘솔/.test(tag) ||
      (rawTip.includes('치트') && extractCheatCodesFromTip(rawTip).length > 0) ||
      extractCheatCodesFromTip(rawTip).length > 0
    );
  }
  if (category === 'growth') {
    return /초반|육성|자원|경영|빌드|경제|조합|파밍|성장|장비|테크|내정|무역|설계|자금|스탯|스킬트리|전직/.test(
      tag + ' ' + rawTip.slice(0, 28),
    );
  }
  if (category === 'combat') {
    return /전투|보스|전술|공략|무기|잠입|필살|조작|주행|드리프트|마법|합체기|방어|공성|교전|조준/.test(
      tag + ' ' + rawTip.slice(0, 28),
    );
  }
  if (category === 'secret') {
    return /비기|숨김|비밀|엔딩|진엔딩|이스터|특전|히든|설득|동료|레어|전설/.test(
      tag + ' ' + rawTip,
    );
  }
  return true;
}

/**
 * 1990년대 말~2000년대 초 한국 PC 게임 잡지(PC파워진·게임챔프·PC플레이어)
 * 「별책부록 — 명작 비기 & 공략 핸드북」 감성의 전체 게임팁·치트 코드 열람 뷰.
 */
export function StrategyHandbookView({
  filteredGames,
  activeGameId,
  onSelectGameInTheater,
  onSelectGameInMagazine,
  onResetFilters,
}: StrategyHandbookViewProps) {
  const [tipCategory, setTipCategory] = useState<HandbookTipCategory>('all');
  const [localQuery, setLocalQuery] = useState<string>('');
  const [visibleLimit, setVisibleLimit] = useState<number>(24);

  const handbookEntries = useMemo(() => {
    const q = localQuery.trim();
    const qNorm = q.toLowerCase().replace(/[\s\-_:·.,!?'"+/()[\]]+/g, '');
    const hasExactNick =
      qNorm.length >= 2 &&
      filteredGames.some((g) =>
        getGameNicknames(g.gameId).some(
          (nn) => nn.toLowerCase().replace(/[\s\-_:·.,!?'"+/()[\]]+/g, '') === qNorm,
        ),
      );

    const entries: Array<{
      game: ArchiveGameEntry;
      matchedTips: Array<{ tag: string; body: string; hasCode: boolean }>;
    }> = [];

    for (const game of filteredGames) {
      const nicknames = getGameNicknames(game.gameId);
      const exactNickHit =
        qNorm.length >= 2 &&
        nicknames.some(
          (nn) => nn.toLowerCase().replace(/[\s\-_:·.,!?'"+/()[\]]+/g, '') === qNorm,
        );

      const gameTitleMatched = !q
        ? true
        : hasExactNick
          ? exactNickHit ||
            game.title.toLowerCase().replace(/[\s\-_:·.,!?'"+/()[\]]+/g, '').startsWith(qNorm) ||
            game.dossier.keywords.some(
              (kw) => kw.toLowerCase().replace(/[\s\-_:·.,!?'"+/()[\]]+/g, '') === qNorm,
            )
          : textMatchesQuery(game.title, q) ||
            textMatchesQuery(game.originalTitle, q) ||
            textMatchesQuery(game.dossier.developer, q) ||
            game.dossier.keywords.some((kw) => textMatchesQuery(kw, q)) ||
            nicknames.some((nn) => textMatchesQuery(nn, q));

      const matchedTips: Array<{ tag: string; body: string; hasCode: boolean }> = [];

      game.dossier.magazineTips.forEach((rawTip, idx) => {
        if (!classifyTipMatches(rawTip, tipCategory)) return;
        if (q && !gameTitleMatched && (hasExactNick || !textMatchesQuery(rawTip, q))) return;

        const m = rawTip.match(/^\[([^\]]+)\]\s*(.*)$/);
        const tag = m ? m[1] : `TIP ${idx + 1}`;
        const body = m ? m[2] : rawTip;
        const hasCode = extractCheatCodesFromTip(rawTip).length > 0;
        matchedTips.push({ tag, body, hasCode });
      });

      if (matchedTips.length > 0) {
        entries.push({ game, matchedTips });
      }
    }

    return entries;
  }, [filteredGames, localQuery, tipCategory]);

  const totalMatchedTips = useMemo(
    () => handbookEntries.reduce((acc, item) => acc + item.matchedTips.length, 0),
    [handbookEntries],
  );

  const totalCheatCodeGames = useMemo(
    () =>
      filteredGames.filter((g) =>
        g.dossier.magazineTips.some((t) => extractCheatCodesFromTip(t).length > 0),
      ).length,
    [filteredGames],
  );

  const visibleEntries = handbookEntries.slice(0, visibleLimit);

  return (
    <section
      id="strategy-handbook-view"
      aria-label="별책부록 게임 잡지 공략 및 치트 핸드북"
      className="flex flex-col gap-4"
    >
      {/* 별책부록 표지 헤더 */}
      <div className="archive-sheet rounded-lg border border-[#d49b35]/40 bg-[#17140f] p-4 sm:p-5">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-[11px]">
              <span className="font-mono-code inline-flex items-center gap-1 rounded bg-[#d49b35]/20 px-2 py-0.5 font-bold tracking-wider text-[#f3ca78]">
                <BookMarked className="h-3 w-3" aria-hidden="true" />
                SPECIAL SUPPLEMENT // 1996—2003
              </span>
              <span className="text-[#a89e8e]">PC파워진 · 게임챔프 별책부록 감성 복각</span>
            </div>
            <h2 className="font-editorial mt-1.5 break-keep text-xl font-black text-[#f2ece1] sm:text-2xl">
              별책부록 · 명작 공략 & 비기 핸드북
            </h2>
            <p className="mt-1 break-keep text-xs leading-relaxed text-[#c5bba9] sm:text-[13px]">
              키보드 옆에 펼쳐 두던 잡지 부록 공략집처럼 작품별 핵심 초반 빌딩, 보스 파훼법, 숨겨진 진엔딩 조건과
              원탭 복사가 가능한 치트 코드를 한곳에 모았습니다.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <div className="archive-inset rounded-md px-3 py-1.5">
              <span className="text-[#9b9182]">수록 비기</span>{' '}
              <strong id="handbook-tip-count" className="font-mono-code text-[#f3ca78]">
                {handbookEntries.length}편 · {totalMatchedTips}건
              </strong>
            </div>
            <div className="archive-inset rounded-md px-3 py-1.5">
              <Terminal className="mr-1 inline h-3.5 w-3.5 text-[#8eb987]" aria-hidden="true" />
              <span className="text-[#9b9182]">원탭 복사 치트</span>{' '}
              <strong className="font-mono-code text-[#b4dfb0]">{totalCheatCodeGames}편</strong>
            </div>
          </div>
        </div>

        {/* 부록 내 유형 필터 탭 + 즉시 검색 */}
        <div className="mt-4 flex flex-col gap-2.5 border-t border-[#2d271e] pt-3.5 lg:flex-row lg:items-center lg:justify-between">
          <div
            role="tablist"
            aria-label="공략 유형 분류"
            className="flex flex-wrap items-center gap-1.5"
          >
            {CATEGORY_TABS.map((tab) => {
              const active = tipCategory === tab.id;
              return (
                <button
                  key={tab.id}
                  id={`handbook-cat-${tab.id}`}
                  role="tab"
                  aria-selected={active}
                  type="button"
                  onClick={() => {
                    setTipCategory(tab.id);
                    setVisibleLimit(24);
                  }}
                  className={`rounded-md px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                    active
                      ? 'bg-[#d49b35] text-[#141210]'
                      : 'border border-[#342e25] bg-[#201c16] text-[#c5bba9] hover:border-[#524839] hover:text-[#f2ece1]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <div className="relative w-full lg:w-80">
            <Search
              className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#8e8373]"
              aria-hidden="true"
            />
            <input
              id="handbook-search-input"
              type="search"
              value={localQuery}
              onChange={(e) => {
                setLocalQuery(e.target.value);
                setVisibleLimit(24);
              }}
              placeholder="부록 내 치트·비기·약칭 검색 (예: 카스, 워3, show me)"
              aria-label="별책부록 내 공략 및 치트 검색"
              className="w-full rounded-md border border-[#3a3227] bg-[#12100d] py-1.5 pl-8 pr-7 text-xs text-[#f2ece1] placeholder-[#756c5e] focus:border-[#d49b35] focus:outline-none"
            />
            {localQuery && (
              <button
                type="button"
                onClick={() => setLocalQuery('')}
                aria-label="부록 검색어 지우기"
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-0.5 text-[#9b9182] hover:text-[#f2ece1]"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* 공략 카드 그리드 */}
      {handbookEntries.length === 0 ? (
        <div className="archive-sheet rounded-lg p-8 text-center">
          <p className="text-sm text-[#c5bba9]">
            선택한 조건에 해당하는 공략·비기 노트가 없습니다.
          </p>
          <div className="mt-3 flex flex-wrap justify-center gap-2">
            <button
              type="button"
              onClick={() => {
                setTipCategory('all');
                setLocalQuery('');
                onResetFilters();
              }}
              className="rounded-md bg-[#c94a2f] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#df5b3f]"
            >
              전체 공략·작품 필터 초기화
            </button>
          </div>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-2">
            {visibleEntries.map(({ game, matchedTips }) => {
              const isCurrent = game.gameId === activeGameId;
              return (
                <article
                  key={game.gameId}
                  id={`handbook-card-${game.gameId}`}
                  className={`archive-sheet flex flex-col justify-between rounded-lg border p-3.5 sm:p-4 ${
                    isCurrent
                      ? 'border-[#c94a2f]/80 bg-[#1e1814]'
                      : 'border-[#2f2a23] bg-[#171512]'
                  }`}
                >
                  <div>
                    {/* 상단 게임 썸네일 & 메타 */}
                    <div className="flex items-start gap-3 border-b border-[#2a251f] pb-3">
                      <button
                        type="button"
                        onClick={() => onSelectGameInTheater(game.gameId)}
                        title={`${game.title} 원작 스크린샷 극장에서 보기`}
                        className="group relative aspect-[4/3] w-24 shrink-0 overflow-hidden rounded border border-[#3a332a] bg-[#0a0908] sm:w-28"
                      >
                        <img
                          src={game.coverImage}
                          alt={`${game.title} 대표 원작 화면`}
                          loading="lazy"
                          className="h-full w-full object-contain transition-transform duration-200 group-hover:scale-105"
                        />
                      </button>

                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                          <span className="font-mono-code rounded bg-[#c94a2f]/25 px-1.5 py-0.5 font-semibold text-[#f0836c]">
                            {game.year}
                          </span>
                          <span className="rounded bg-[#25211b] px-1.5 py-0.5 text-[#d49b35]">
                            {game.genre}
                          </span>
                          <span className="truncate text-[#9b9182]">{game.dossier.developer}</span>
                        </div>
                        <h3 className="font-editorial mt-1 break-keep text-base font-bold text-[#f2ece1]">
                          {game.title}
                        </h3>
                        {game.originalTitle && (
                          <p className="font-mono-code truncate text-[11px] text-[#8e8373]">
                            {game.originalTitle}
                          </p>
                        )}
                      </div>
                    </div>

                    {/* 매칭된 비기·공략 목록 */}
                    <ul className="mt-3 flex flex-col gap-2">
                      {matchedTips.map((tip, idx) => (
                        <li
                          key={`${game.gameId}-tip-${idx}`}
                          className="flex items-start gap-2 rounded border border-[#2a241c] bg-[#13110e] px-2.5 py-2 text-xs leading-relaxed text-[#e3dccf]"
                        >
                          <span
                            className={`font-mono-code mt-0.5 shrink-0 rounded border px-1.5 py-0.5 text-[10px] font-bold ${
                              tip.hasCode
                                ? 'border-[#6f9469]/60 bg-[#1a2818] text-[#b8e4b0]'
                                : 'border-[#d49b35]/45 bg-[#2a2214] text-[#f3ca78]'
                            }`}
                          >
                            {tip.tag}
                          </span>
                          <TipBodyWithCopyChips text={tip.body} />
                        </li>
                      ))}
                    </ul>
                  </div>

                  {/* 하단 작품 화보 이동 액션 */}
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#26221c] pt-2.5 text-xs">
                    <span className="font-mono-code truncate text-[10px] text-[#8e8373]">
                      {game.dossier.nativeResolution}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onSelectGameInTheater(game.gameId)}
                        className="inline-flex items-center gap-1 rounded border border-[#3a332a] bg-[#221e19] px-2.5 py-1 font-medium text-[#f2ece1] hover:border-[#c94a2f] hover:bg-[#2b221d]"
                      >
                        <Film className="h-3 w-3 text-[#e05d42]" aria-hidden="true" />
                        <span>극장 화보</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onSelectGameInMagazine(game.gameId)}
                        className="inline-flex items-center gap-1 rounded border border-[#3a332a] bg-[#221e19] px-2.5 py-1 font-medium text-[#e7be6d] hover:border-[#d49b35] hover:text-[#f8d896]"
                      >
                        <BookOpenText className="h-3 w-3" aria-hidden="true" />
                        <span>특집호 통독</span>
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>

          {/* 점진적 더보기 / 맨 위로 */}
          <div className="flex flex-wrap items-center justify-center gap-2.5 py-2">
            {visibleLimit < handbookEntries.length && (
              <>
                <button
                  id="btn-handbook-more"
                  type="button"
                  onClick={() => setVisibleLimit((prev) => prev + 24)}
                  className="inline-flex items-center gap-1.5 rounded-md bg-[#c94a2f] px-4 py-2 text-xs font-semibold text-white hover:bg-[#df5b3f]"
                >
                  <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>
                    다음 공략 더 펼치기 ({visibleEntries.length}/{handbookEntries.length}편)
                  </span>
                </button>
                <button
                  id="btn-handbook-all"
                  type="button"
                  onClick={() => setVisibleLimit(handbookEntries.length)}
                  className="rounded-md border border-[#3a332a] bg-[#1e1b16] px-3.5 py-2 text-xs font-medium text-[#dfd8cb] hover:border-[#d49b35] hover:text-white"
                >
                  전체 {handbookEntries.length}편 한 번에 펼치기
                </button>
              </>
            )}
            {visibleEntries.length > 8 && (
              <button
                type="button"
                onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
                className="inline-flex items-center gap-1 rounded-md border border-[#342e26] bg-[#191713] px-3 py-2 text-xs text-[#b4aa99] hover:text-[#f2ece1]"
              >
                <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                <span>맨 위로</span>
              </button>
            )}
          </div>
        </>
      )}
    </section>
  );
}
