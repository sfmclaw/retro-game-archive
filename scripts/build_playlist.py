#!/usr/bin/env python3
"""1996~2003 명작 게임 유튜브 가상 짜깁기 플레이리스트 수집 및 검증 스크립트.

동작 모드:
1. API 수집 모드 (`--collect`):
   - 환경변수 `YOUTUBE_API_KEY`가 설정되어 있으면 YouTube Data API v3
     (`search.list` 최소 호출 + `videoEmbeddable=true`, `videos.list` 일괄 조회로
     설명란 `00:00` 챕터 파싱)로 후보 영상 메타데이터를 수집합니다.
   - `GEMINI_API_KEY`가 함께 설정되어 있으면 챕터가 없는 장편 영상에 한해
     Gemini API (`gemini-3.5-flash-lite` 또는 `gemini-3.8-flash`, Pydantic 구조화 출력)로
     핵심 구간 JSON을 추출합니다.
   - 정책 준수: 조회수·좋아요·댓글 수 등 YouTube API 통계는 절대 영구 저장하지 않습니다.

2. 무키 검증 모드 (`--verify`, 기본값):
   - API 키 없이도 `public/data/playlist.json`의 모든 `videoId` 및 `fallbackVideoIds`가
     실제 존재하고 외부 임베드 재생(`playableInEmbed=true`, oEmbed HTTP 200)이 가능한지,
     타임스탬프 범위가 영상 길이를 초과하지 않는지, 금지된 통계 필드가 없는지 검증합니다.
"""

from __future__ import annotations

import argparse
import concurrent.futures
import json
import os
import re
import sys
import urllib.parse
import urllib.request
from pathlib import Path
from typing import Any

ROOT_DIR = Path(__file__).resolve().parent.parent
PLAYLIST_PATH = ROOT_DIR / "public" / "data" / "playlist.json"

FORBIDDEN_STAT_KEYS = {
    "viewCount",
    "likeCount",
    "dislikeCount",
    "favoriteCount",
    "commentCount",
    "subscriberCount",
    "statistics",
}

DEFAULT_GAMES = [
    {"gameId": "genesis-2", "title": "창세기전 2", "year": 1996, "query": "창세기전2 노코멘트 무비 스토리"},
    {"gameId": "kingdom-of-the-winds", "title": "바람의 나라", "year": 1996, "query": "바람의나라 1996 구버전 플레이"},
    {"gameId": "diablo-1", "title": "디아블로 1", "year": 1996, "query": "Diablo 1 1996 longplay no commentary"},
    {"gameId": "warcraft-2", "title": "워크래프트 2", "year": 1996, "query": "Warcraft 2 Tides of Darkness longplay no commentary"},
    {"gameId": "rhapsody-of-zephyr", "title": "창세기전 외전 서풍의 광시곡", "year": 1998, "query": "서풍의 광시곡 1998 노코멘트 스토리 원작"},
    {"gameId": "starcraft", "title": "스타크래프트", "year": 1998, "query": "StarCraft 1998 original game movie longplay no commentary"},
    {"gameId": "lineage-1", "title": "리니지", "year": 1998, "query": "리니지 1998 구버전 1.63 플레이"},
    {"gameId": "genesis-3", "title": "창세기전 3", "year": 1999, "query": "창세기전3 파트1 노코멘트 무비 스토리"},
    {"gameId": "imjinrok-2", "title": "임진록 2", "year": 2000, "query": "임진록 2 모든 시나리오 클리어 스토리"},
    {"gameId": "arcturus", "title": "악튜러스", "year": 2000, "query": "악튜러스 2000 노코멘트 무비 엔딩"},
    {"gameId": "white-day-2001", "title": "화이트데이", "year": 2001, "query": "White Day 2001 original longplay no commentary"},
    {"gameId": "maplestory-2003", "title": "메이플스토리", "year": 2003, "query": "Old school MapleStory 2003 classic no commentary"},
]

HTTP_HEADERS = {
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
    "Accept-Language": "ko-KR,ko;q=0.9,en-US;q=0.8,en;q=0.7",
}


def parse_timestamp(ts: str) -> int:
    """HH:MM:SS 또는 MM:SS 문자열을 초 단위 정수로 변환합니다."""
    parts = [int(p) for p in ts.strip().split(":")]
    if len(parts) == 3:
        return parts[0] * 3600 + parts[1] * 60 + parts[2]
    if len(parts) == 2:
        return parts[0] * 60 + parts[1]
    return 0


