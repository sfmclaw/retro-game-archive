# AGENTS.md — 1996~2003 명작 게임 유튜브 가상 짜깁기 아카이브 프로젝트 지침

이 문서는 원격 에이전트(Antigravity Cloud / Remote Agents) 및 향후 협업 세션에서 자동으로 참조되는 저장소 작업 규칙입니다.

## 1. 언어 규칙
- 모든 사용자 응답, 코드 주석, UI 텍스트, 커밋 메시지, 문서는 반드시 **한국어**로 작성합니다.

## 2. YouTube 정책 및 플레이어 UI 준수
- **YouTube 플레이어 오버레이 절대 금지**: 16:9 YouTube IFrame 플레이어 영역 및 하단 컨트롤 바 위에 어떠한 자막 카드, 배지, 버튼, 반투명 레이어, 워터마크, 툴팁도 절대 겹쳐 배치하지 않습니다.
- 플레이어 크기는 데스크톱 기준 최소 `480x270px` 이상(16:9 비율 유지)을 보장하며, 모든 부가 정보(타임라인, 추억 해설, 구간 목차, 컨트롤, 편집기, 필터)는 반드시 플레이어 바깥(사이드바 또는 하단)에 배치합니다.
- iframe에는 `referrerpolicy="strict-origin-when-cross-origin"`을 적용하고 `playerVars`에 `playsinline: 1`, `enablejsapi: 1`, `rel: 0`, `origin: window.location.origin`을 설정합니다.
- 영상은 원작 그대로(1996~2003 오리지널) 감상 가능한 공개 무해설 롱플레이/컷신 영상을 우선하며, 리메이크판이나 스트리머 해설 영상은 제외합니다.
- 가상의 `videoId`를 절대 지어내지 않으며, 반드시 실제 존재 및 외부 임베드 재생 가능 여부를 검증한 뒤 `public/data/playlist.json`에 반영합니다.

## 3. YouTube API 데이터 저장 금지 규칙
- **YouTube API 통계 영구 저장 금지**: 조회수(`viewCount`), 좋아요(`likeCount`), 댓글 수(`commentCount`), 구독자 수 등 YouTube API 통계 수치는 `public/data/playlist.json`이나 데이터베이스, 저장소 내 어떠한 파일에도 영구 저장하지 않습니다.

## 4. 보안 및 시크릿 관리
- **API 키·시크릿 커밋 절대 금지**: `YOUTUBE_API_KEY`, `GEMINI_API_KEY`, `.env`, 토큰 파일 등 민감한 비밀 정보는 절대 Git에 커밋하거나 코드에 하드코딩하지 않습니다.
- 환경변수에서만 키를 읽고, 커밋 전 `git status` 및 `git diff`로 시크릿 누출 여부를 반드시 점검합니다.
