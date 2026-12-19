// @vitest-environment jsdom
import fs from 'node:fs';
import path from 'node:path';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../src/App';
import { isSafeImageSrc, validateAndSanitizeArchive } from '../src/utils/archiveStorage';

const ARCHIVE_JSON_PATH = path.resolve(process.cwd(), 'public/data/archive.json');
const PUBLIC_DIR = path.resolve(process.cwd(), 'public');
const ARCHIVE_RAW = JSON.parse(fs.readFileSync(ARCHIVE_JSON_PATH, 'utf-8'));

describe('1996~2003 원작 스크린샷 아카이브 데이터 무결성', () => {
  it('12편 명작 게임이 연도순(1996→2003)으로 등록되어 있고 총 120장 이상의 원작 스크린샷이 로컬 디스크에 존재한다', () => {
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
    expect(totalFrames).toBeGreaterThanOrEqual(120);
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
});

describe('스크린샷 화보 정주행 웹앱 통합 동작', () => {
  beforeEach(() => {
    window.localStorage.clear();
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

  it('유튜브 iframe 없이 즉시 원작 스크린샷을 표시하고 이전/다음·라이트박스·CRT·스크랩·갤러리 모드가 정상 동작한다', async () => {
    const { container } = render(<App />);

    // 초기 스크린샷 로드 대기
    await waitFor(() => {
      expect(container.querySelector('#stage-active-image')).toBeTruthy();
    });
    const stageImg = container.querySelector('#stage-active-image') as HTMLImageElement;
    expect(stageImg.getAttribute('src')).toBe('./screenshots/genesis-2/01.webp');

    // 유튜브 iframe이 단 하나도 존재하지 않아야 함
    expect(container.querySelectorAll('iframe')).toHaveLength(0);

    // 다음 스크린샷 이동
    fireEvent.click(container.querySelector('#btn-next-frame')!);
    expect(
      container.querySelector('#stage-active-image')?.getAttribute('src'),
    ).toBe('./screenshots/genesis-2/02.webp');

    // 키보드 단축키(ArrowLeft)로 이전 프레임 복귀
    fireEvent.keyDown(window, { key: 'ArrowLeft' });
    expect(
      container.querySelector('#stage-active-image')?.getAttribute('src'),
    ).toBe('./screenshots/genesis-2/01.webp');

    // CRT 브라운관 스캔라인 토글
    fireEvent.click(container.querySelector('#btn-toggle-crt')!);
    expect(container.querySelector('.crt-scanlines')).toBeTruthy();

    // 전체화면 라이트박스 열기/닫기
    fireEvent.click(container.querySelector('#btn-open-lightbox')!);
    expect(container.querySelector('#lightbox-modal')).toBeTruthy();
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(container.querySelector('#lightbox-modal')).toBeNull();

    // 추억 스크랩 저장 후 스크랩북 필터
    fireEvent.click(container.querySelector('#btn-favorite-current')!);
    expect(container.querySelector('#header-fav-count')?.textContent).toBe('1');
    fireEvent.click(container.querySelector('#filter-favorites-toggle')!);
    expect(screen.getByText(/전체 화보 \(1\)/)).toBeTruthy();

    // 필터 초기화 후 전체 화보 갤러리 모드 전환
    fireEvent.click(container.querySelector('#btn-reset-filters')!);
    fireEvent.click(container.querySelector('#mode-gallery')!);
    expect(screen.getByText(/전체 원작 스크린샷 화보집/)).toBeTruthy();

    // 극장 복귀 및 아카이브 편집기 프레임 추가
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
});
