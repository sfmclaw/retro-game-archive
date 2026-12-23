// @vitest-environment jsdom
import fs from 'node:fs';
import path from 'node:path';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../src/App';
import { isSafeImageSrc, validateAndSanitizeArchive } from '../src/utils/archiveStorage';
import { buildArchiveHash, parseArchiveHash } from '../src/utils/deepLink';

const ARCHIVE_JSON_PATH = path.resolve(process.cwd(), 'public/data/archive.json');
const PUBLIC_DIR = path.resolve(process.cwd(), 'public');

function readFreshArchive() {
  return JSON.parse(fs.readFileSync(ARCHIVE_JSON_PATH, 'utf-8'));
}

describe('1996~2003 원작 스크린샷 & 잡지 공략 아카이브(v5.0.0) 데이터 무결성', () => {
  it('114편 명작 게임이 연도순(1996→2003)으로 등록되어 있고 기계적 중복 캡션 0건 및 전 이미지·공략 팁 무결성을 만족한다', () => {
    const raw = readFreshArchive();
    const { data, error } = validateAndSanitizeArchive(raw);
    expect(error).toBeNull();
    expect(data).not.toBeNull();
    expect(data!.games).toHaveLength(114);

    const years = data!.games.map((g) => g.year);
    expect(years).toEqual([...years].sort((a, b) => a - b));
    expect(years[0]).toBe(1996);
    expect(years[years.length - 1]).toBe(2003);

    // 한국 게이머 필수 추가 명작 포함 검증
    const gameIds = new Set(data!.games.map((g) => g.gameId));
    for (const mustHave of [
      'warcraft-3',
      'uncharted-waters-4',
      'genesis-3-part-2',
      'forgotten-saga',
      'astonishia-story-r',
      'farland-tactics-1',
      'legend-of-heroes-5',
      'ys-2-eternal',
      'zwei',
      'narcillion',
      'cheollang-yeoljeon',
      'nfs-2-se',
      'rollercoaster-tycoon-2',
      'tiberian-sun',
    ]) {
      expect(gameIds.has(mustHave)).toBe(true);
    }

    let totalFrames = 0;
    let totalTips = 0;
    for (const game of data!.games) {
      expect(game.scenes.map((s) => s.sceneType)).toEqual(['오프닝', '명장면', '보스전', '엔딩']);
      expect(game.dossier.magazineTips.length).toBeGreaterThanOrEqual(2);
      for (const tip of game.dossier.magazineTips) {
        expect(tip.length).toBeGreaterThan(15);
        totalTips += 1;
      }

      const coverDiskPath = path.join(PUBLIC_DIR, game.coverImage.replace(/^\.\//, ''));
      expect(fs.existsSync(coverDiskPath)).toBe(true);

      const seenCaptions = new Set<string>();
      for (const scene of game.scenes) {
        expect(scene.frames.length).toBeGreaterThanOrEqual(1);
        for (const frame of scene.frames) {
          totalFrames += 1;
          expect(frame.src.startsWith('./screenshots/')).toBe(true);
          const diskPath = path.join(PUBLIC_DIR, frame.src.replace(/^\.\//, ''));
          expect(fs.existsSync(diskPath)).toBe(true);
          expect(fs.statSync(diskPath).size).toBeGreaterThan(3500);
          expect(frame.caption.length).toBeGreaterThan(8);

          // 악마의 대변인 규칙: 막 제목(sceneTitle)과 프레임 캡션의 기계적 중복 금지
          expect(frame.caption).not.toBe(scene.sceneTitle);
          expect(frame.caption).not.toBe(`[${game.title}] ${scene.sceneTitle}`);
          expect(seenCaptions.has(frame.caption)).toBe(false);
          seenCaptions.add(frame.caption);
        }
      }
    }
    expect(totalFrames).toBe(547);
    expect(totalTips).toBeGreaterThanOrEqual(342);
  });

  it('YouTube API 통계 금지 필드와 위험한 이미지 URI를 철저히 차단·정화한다', () => {
    const raw = readFreshArchive();
    const rawText = JSON.stringify(raw);
    expect(rawText).not.toMatch(/viewCount|likeCount|commentCount|subscriberCount|youtube\.com\/embed/);

    expect(isSafeImageSrc('./screenshots/genesis-2/01.webp')).toBe(true);
    expect(isSafeImageSrc('https://example.com/a.webp')).toBe(true);
    expect(isSafeImageSrc('javascript:alert(1)')).toBe(false);
    expect(isSafeImageSrc('data:text/html;base64,PHNjcmlwdD4=')).toBe(false);

    const polluted = {
      ...raw,
      viewCount: 999999,
      games: [
        {
          ...raw.games[0],
          likeCount: 12345,
          scenes: [
            {
              ...raw.games[0].scenes[0],
              commentCount: 777,
              frames: [
                {
                  ...raw.games[0].scenes[0].frames[0],
                  viewCount: 888,
                },
                {
                  id: 'bad',
                  src: 'javascript:alert(1)',
                  width: 640,
                  height: 480,
                  caption: '악성 URI',
                },
              ],
            },
          ],
        },
      ],
    };

    const { data, error } = validateAndSanitizeArchive(polluted);
    expect(error).toBeNull();
    expect(data).not.toBeNull();
    expect(data!.games[0].scenes[0].frames).toHaveLength(1);
    const cleaned = JSON.stringify(data);
    expect(cleaned).not.toMatch(/viewCount|likeCount|commentCount/);
  });

  it('URL 해시 딥링크 파서 및 빌더가 작품·프레임·4대 모드(handbook 포함)를 정확히 직렬화/역직렬화한다', () => {
    const hash = buildArchiveHash({ gameId: 'diablo-1', frameId: '08', mode: 'theater' });
    expect(hash).toBe('#game=diablo-1&frame=08');
    expect(parseArchiveHash(hash)).toEqual({
      gameId: 'diablo-1',
      frameId: '08',
      mode: undefined,
    });

    const magHash = buildArchiveHash({ gameId: 'diablo-2', frameId: '01', mode: 'magazine' });
    expect(magHash).toBe('#game=diablo-2&mode=magazine');
    expect(parseArchiveHash(magHash)).toEqual({
      gameId: 'diablo-2',
      frameId: undefined,
      mode: 'magazine',
    });

    const hbHash = buildArchiveHash({ gameId: 'warcraft-3', frameId: '01', mode: 'handbook' });
    expect(hbHash).toBe('#game=warcraft-3&mode=handbook');
    expect(parseArchiveHash(hbHash)).toEqual({
      gameId: 'warcraft-3',
      frameId: undefined,
      mode: 'handbook',
    });
  });
});

describe('114선 스크린샷 화보 정주행 & 별책부록 공략 핸드북 웹앱 통합 동작', () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.location.hash = '';
    window.scrollTo = vi.fn();
    Object.assign(navigator, {
      clipboard: {
        writeText: vi.fn().mockResolvedValue(undefined),
      },
    });
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation(async () => ({
        ok: true,
        status: 200,
        json: async () => readFreshArchive(),
      })),
    );
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it('극장·원탭 치트 복사·라이트박스 공략 토글·잡지 특집호·작품 도감·부록 공략집·편집기가 모두 정상 동작한다', async () => {
    const { container } = render(<App />);

    await waitFor(() => {
      expect(container.querySelector('#stage-active-image')).toBeTruthy();
    });
    expect(container.querySelector('#stage-active-image')?.getAttribute('src')).toBe(
      './screenshots/genesis-2/01.webp',
    );
    expect(container.querySelectorAll('iframe')).toHaveLength(0);

    // 워크래프트 3로 즉시 점프 후 원탭 치트 코드 복사 키캡 동작 확인
    fireEvent.change(container.querySelector('#timeline-quick-jump')!, {
      target: { value: 'warcraft-3' },
    });
    expect(container.querySelector('#stage-active-image')?.getAttribute('src')).toBe(
      './screenshots/warcraft-3/01.webp',
    );
    const cheatBtn = screen.getByRole('button', { name: /치트 코드 whosyourdaddy 복사/ });
    await act(async () => {
      fireEvent.click(cheatBtn);
    });
    expect(navigator.clipboard.writeText).toHaveBeenCalledWith('whosyourdaddy');
    expect(cheatBtn.textContent).toContain('복사됨');

    // 라이트박스 열기 및 [공략 팁] 토글 패널 확인
    fireEvent.click(container.querySelector('#btn-open-lightbox')!);
    expect(container.querySelector('#lightbox-modal')).toBeTruthy();
    fireEvent.click(container.querySelector('#lightbox-toggle-tips')!);
    expect(container.querySelector('#lightbox-tips-panel')?.textContent).toContain('유지비');
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(container.querySelector('#lightbox-modal')).toBeNull();

    // 별책부록 공략집 모드(#mode-handbook) 전환 및 치트 카테고리 필터 확인
    fireEvent.click(container.querySelector('#mode-handbook')!);
    expect(container.querySelector('#strategy-handbook-view')).toBeTruthy();
    fireEvent.click(container.querySelector('#handbook-cat-cheat')!);
    fireEvent.change(container.querySelector('#handbook-search-input')!, {
      target: { value: 'rosebud' },
    });
    expect(container.querySelector('#handbook-card-the-sims')).toBeTruthy();

    // 작품 도감(114편) <-> 전체 스크린샷(547장) 전환 확인
    fireEvent.click(container.querySelector('#mode-gallery')!);
    expect(screen.getByText(/1996~2003 명작 작품 도감 \(114편\)/)).toBeTruthy();
    fireEvent.click(container.querySelector('#gallery-tab-frames')!);
    expect(screen.getByText(/전체 원작 스크린샷 화보집 \(547장\)/)).toBeTruthy();

    // 잡지 특집호 전환 확인
    fireEvent.click(container.querySelector('#mode-magazine')!);
    expect(container.querySelector('#magazine-story-view')).toBeTruthy();

    // 극장 복귀 및 편집기 프레임 추가
    fireEvent.click(container.querySelector('#mode-theater')!);
    fireEvent.click(container.querySelector('#tab-archive-editor')!);
    fireEvent.change(container.querySelector('#editor-new-src')!, {
      target: { value: './screenshots/genesis-2/02.webp' },
    });
    fireEvent.change(container.querySelector('#editor-new-caption')!, {
      target: { value: '사용자 추가 추억 테스트 장면' },
    });
    await act(async () => {
      fireEvent.click(container.querySelector('#btn-add-frame')!);
    });
    expect(screen.getByText(/새 스크린샷 프레임을 추가하고 저장했습니다/)).toBeTruthy();
  });

  it('한국 게이머 약칭 검색(카스, 워3, 대항4, 영전5), 테마 큐레이션 필터, 대분류 장르 필터, 랜덤 명작 소환이 정확히 동작한다', async () => {
    window.location.hash = '#game=diablo-1&frame=08';
    const { container } = render(<App />);

    await waitFor(() => {
      expect(container.querySelector('#stage-active-image')?.getAttribute('src')).toBe(
        './screenshots/diablo-1/08.webp',
      );
    });

    // 약칭 검색: '카스' -> counter-strike, '대항4' -> uncharted-waters-4, '영전5' -> legend-of-heroes-5
    const searchInput = container.querySelector('#archive-search-input')!;
    fireEvent.change(searchInput, { target: { value: '카스' } });
    expect(container.querySelector('#stage-active-image')?.getAttribute('src')).toBe(
      './screenshots/counter-strike/01.webp',
    );

    fireEvent.change(searchInput, { target: { value: '대항4' } });
    expect(container.querySelector('#stage-active-image')?.getAttribute('src')).toBe(
      './screenshots/uncharted-waters-4/01.webp',
    );

    fireEvent.change(searchInput, { target: { value: '영전5' } });
    expect(container.querySelector('#stage-active-image')?.getAttribute('src')).toBe(
      './screenshots/legend-of-heroes-5/01.webp',
    );

    // 필터 초기화 후 한국 개발 명작 테마 필터 + 랜덤 명작 버튼 동작 확인
    fireEvent.click(container.querySelector('#btn-reset-filters')!);
    fireEvent.click(container.querySelector('#filter-theme-korean-dev')!);
    const beforeSrc = container.querySelector('#stage-active-image')?.getAttribute('src');
    fireEvent.click(container.querySelector('#btn-random-game')!);
    const afterSrc = container.querySelector('#stage-active-image')?.getAttribute('src');
    expect(afterSrc).not.toBe(beforeSrc);
  });
});
