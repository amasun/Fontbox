#!/usr/bin/env python3
"""Build compact WOFF2 preview subsets and index.json for Nerd Fonts & Free Font."""

from __future__ import annotations

import argparse
import hashlib
import io
import json
import os
import re
import sys
import time
from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path
from typing import Any
from urllib.parse import quote

NERD_RELEASE_API = "https://api.github.com/repos/ryanoasis/nerd-fonts/releases/latest"
NERD_RAW_BASE = "https://raw.githubusercontent.com/ryanoasis/nerd-fonts"
FREEFONT_DATA_URL = "https://raw.githubusercontent.com/jaywcjlove/free-font/main/scripts/data.json"
FREEFONT_RAW_BASE = "https://raw.githubusercontent.com/jaywcjlove/free-font/main/docs"

CHARSET_VERSION = "v1"
ASCII_PRINTABLE = "".join(chr(c) for c in range(0x20, 0x7F))
COMMON_SYMBOLS = "·•…—–“”‘’「」『』【】《》、。，！？：；（）"
CJK_PREVIEW_CHARS = (
    "永和九年岁在癸丑暮春之初会于会稽山阴之兰亭修禊事也"
    "天地玄黄宇宙洪荒日月盈昃辰宿列张寒来暑往秋收冬藏"
    "的一是不了在人我有他这为之大来以个中上们到说国和地也子时道出而要于就下得可你年生"
    "自会那后能对着事其里所去行过家十用发天如然作方成者多日都三小军二无同么经法当起与好看"
    "学进种将还分此心前面又定见只主没公从知现十全美字体预览设计排版标题正文楷宋黑仿圆手写"
    "开源免费商用简体繁体中文汉字数字标点符号春风秋月山水云花鸟鱼虫星空梦想未来生活工作"
)


def compact_key(name: str) -> str:
    return re.sub(r"[\s\-_]+", "", name.strip().lower())


def encode_rel_path(rel: str) -> str:
    return "/".join(quote(seg, safe="") for seg in rel.lstrip("/").split("/"))