def parse_chapters_from_description(description: str, max_seconds: int = 0) -> list[dict[str, Any]]:
    """영상 설명란에서 00:00 형식의 챕터 타임스탬프를 추출합니다."""
    chapters: list[dict[str, Any]] = []
    for raw_line in description.splitlines():
        line = raw_line.strip()
        m_head = re.match(r"^[\[\(\-\*•\s]*((?:\d{1,2}:)?\d{1,2}:\d{2})[\]\)\s\-–—:|]*(.+)$", line)
        if m_head:
            sec = parse_timestamp(m_head.group(1))
            if max_seconds == 0 or sec < max_seconds:
                chapters.append({"startSeconds": sec, "label": m_head.group(2).strip()[:90]})
            continue
        m_tail = re.match(r"^(.{2,80}?)\s+[\[\(]?((?:\d{1,2}:)?\d{1,2}:\d{2})[\]\)]?$", line)
        if m_tail:
            sec = parse_timestamp(m_tail.group(2))
            if max_seconds == 0 or sec < max_seconds:
                chapters.append({"startSeconds": sec, "label": m_tail.group(1).strip(" -–—:|")[:90]})
    return chapters


def fetch_json(url: str, headers: dict[str, str] | None = None, timeout: int = 12) -> dict[str, Any]:
    req = urllib.request.Request(url, headers=headers or HTTP_HEADERS)
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        return json.loads(resp.read().decode("utf-8", errors="replace"))


def verify_single_video(video_id: str) -> dict[str, Any]:
    """API 키 없이 oEmbed 및 임베드 플레이어 응답으로 재생 가능 여부와 길이를 확인합니다."""
    result: dict[str, Any] = {
        "videoId": video_id,
        "oembedOk": False,
        "embedStatus": None,
        "playableInEmbed": False,
        "durationSeconds": 0,
        "title": "",
        "error": None,
    }
    try:
        oembed_url = (
            "https://www.youtube.com/oembed?url="
            + urllib.parse.quote(f"https://www.youtube.com/watch?v={video_id}", safe="")
            + "&format=json"
        )
        oembed = fetch_json(oembed_url, timeout=8)
        result["oembedOk"] = True
        result["title"] = oembed.get("title", "")
    except Exception as exc:
        result["error"] = f"oEmbed 실패: {exc}"

    try:
        embed_headers = dict(HTTP_HEADERS, Referer="https://example.com/")
        req = urllib.request.Request(f"https://www.youtube.com/embed/{video_id}", headers=embed_headers)
        with urllib.request.urlopen(req, timeout=10) as resp:
            html = resp.read().decode("utf-8", errors="replace")
        idx = html.find('"PLAYER_VARS":')
        if idx != -1:
            start = html.find("{", idx)
            player_vars, _ = json.JSONDecoder().raw_decode(html, start)
            if "embedded_player_response" in player_vars:
                epr = json.loads(player_vars["embedded_player_response"])
                pps = epr.get("previewPlayabilityStatus", {})
                result["embedStatus"] = pps.get("status")
                result["playableInEmbed"] = bool(pps.get("playableInEmbed"))
                tpr = epr.get("embedPreview", {}).get("thumbnailPreviewRenderer", {})
                result["durationSeconds"] = int(tpr.get("videoDurationSeconds", 0) or 0)
    except Exception as exc:
        result["error"] = f"임베드 확인 실패: {exc}"

    result["ok"] = bool(result["oembedOk"] and result["embedStatus"] == "OK" and result["playableInEmbed"])
    return result


