# 1996~2003 명작 게임 추억 정주행 아카이브

1996~2003년 명작 PC 게임 12편의 원작 그대로의 주요 플레이 장면(오프닝·명장면·보스전·엔딩)을 순차적으로 이어 볼 수 있는 **유튜브 가상 짜깁기(Virtual Stitching) 정적 웹앱**입니다.

## 수록 명작 12편 (연도순, 총 48개 핵심 장면)
1. **1996** 창세기전 2 (SRPG)
2. **1996** 바람의 나라 (MMORPG)
3. **1996** 디아블로 1 (액션 RPG)
4. **1996** 워크래프트 2 (RTS)
5. **1998** 창세기전 외전 서풍의 광시곡 (RPG)
6. **1998** 스타크래프트 (RTS)
7. **1998** 리니지 (MMORPG)
8. **1999** 창세기전 3 (SRPG)
9. **2000** 임진록 2 (RTS)
10. **2000** 악튜러스 (RPG)
11. **2001** 화이트데이 (1인칭 호러)
12. **2003** 메이플스토리 (2D MMORPG)

## 주요 기능
- **하이브리드 연속 재생 엔진(YouTube IFrame Player API)**:
  - 객체 문법 `loadVideoById({ videoId, startSeconds, endSeconds })`와 `PLAYING(1)` 상태 `200ms` 간격 `getCurrentTime()` 폴링 결합
  - 전환 잠금 플래그(`isTransitioning`)로 `ENDED(0)` 중복 발화 스킵 버그 차단
  - 동일 `videoId` 내 장면 이동 시 `seekTo(nextStart, true)` 즉시 전환
  - `onAutoplayBlocked` 대응(사용자 제스처 음소거 해제 시작 + 복구 안내)
  - `referrerpolicy="strict-origin-when-cross-origin"` 적용 및 `onError`(코드 2, 5, 100, 101, 150) 발생 시 `fallbackVideoIds` 자동 전환·스킵
- **YouTube 정책 준수 레트로 UI**:
  - 16:9 YouTube 플레이어 영상 및 컨트롤 바 위 오버레이 0% (완전 비움, 데스크톱 최소 480×270px 유지)
  - 1996→2003 연대기 타임라인, 연도/장르 필터, 당시 게이머 감성 추억 해설, 게임별 구간 목차
  - 인라인 플레이리스트 편집기(유튜브 URL + `MM:SS` 구간 편집/추가/삭제) 및 JSON 가져오기/내보내기
  - `localStorage` 기반 시청 완료 체크 및 이어보기
- **정책 및 보안 준수**:
  - 조회수·좋아요·댓글 수 등 YouTube API 통계 영구 저장 금지
  - API 키·시크릿 커밋 금지 (선택적 수집 스크립트 `scripts/build_playlist.py`는 환경변수에서만 키를 읽음)

## 로컬 실행 및 검증

```bash
# 의존성 설치
npm install

# 개발 서버 실행
npm run dev

# 프로덕션 빌드 (상대 경로 base: './' 적용)
npm run build

# 린트 점검
npm run lint

# 플레이리스트 임베드 가능 여부 및 스키마 검증 (API 키 불필요)
python3 scripts/build_playlist.py --verify
```

## 배포
- **GitHub Pages**: 저장소 `Settings → Pages → Build and deployment → Source: GitHub Actions`를 선택하면 `.github/workflows/deploy.yml`을 통해 `main` 브랜치 푸시 시 자동 배포됩니다.
- **Cloudflare Pages / Vercel**: 저장소를 연결한 뒤 빌드 명령 `npm run build`, 출력 디렉터리 `dist`로 지정하면 상대 경로(`base: './'`)로 즉시 배포됩니다.