def sha256_hex(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def make_session():
    import requests

    s = requests.Session()
    s.headers.update({"User-Agent": "ZFontManager-PreviewCDN/1.0"})
    token = os.environ.get("GITHUB_TOKEN", "").strip()
    if token:
        s.headers["Authorization"] = f"Bearer {token}"
    return s


def subset_to_woff2(font_bytes: bytes, text: str) -> bytes:
    from fontTools.subset import Options, Subsetter
    from fontTools.ttLib import TTFont

    unicodes = sorted({ord(ch) for ch in text if not ch.isspace()} | {0x20})
    options = Options()
    options.layout_features = ["kern", "liga", "clig", "calt"]
    options.hinting = False
    options.desubroutinize = True
    options.name_IDs = [1, 2, 4, 6]

    font = TTFont(io.BytesIO(font_bytes))
    subsetter = Subsetter(options=options)
    subsetter.populate(unicodes=unicodes)
    subsetter.subset(font)

    out = io.BytesIO()
    font.flavor = "woff2"
    font.save(out)
    return out.getvalue()


def load_existing_index(existing_index: str | None, out_dir: Path) -> dict[str, Any]:
    if existing_index:
        if existing_index.startswith(("http://", "https://")):
            try:
                s = make_session()
                r = s.get(existing_index, timeout=20)
                if r.ok:
                    return r.json()
            except Exception as exc:
                print(f"[warn] failed to fetch existing index {existing_index}: {exc}", file=sys.stderr)
        else:
            p = Path(existing_index)
            if p.is_file():
                return json.loads(p.read_text(encoding="utf-8"))
    local = out_dir / "index.json"
    if local.is_file():
        try:
            return json.loads(local.read_text(encoding="utf-8"))
        except Exception:
            pass
    return {}


def collect_nerd_jobs(session, limit: int | None) -> list[dict[str, str]]:
    r = session.get(NERD_RELEASE_API, timeout=30)
    r.raise_for_status()
    tag = r.json()["tag_name"]
    manifest_url = f"{NERD_RAW_BASE}/{tag}/bin/scripts/lib/fonts.json"
    mr = session.get(manifest_url, timeout=30)
    mr.raise_for_status()
    fonts = mr.json().get("fonts", [])

    jobs: list[dict[str, str]] = []
    for item in fonts:
        folder = (item.get("folderName") or "").strip()
        src_rel = (item.get("imagePreviewFontSource") or "").strip()
        name = (item.get("patchedName") or item.get("unpatchedName") or folder).strip()
        if not folder or not src_rel:
            continue
        url = f"{NERD_RAW_BASE}/{tag}/src/unpatched-fonts/{encode_rel_path(src_rel)}"
        jobs.append(
            {
                "key": f"nerd:{folder}",
                "file": f"nerd/{folder}.woff2",
                "url": url,
                "sourceHash": sha256_hex(f"{tag}|{src_rel}|{CHARSET_VERSION}".encode("utf-8")),
                "text": ASCII_PRINTABLE + COMMON_SYMBOLS + name,
            }
        )
        if limit and len(jobs) >= limit:
            break
    return jobs


def collect_freefont_jobs(session, limit: int | None) -> list[dict[str, str]]:
    r = session.get(FREEFONT_DATA_URL, timeout=30)
    r.raise_for_status()
    entries = r.json()

    jobs: list[dict[str, str]] = []
    seen: set[str] = set()
    for item in entries:
        rel_path = (item.get("path") or "").strip()
        lower = rel_path.lower()
        if not (lower.endswith(".ttf") or lower.endswith(".otf")):
            continue
        display_name = (item.get("name") or item.get("familyName") or "").strip()
        fkey = compact_key(display_name)
        if not fkey or fkey in seen:
            continue
        seen.add(fkey)

        short_hash = hashlib.sha1(fkey.encode("utf-8")).hexdigest()[:12]
        url = f"{FREEFONT_RAW_BASE}/{encode_rel_path(rel_path)}"
        jobs.append(
            {
                "key": f"freefont:{fkey}",
                "file": f"freefont/{short_hash}.woff2",
                "url": url,
                "sourceHash": sha256_hex(f"{rel_path}|{item.get('byte', 0)}|{CHARSET_VERSION}".encode("utf-8")),
                "text": ASCII_PRINTABLE + COMMON_SYMBOLS + CJK_PREVIEW_CHARS + display_name,
            }
        )
        if limit and len(jobs) >= limit:
            break
    return jobs


def process_job(
    session,
    job: dict[str, str],
    out_dir: Path,
    prev_items: dict[str, Any],
    force: bool,
) -> tuple[str, dict[str, Any] | None, str]:
    key = job["key"]
    rel_file = job["file"]
    dest = out_dir / rel_file
    prev = prev_items.get(key)

    if (
        not force
        and isinstance(prev, dict)
        and prev.get("sourceHash") == job["sourceHash"]
        and dest.is_file()
    ):
        return key, prev, "skipped"

    try:
        resp = session.get(job["url"], timeout=60)
        resp.raise_for_status()
        woff2 = subset_to_woff2(resp.content, job["text"])
        if len(woff2) < 16:
            return key, None, "empty"
        dest.parent.mkdir(parents=True, exist_ok=True)
        dest.write_bytes(woff2)
        return (
            key,
            {
                "file": rel_file,
                "bytes": len(woff2),
                "sha256": sha256_hex(woff2),
                "sourceHash": job["sourceHash"],
            },
            "built",
        )
    except Exception as exc:
        print(f"[warn] {key} failed: {exc}", file=sys.stderr)
        if isinstance(prev, dict) and dest.is_file():
            return key, prev, "kept-stale"
        return key, None, "failed"


def main() -> int:
    parser = argparse.ArgumentParser(description="Build WOFF2 preview subsets and index.json")
    parser.add_argument("--out-dir", default="dist-previews", help="Output directory")
    parser.add_argument("--sources", default="nerd,freefont", help="Comma-separated sources: nerd,freefont")
    parser.add_argument("--existing-index", default=None, help="Existing index.json URL or local path")
    parser.add_argument("--limit", type=int, default=None, help="Max fonts per source (for testing)")
    parser.add_argument("--workers", type=int, default=6, help="Concurrent workers")
    parser.add_argument("--force", action="store_true", help="Rebuild all items regardless of sourceHash")
    args = parser.parse_args()

    out_dir = Path(args.out_dir)
    out_dir.mkdir(parents=True, exist_ok=True)

    sources = {s.strip().lower() for s in args.sources.split(",") if s.strip()}
    prev_index = load_existing_index(args.existing_index, out_dir)
    prev_items = prev_index.get("items", {}) if isinstance(prev_index, dict) else {}

    session = make_session()
    jobs: list[dict[str, str]] = []
    if "nerd" in sources:
        jobs.extend(collect_nerd_jobs(session, args.limit))
    if "freefont" in sources:
        jobs.extend(collect_freefont_jobs(session, args.limit))

    items: dict[str, Any] = dict(prev_items) if not args.force else {}
    counts = {"built": 0, "skipped": 0, "kept-stale": 0, "failed": 0, "empty": 0}

    with ThreadPoolExecutor(max_workers=max(1, args.workers)) as pool:
        futures = [pool.submit(process_job, make_session(), j, out_dir, prev_items, args.force) for j in jobs]
        for fut in as_completed(futures):
            key, meta, status = fut.result()
            counts[status] = counts.get(status, 0) + 1
            if meta is not None:
                items[key] = meta

    index_obj = {
        "schemaVersion": 1,
        "generatedAt": int(time.time()),
        "charsetVersion": CHARSET_VERSION,
        "items": dict(sorted(items.items())),
    }
    (out_dir / "index.json").write_text(
        json.dumps(index_obj, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )
    print(f"Done: total={len(items)} {counts}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
