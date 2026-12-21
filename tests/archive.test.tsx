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
const ARCHIVE_RAW = JSON.parse(fs.readFileSync(ARCHIVE_JSON_PATH, 'utf-8'));

describe('1996~2003 원작 스크린샷 아카이브 데이터 무결성', () => {
  it('12편 명작 게임이 연도순(1996→2003)으로 등록되어 있고 총 139장의 원작 스크린샷이 로컬 디스크에 존재한다', () => {
    const { data, error } = validateAndSanitizeArchive(ARCHIVE_RAW);
    expect(error).toBeNull();
    expect(data).not.toBeNull();
    expect(data!.games).toHaveLength(12);

    const years = data!.games.map((g) => g.year);
    expect(years).toEqual([...years].sort((a, b) => a - b));
    expect(years[0]).toBe(1996);
    expect(years[years.length - 1]).toBe(2003);

    let totalFrames = 0;
    for (const game of data!.games) {
      expect(game.scenes.map((s) => s.sceneType)).toEqual(['오프닝', '명장면', '보스전', '엔딩']);
      const coverDiskPath = path.join(PUBLIC_DIR, game.coverImage.replace(/^\.\//, ''));
      expect(fs.existsSync(coverDiskPath)).toBe(true);

      for (const scene of game.scenes) {
        expect(scene.frames.length).toBeGreaterThanOrEqual(2);
        for (const frame of scene.frames) {
          totalFrames += 1;
          expect(frame.src.startsWith('./screenshots/')).toBe(true);
          const diskPath = path.join(PUBLIC_DIR, frame.src.replace(/^\.\//, ''));
          expect(fs.existsSync(diskPath)).toBe(true);
          expect(fs.statSync(diskPath).size).toBeGreaterThan(4000);
          expect(frame.caption.length).toBeGreaterThan(6);
        }
      }
    }
    expect(totalFrames).toBe(139);
  });

  it('YouTube API 통계 금지 필드와 위험한 이미지 URI를 철저히 차단·정화한다', () => {
    const rawText = JSON.stringify(ARCHIVE_RAW);
    expect(rawText).not.toMatch(/viewCount|likeCount|commentCount|subscriberCount|youtube\.com\/embed/);

    expect(isSafeImageSrc('./screenshots/genesis-2/01.webp')).toBe(true);
    expect(isSafeImageSrc('https://example.com/a.webp')).toBe(true);
    expect(isSafeImageSrc('javascript:alert(1)')).toBe(false);
    expect(isSafeImageSrc('data:text/html;base64,PHNjcmlwdD4=')).toBe(false);

    const polluted = {
      ...ARCHIVE_RAW,
      viewCount: 999999,
      games: [
        {
          ...ARCHIVE_RAW.games[0],
          likeCount: 12345,
          scenes: [
            {
              ...ARCHIVE_RAW.games[0].scenes[0],
              commentCount: 777,
              frames: [
                {
                  ...ARCHIVE_RAW.games[0].scenes[0].frames[0],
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

  it('URL 해시 딥링크 파서 및 빌더가 작품·프레임·모드를 정확히 직렬화/역직렬화한다', () => {
    const hash = buildArchiveHash({ gameId: 'diablo-1', frameId: '08', mode: 'theater' });
    expect(hash).toBe('#game=diablo-1&frame=08');
    expect(parseArchiveHash(hash)).toEqual({
      gameId: 'diablo-1',
      frameId: '08',
      mode: undefined,
    });

    const magHash = buildArchiveHash({ gameId: 'genesis-3', frameId: '06', mode: 'magazine' });
    expect(magHash).toBe('#game=genesis-3&mode=magazine');
    expect(parseArchiveHash(magHash)).toEqual({
      gameId: 'genesis-3',
      frameId: undefined,
      mode: 'magazine',
    });
  });
});

describe('스크린샷 화보 정주행 웹앱 통합 동작', () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.location.hash = '';
    window.scrollTo = vi.fn();
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ARCHIVE_RAW,
      }),
    );
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it('극장 4막 스텝 바·잡지 특집호 통독·라이트박스 배율 확대·모바일 목차 드로어·편집기가 모두 정상 동작한다', async () => {
    const { container } = render(<App />);

    await waitFor(() => {
      expect(container.querySelector('#stage-active-image')).toBeTruthy();
    });
    expect(container.querySelector('#stage-active-image')?.getAttribute('src')).toBe(
      './screenshots/genesis-2/01.webp',
    );
    expect(container.querySelectorAll('iframe')).toHaveLength(0);

    // 4막 내러티브 스텝 바 클릭으로 창세기전 2 보스전(3막, 07.webp) 즉시 이동
    fireEvent.click(container.querySelector('#stage-act-btn-boss')!);
    expect(container.querySelector('#stage-active-image')?.getAttribute('src')).toBe(
      './screenshots/genesis-2/07.webp',
    );

    // 키보드 숫자 '4' 단축키로 4막 엔딩(11.webp) 점프
    fireEvent.keyDown(window, { key: '4' });
    expect(container.querySelector('#stage-active-image')?.getAttribute('src')).toBe(
      './screenshots/genesis-2/11.webp',
    );

    // URL 해시가 현재 프레임으로 자동 동기화되었는지 확인
    expect(window.location.hash).toBe('#game=genesis-2&frame=11');

    // CRT 스캔라인 토글
    fireEvent.click(container.querySelector('#btn-toggle-crt')!);
    expect(container.querySelector('.crt-scanlines')).toBeTruthy();

    // 전체화면 라이트박스 열기 -> 1.5x, 2.2x 배율 확대 및 도트 선명 토글 -> 닫기
    fireEvent.click(container.querySelector('#btn-open-lightbox')!);
    expect(container.querySelector('#lightbox-modal')).toBeTruthy();
    const zoomBtn = container.querySelector('#lightbox-cycle-zoom')!;
    expect(zoomBtn.textContent).toContain('1×');
    fireEvent.click(zoomBtn);
    expect(zoomBtn.textContent).toContain('1.5×');
    fireEvent.click(zoomBtn);
    expect(zoomBtn.textContent).toContain('2.2×');
    fireEvent.click(container.querySelector('#lightbox-toggle-pixel')!);
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(container.querySelector('#lightbox-modal')).toBeNull();

    // 모바일 빠른 목차 바텀시트 열기 -> 닫기
    fireEvent.click(container.querySelector('#mobile-dock-index')!);
    expect(container.querySelector('#mobile-index-drawer')).toBeTruthy();
    fireEvent.click(container.querySelector('#btn-close-mobile-index')!);
    expect(container.querySelector('#mobile-index-drawer')).toBeNull();

    // 제3의 모드: 잡지 특집호 모드 전환 및 다음 특집호(바람의 나라) 이어 읽기
    fireEvent.click(container.querySelector('#mode-magazine')!);
    expect(container.querySelector('#magazine-story-view')).toBeTruthy();
    expect(container.querySelector('#magazine-article-genesis-2')).toBeTruthy();
    fireEvent.click(container.querySelector('#btn-magazine-next-game')!);
    expect(container.querySelector('#magazine-article-kingdom-of-the-winds')).toBeTruthy();

    // 전체 화보 갤러리 모드 확인 후 극장 복귀 및 편집기 프레임 추가
    fireEvent.click(container.querySelector('#mode-gallery')!);
    expect(screen.getByText(/전체 원작 스크린샷 화보집/)).toBeTruthy();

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

  it('초기 진입 시 URL 해시(#game=diablo-1&frame=08)가 있으면 해당 명장면으로 즉시 진입한다', async () => {
    window.location.hash = '#game=diablo-1&frame=08';
    const { container } = render(<App />);

    await waitFor(() => {
      expect(container.querySelector('#stage-active-image')?.getAttribute('src')).toBe(
        './screenshots/diablo-1/08.webp',
      );
    });
    expect(container.querySelector('#stage-frame-caption')?.textContent).toContain('THE BUTCHER');
  });
});