def collect_via_youtube_api(api_key: str) -> list[dict[str, Any]]:
    """YouTube Data API v3로 임베드 가능한 원작 롱플레이 후보를 수집합니다(통계 미저장)."""
    collected: list[dict[str, Any]] = []
    candidate_ids_by_game: dict[str, list[str]] = {}
    all_video_ids: list[str] = []

    for game in DEFAULT_GAMES:
        params = urllib.parse.urlencode({
            "part": "snippet",
            "q": game["query"],
            "type": "video",
            "videoEmbeddable": "true",
            "videoDuration": "long",
            "maxResults": 3,
            "key": api_key,
        })
        search_res = fetch_json(f"https://www.googleapis.com/youtube/v3/search?{params}")
        ids = [
            item["id"]["videoId"]
            for item in search_res.get("items", [])
            if item.get("id", {}).get("videoId")
        ]
        candidate_ids_by_game[game["gameId"]] = ids
        all_video_ids.extend(ids)

    # videos.list 일괄 조회 (할당량 절약, statistics 파트는 의도적으로 요청하지 않음)
    details_map: dict[str, dict[str, Any]] = {}
    for i in range(0, len(all_video_ids), 50):
        batch = all_video_ids[i : i + 50]
        if not batch:
            continue
        params = urllib.parse.urlencode({
            "part": "snippet,status,contentDetails",
            "id": ",".join(batch),
            "key": api_key,
        })
        v_res = fetch_json(f"https://www.googleapis.com/youtube/v3/videos?{params}")
        for item in v_res.get("items", []):
            if item.get("status", {}).get("embeddable") and item.get("status", {}).get("privacyStatus") == "public":
                details_map[item["id"]] = item

    gemini_key = os.environ.get("GEMINI_API_KEY", "").strip()
    for game in DEFAULT_GAMES:
        valid_ids = [vid for vid in candidate_ids_by_game.get(game["gameId"], []) if vid in details_map]
        if not valid_ids:
            continue
        primary_id = valid_ids[0]
        snippet = details_map[primary_id].get("snippet", {})
        chapters = parse_chapters_from_description(snippet.get("description", ""))
        entry = {
            "gameId": game["gameId"],
            "title": game["title"],
            "year": game["year"],
            "videoId": primary_id,
            "fallbackVideoIds": valid_ids[1:3],
            "parsedChapters": chapters[:12],
            "needsGeminiAnalysis": len(chapters) < 2 and bool(gemini_key),
        }
        if entry["needsGeminiAnalysis"]:
            entry["geminiSuggestedClips"] = analyze_longplay_with_gemini(primary_id, game["title"], gemini_key)
        collected.append(entry)
    return collected


def analyze_longplay_with_gemini(video_id: str, game_title: str, gemini_key: str) -> list[dict[str, Any]]:
    """챕터가 없는 장편 영상만 Gemini API + Pydantic 구조화 출력으로 핵심 구간을 분석합니다."""
    try:
        from google import genai  # type: ignore
        from google.genai import types  # type: ignore
        from pydantic import BaseModel, Field  # type: ignore
    except ImportError:
        print("[안내] google-genai 또는 pydantic 패키지가 없어 Gemini 분석을 건너뜁니다.", file=sys.stderr)
        return []

    class ClipSuggestion(BaseModel):
        startSeconds: int = Field(description="장면 시작 시각(초)")
        endSeconds: int = Field(description="장면 종료 시각(초)")
        sceneType: str = Field(description="오프닝, 명장면, 보스전, 엔딩 중 하나")
        clipTitle: str = Field(description="한국어 장면 제목")
        nostalgiaNote: str = Field(description="당시 게이머 감성의 한국어 2~3문장 추억 해설")

    class GameClipsResponse(BaseModel):
        clips: list[ClipSuggestion]

    client = genai.Client(api_key=gemini_key)
    model_name = os.environ.get("GEMINI_VIDEO_MODEL", "gemini-3.5-flash-lite")
    prompt = (
        f"고전 게임 '{game_title}' 원작 롱플레이 영상에서 오프닝, 핵심 명장면, 대표 보스전, 엔딩 구간 "
        "3~4개를 선별해 JSON으로 반환해 주세요. 모든 텍스트는 한국어로 작성하세요."
    )
    try:
        response = client.models.generate_content(
            model=model_name,
            contents=[
                types.Part.from_uri(file_uri=f"https://www.youtube.com/watch?v={video_id}", mime_type="video/mp4"),
                prompt,
            ],
            config=types.GenerateContentConfig(
                response_mime_type="application/json",
                response_schema=GameClipsResponse,
            ),
        )
        parsed = GameClipsResponse.model_validate_json(response.text)
        return [c.model_dump() for c in parsed.clips]
    except Exception as exc:
        print(f"[경고] Gemini 분석 실패 ({video_id}): {exc}", file=sys.stderr)
        return []


def check_no_forbidden_stats(node: Any, path: str = "$") -> list[str]:
    """플레이리스트 JSON 내에 금지된 YouTube 통계 필드가 없는지 재귀 점검합니다."""
    violations: list[str] = []
    if isinstance(node, dict):
        for k, v in node.items():
            if k in FORBIDDEN_STAT_KEYS:
                violations.append(f"{path}.{k}")
            violations.extend(check_no_forbidden_stats(v, f"{path}.{k}"))
    elif isinstance(node, list):
        for idx, item in enumerate(node):
            violations.extend(check_no_forbidden_stats(item, f"{path}[{idx}]"))
    return violations


