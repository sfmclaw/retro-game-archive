#!/usr/bin/env python3
"""
1996~2003 명작 PC 게임 원작 스크린샷 & 잡지 공략 아카이브(v5.0.0) 무결성 검증 스크립트.
- public/data/archive.json 스키마, 100편 내외(>=100편) 연도순 정렬(1996~2003), 작품별 게임 잡지 공략 팁(magazineTips >= 2) 검증
- 악마의 대변인 캡션 무결성 검증: 막 제목(sceneTitle)과 프레임 캡션(frame.caption)의 기계적 중복('[게임명] 막제목') 0건 보장
- 모든 로컬 WebP 스크린샷 파일 존재, 손상 여부, 실제 해상도 일치 및 최소 해상도(>=320x200) 검증
- 금지된 YouTube API 통계 필드(viewCount, likeCount 등) 미포함 검증
"""
import json
import os
import sys
from PIL import Image

REPO_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ARCHIVE_JSON = os.path.join(REPO_ROOT, "public", "data", "archive.json")
PUBLIC_DIR = os.path.join(REPO_ROOT, "public")
FORBIDDEN_KEYS = {
    "viewCount",
    "likeCount",
    "dislikeCount",
    "favoriteCount",
    "commentCount",
    "subscriberCount",
    "statistics",
}
VALID_SCENE_TYPES = {"오프닝", "명장면", "보스전", "엔딩"}


def check_forbidden(obj, path="root"):
    if isinstance(obj, dict):
        for k, v in obj.items():
            if k in FORBIDDEN_KEYS:
                raise ValueError(f"금지된 통계 키 발견: {path}.{k}")
            check_forbidden(v, f"{path}.{k}")
    elif isinstance(obj, list):
        for i, item in enumerate(obj):
            check_forbidden(item, f"{path}[{i}]")


def verify_image(rel_src: str, label: str, expected_size: tuple[int, int] | None = None) -> int:
    if not rel_src.startswith("./screenshots/"):
        raise ValueError(f"{label}: 로컬 ./screenshots/ 경로가 아닙니다: {rel_src}")
    disk_path = os.path.join(PUBLIC_DIR, rel_src[2:])
    if not os.path.isfile(disk_path):
        raise FileNotFoundError(f"{label}: 파일이 존재하지 않습니다: {disk_path}")
    size = os.path.getsize(disk_path)
    if size < 3500:
        raise ValueError(f"{label}: 파일 크기가 비정상적으로 작습니다 ({size} bytes)")
    with Image.open(disk_path) as im:
        im.verify()
    with Image.open(disk_path) as im:
        w, h = im.size
        if w < 320 or h < 200:
            raise ValueError(f"{label}: 해상도가 너무 낮습니다 ({w}x{h})")
        if expected_size and (w, h) != expected_size:
            raise ValueError(
                f"{label}: JSON 표기 해상도({expected_size[0]}x{expected_size[1]})와 실제 이미지({w}x{h}) 불일치"
            )
    return size


def main():
    with open(ARCHIVE_JSON, encoding="utf-8") as f:
        data = json.load(f)

    check_forbidden(data)

    games = data.get("games", [])
    if len(games) < 100 or len(games) > 130:
        raise ValueError(f"100편 내외(100~130편)의 게임이 필요하지만 {len(games)}편이 등록되어 있습니다.")

    years = [g["year"] for g in games]
    if years != sorted(years) or years[0] < 1996 or years[-1] > 2003:
        raise ValueError(f"연도순 정렬(1996~2003) 위반: {years[0]}..{years[-1]}")

    total_frames = 0
    total_tips = 0
    total_bytes = 0
    seen_files = set()
    seen_ids = set()

    for g in games:
        gid = g["gameId"]
        title = g["title"]
        if gid in seen_ids:
            raise ValueError(f"중복 gameId 발견: {gid}")
        seen_ids.add(gid)

        cover = g["coverImage"]
        verify_image(cover, f"{gid}.coverImage")

        tips = g.get("dossier", {}).get("magazineTips", [])
        if not isinstance(tips, list) or len(tips) < 2:
            raise ValueError(
                f"{gid}: 게임 잡지 공략 팁(magazineTips)이 최소 2개 이상 필요합니다. 현재 {len(tips)}개"
            )
        for ti, tip in enumerate(tips):
            if not isinstance(tip, str) or len(tip.strip()) < 15:
                raise ValueError(f"{gid}.magazineTips[{ti}]: 공략 팁 내용이 너무 짧습니다.")
        total_tips += len(tips)

        scenes = g.get("scenes", [])
        scene_types = {s["sceneType"] for s in scenes}
        if scene_types != VALID_SCENE_TYPES:
            raise ValueError(f"{gid}: 4개 막({VALID_SCENE_TYPES})이 모두 필요합니다. 현재: {scene_types}")

        game_frames = 0
        seen_captions_in_game = set()
        for sc in scenes:
            sc_title = sc["sceneTitle"].strip()
            frames = sc.get("frames", [])
            if len(frames) < 1:
                raise ValueError(f"{gid}/{sc['sceneId']}: 최소 1장 이상의 스크린샷이 필요합니다.")
            for fr in frames:
                cap = fr.get("caption", "").strip()
                if not cap or len(cap) < 8:
                    raise ValueError(f"{gid}/{sc['sceneId']}/{fr['id']}: 캡션이 비어 있거나 너무 짧습니다.")
                if cap == sc_title or cap == f"[{title}] {sc_title}":
                    raise ValueError(
                        f"{gid}/{sc['sceneId']}/{fr['id']}: 막 제목과 기계적으로 중복된 캡션 발견: {cap}"
                    )
                if cap in seen_captions_in_game:
                    raise ValueError(f"{gid}/{sc['sceneId']}/{fr['id']}: 게임 내 중복 캡션 발견: {cap}")
                seen_captions_in_game.add(cap)

                size = verify_image(
                    fr["src"],
                    f"{gid}/{sc['sceneId']}/{fr['id']}",
                    expected_size=(fr["width"], fr["height"]),
                )
                if fr["src"] not in seen_files:
                    seen_files.add(fr["src"])
                    total_bytes += size
                game_frames += 1
                total_frames += 1

        if game_frames < 4:
            raise ValueError(f"{gid}: 최소 4장 이상의 스크린샷이 필요합니다. 현재 {game_frames}장")

    print(
        f"[검증 통과] 총 {len(games)}편 (1996~2003), {total_frames}장 원작 WebP 스크린샷, "
        f"잡지 공략 팁 {total_tips}건, 중복 캡션 0건 무결성 확인 완료 "
        f"(총 용량 {total_bytes / (1024 * 1024):.2f} MB, 금지 통계 키 0건)"
    )


if __name__ == "__main__":
    try:
        main()
    except Exception as exc:
        print(f"[검증 실패] {exc}", file=sys.stderr)
        sys.exit(1)
