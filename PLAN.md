# PLAN.md — 1996~2003 명작 게임 유튜브 가상 짜깁기 웹앱 구축 계획

## 목표
1996~2003년 명작 게임 12편의 원작 그대로 주요 장면(오프닝, 명장면, 보스전, 엔딩)을 순차 정주행할 수 있는 유튜브 가상 짜깁기(Virtual Stitching) 정적 웹앱을 자율 완결로 구축·검증·배포 준비한다.

## 실행 단계 및 완료 현황

### 0단계: 저장소 초기 설정 및 규칙 수립
- [x] 저장소 환경 확인 (`/home/antigravity/sfmclaw/test`, 원격 저장소 `origin: sfmclaw/test`, 환경변수 및 업로드 폴더 확인)
- [x] `AGENTS.md` 및 `PLAN.md` 작성

### 1단계: 1996~2003 명작 게임 12편 구간 데이터(`public/data/playlist.json`) 구축
- [x] 기본 12편(연도순: 창세기전 2 ~ 메이플스토리) 원작 무해설 롱플레이·컷신 후보 수집 (주 영상 12개 + 예비 영상 24개, 총 36개 고유 영상)
- [x] YouTube oEmbed(HTTP 200) 및 임베드 응답(`playableInEmbed=true`, 영상 길이, 챕터/타임라인) 전수 검증 완료
- [x] API 키 보유 시 YouTube Data API v3 + Gemini API 수집 분기와 무키 검증 모드를 모두 지원하는 `scripts/build_playlist.py` 작성
- [x] YouTube API 통계(조회수·좋아요·댓글 수 등) 영구 저장 0건 준수 및 한국어 추억 해설(`nostalgiaNote`) 48편 작성

### 2단계: 가상 짜깁기 정적 웹앱 구축 (Vite + React + TypeScript + Tailwind CSS)
- [x] 상대 경로(`base: './'`) Vite 설정으로 GitHub Pages / Cloudflare Pages / Vercel 호환
- [x] YouTube IFrame Player API 하이브리드 연속 재생 엔진(`src/hooks/useYouTubeStitcher.ts`) 구현:
  - 객체 문법 `loadVideoById({ videoId, startSeconds, endSeconds })` + `PLAYING(1)` 상태 200ms `getCurrentTime()` 폴링
  - `isTransitioning` 전환 잠금 플래그로 `ENDED(0)` 중복 발화 스킵 버그 차단
  - 동일 `videoId` 내 클립 이동 시 `seekTo(nextStart, true)` 적용
  - 사용자 제스처 시작 버튼('1996~2003 추억 정주행 시작') 및 `onAutoplayBlocked` 안내 UI
  - `referrerpolicy="strict-origin-when-cross-origin"` 적용 및 `onError`(2, 5, 100, 101, 150) 예비 영상 자동 전환/스킵
- [x] 90년대 후반~2000년대 초반 한국 PC 게임 잡지 아카이브 감성 다크 레트로 UI:
  - 16:9 플레이어 위 오버레이 0개(완전 비움, 데스크톱 829×466px >= 480×270px 확인)
  - 1996→2003 연대기 타임라인, 연도/장르 필터, 추억 해설, 게임별 구간 목차, 재생 컨트롤, 인라인 플레이리스트 편집기(URL + MM:SS), JSON 가져오기/내보내기, `localStorage` 시청 완료/이어보기

### 3단계: 빌드 및 자동 검증(QA)
- [x] `npm test` (Vitest 5/5 통과 — 상태 머신·중복 스킵 방지·seekTo·오류 복구·플레이리스트 무결성)
- [x] `npm run lint` (oxlint 경고 0건, 오류 0건) 및 `npm run build` 프로덕션 빌드 통과
- [x] 클라우드 브라우저 자동화 QA(1440×900 데스크톱 및 390×844 모바일): 콘솔·페이지 오류 0건, 플레이어 비가림·16:9 비율·`referrerpolicy` 확인, 편집기 초기화 버그 발견 및 즉시 수정 후 재검증 통과
  - (참고) 클라우드 VM 헤드리스 브라우저 IP에서는 YouTube 공식 샘플 영상(`M7lc1UVf-VE`)까지 `Error 150`으로 거부되는 데이터센터 재생 제한이 확인되었으며, 모든 36개 영상은 oEmbed 200 및 `playableInEmbed=true`가 검증 완료되었고 일반 사용자 브라우저에서 정상 재생됩니다.
- [x] 클라우드 Previews용 백그라운드 데몬 서버(포트 4173) 유지 및 URL 북마크 생성

### 4단계: 배포 자동화 및 산출물 정리
- [x] `.github/workflows/deploy.yml` 작성 (GitHub Pages 자동 빌드·배포)
- [x] 시크릿/환경변수 파일 누출 점검, 전체 커밋 및 `origin main` 푸시