def verify_playlist(playlist_path: Path) -> int:
    """public/data/playlist.json의 무결성과 모든 영상의 임베드 재생 가능 여부를 검증합니다."""
    if not playlist_path.exists():
        print(f"[오류] 플레이리스트 파일이 없습니다: {playlist_path}", file=sys.stderr)
        return 1

    data = json.loads(playlist_path.read_text(encoding="utf-8"))
    stat_violations = check_no_forbidden_stats(data)
    if stat_violations:
        print(f"[오류] 금지된 YouTube 통계 필드가 발견되었습니다: {stat_violations}", file=sys.stderr)
        return 1

    games = data.get("games", []) if isinstance(data, dict) else data
    video_ids: list[str] = []
    for g in games:
        video_ids.append(g["videoId"])
        video_ids.extend(g.get("fallbackVideoIds", []))
        for clip in g.get("clips", []):
            if clip.get("videoId"):
                video_ids.append(clip["videoId"])
    unique_ids = list(dict.fromkeys(video_ids))

    results: dict[str, dict[str, Any]] = {}
    with concurrent.futures.ThreadPoolExecutor(max_workers=10) as pool:
        future_map = {pool.submit(verify_single_video, vid): vid for vid in unique_ids}
        for fut in concurrent.futures.as_completed(future_map):
            vid = future_map[fut]
            results[vid] = fut.result()

    errors: list[str] = []
    total_clips = 0
    for g in games:
        primary = results[g["videoId"]]
        status_mark = "OK" if primary["ok"] else "FAIL"
        print(
            f"[{status_mark}] {g['year']} {g['title']} | primary={g['videoId']} "
            f"(dur={primary['durationSeconds']}s, embed={primary['playableInEmbed']}) | {primary['title'][:55]}"
        )
        if not primary["ok"]:
            errors.append(f"{g['title']} 주 영상({g['videoId']}) 임베드 불가: {primary}")
        for fb in g.get("fallbackVideoIds", []):
            fb_res = results[fb]
            if not fb_res["ok"]:
                errors.append(f"{g['title']} 예비 영상({fb}) 임베드 불가: {fb_res}")
        for idx, clip in enumerate(g.get("clips", [])):
            total_clips += 1
            clip_vid = clip.get("videoId") or g["videoId"]
            clip_res = results[clip_vid]
            dur = clip_res["durationSeconds"]
            if clip["startSeconds"] < 0 or clip["endSeconds"] <= clip["startSeconds"]:
                errors.append(f"{g['title']} 클립 #{idx+1} 구간 오류: {clip['startSeconds']}~{clip['endSeconds']}")
            if dur > 0 and clip["endSeconds"] > dur:
                errors.append(
                    f"{g['title']} 클립 #{idx+1} 종료 시각({clip['endSeconds']}s)이 영상 길이({dur}s)를 초과합니다."
                )

    print(f"\n검증 요약: 게임 {len(games)}편, 클립 {total_clips}개, 고유 유튜브 영상 {len(unique_ids)}개 점검 완료.")
    if errors:
        print("발견된 문제:")
        for e in errors:
            print("  -", e)
        return 1
    print("모든 주 영상·예비 영상의 임베드 가능 여부 및 클립 구간 검증을 통과했습니다.")
    return 0


def main() -> int:
    parser = argparse.ArgumentParser(description="1996~2003 명작 게임 플레이리스트 수집·검증 도구")
    parser.add_argument("--collect", action="store_true", help="YOUTUBE_API_KEY가 있을 때 후보 수집 실행")
    parser.add_argument("--verify", action="store_true", help="public/data/playlist.json 임베드 및 스키마 검증")
    parser.add_argument("--output", type=Path, default=PLAYLIST_PATH, help="대상 playlist.json 경로")
    args = parser.parse_args()

    if args.collect:
        api_key = os.environ.get("YOUTUBE_API_KEY", "").strip()
        if not api_key:
            print("[안내] YOUTUBE_API_KEY가 미설정 상태이므로 API 수집 대신 기존 플레이리스트 검증을 실행합니다.")
            return verify_playlist(args.output)
        candidates = collect_via_youtube_api(api_key)
        print(json.dumps(candidates, ensure_ascii=False, indent=2))
        return 0

    return verify_playlist(args.output)


if __name__ == "__main__":
    raise SystemExit(main())
