#!/usr/bin/env python3
"""
从 data/config.json 与 data/sponsors.json 生成静态 API 文件：
  - api/qrcodes.json     （赞赏码直链列表与预设金额）
  - api/sponsors.json    （聚合后的赞助者详情：总额、次数、最近时间、全部备注、档位）
  - api/leaderboard.json （按累计赞助金额降序的赞助榜 + 统计摘要）
  - api/index.json       （接口总索引，单次请求即可拿到全部数据）

支持两种输入写法：
  1. 明细模式：{"name": "...", "avatar": "...", "records": [{"amount": 66, "date": "2026-11-19", "note": "..."}]}
  2. 简写模式：{"name": "...", "avatar": "...", "amount": 66, "times": 1, "note": "...", "date": "2026-11-19"}
"""

from __future__ import annotations
import json
import os
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA_DIR = ROOT / "data"
API_DIR = ROOT / "api"


def resolve_tier(total: float, tiers: list[dict]) -> dict:
    sorted_tiers = sorted(tiers, key=lambda t: t["min"])
    matched = {"key": "", "min": 0, "label": {"zh": "", "en": ""}}
    for t in sorted_tiers:
        if total >= t["min"]:
            matched = t
    return {
        "key": matched["key"],
        "min": matched["min"],
        "label": matched.get("label", {}),
    }


def normalize_sponsor(raw: dict, idx: int, tiers: list[dict]) -> dict:
    name = (raw.get("name") or "").strip()
    avatar = (raw.get("avatar") or "").strip()
    records_in = raw.get("records")

    records: list[dict] = []
    if isinstance(records_in, list) and len(records_in) > 0:
        for r in records_in:
            amt = round(float(r.get("amount", 0)), 2)
            records.append({
                "amount": int(amt) if amt.is_integer() else amt,
                "date": (r.get("date") or "").strip(),
                "note": (r.get("note") or "").strip(),
            })
    else:
        amt = round(float(raw.get("amount", 0)), 2)
        times = max(1, int(raw.get("times", 1)))
        total_override = raw.get("total")
        if total_override is not None:
            total_val = round(float(total_override), 2)
        else:
            total_val = round(amt * times, 2)
        records.append({
            "amount": int(amt) if amt.is_integer() else amt,
            "date": (raw.get("date") or "").strip(),
            "note": (raw.get("note") or "").strip(),
        })
        # 若使用简写 times > 1，保留次数与总额计算
        tier = resolve_tier(total_val, tiers)
        return {
            "id": raw.get("id") or f"sp-{idx + 1:02d}",
            "name": name,
            "isAnonymous": name == "",
            "displayName": {
                "zh": name if name else "匿名",
                "en": name if name else "Anonymous",
            },
            "avatar": avatar,
            "hasAvatar": avatar != "",
            "totalAmount": int(total_val) if float(total_val).is_integer() else total_val,
            "times": times,
            "latestAmount": records[0]["amount"],
            "latestDate": records[0]["date"],
            "latestNote": records[0]["note"],
            "notes": [r["note"] for r in records if r["note"]],
            "records": records,
            "tier": tier,
        }

    # 按日期降序排列明细
    records_sorted = sorted(records, key=lambda r: r.get("date") or "", reverse=True)
    total_val = round(sum(float(r["amount"]) for r in records_sorted), 2)
    times = int(raw.get("times")) if raw.get("times") else len(records_sorted)
    tier = resolve_tier(total_val, tiers)

    return {
        "id": raw.get("id") or f"sp-{idx + 1:02d}",
        "name": name,
        "isAnonymous": name == "",
        "displayName": {
            "zh": name if name else "匿名",
            "en": name if name else "Anonymous",
        },
        "avatar": avatar,
        "hasAvatar": avatar != "",
        "totalAmount": int(total_val) if float(total_val).is_integer() else total_val,
        "times": times,
        "latestAmount": records_sorted[0]["amount"],
        "latestDate": records_sorted[0]["date"],
        "latestNote": records_sorted[0]["note"],
        "notes": [r["note"] for r in records_sorted if r["note"]],
        "records": records_sorted,
        "tier": tier,
    }


def main() -> None:
    API_DIR.mkdir(parents=True, exist_ok=True)
    config = json.loads((DATA_DIR / "config.json").read_text(encoding="utf-8"))
    raw_sponsors = json.loads((DATA_DIR / "sponsors.json").read_text(encoding="utf-8"))

    base_url = os.environ.get("BASE_URL", "").rstrip("/")
    tiers = config.get("tiers", [])

    def full_url(rel_path: str) -> str:
        if rel_path.startswith(("http://", "https://", "data:")):
            return rel_path
        rel = rel_path.lstrip("/")
        return f"{base_url}/{rel}" if base_url else rel

    now_iso = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")

    # 1. qrcodes.json
    qrcodes_out = []
    for q in config.get("qrcodes", []):
        if not q.get("image") or q["image"] == "assets/wechat-qr.svg":
            continue
        qrcodes_out.append({
            "id": q["id"],
            "name": q.get("name", {}),
            "path": q["image"],
            "url": full_url(q["image"]),
            "variants": {
                "light": full_url(q["image"]),
                "dark": full_url(q.get("imageDark") or q["image"]),
            },
            "description": q.get("description", {}),
        })

    qrcodes_payload = {
        "version": 1,
        "demo": bool(config.get("demo")),
        "updatedAt": now_iso,
        "currency": config.get("currency", "¥"),
        "presets": config.get("presets", [3, 6, 10, 20, 66, 100]),
        "qrcodes": qrcodes_out,
    }

    # 2. sponsors.json（按最新赞助日期排序）
    normalized = [normalize_sponsor(s, i, tiers) for i, s in enumerate(raw_sponsors)]
    for s in normalized:
        if s["avatar"]:
            s["avatarUrl"] = full_url(s["avatar"])
        else:
            s["avatarUrl"] = ""

    by_recent = sorted(normalized, key=lambda s: (s["latestDate"], s["totalAmount"]), reverse=True)
    total_sum = round(sum(float(s["totalAmount"]) for s in normalized), 2)
    total_times = sum(int(s["times"]) for s in normalized)

    summary = {
        "currency": config.get("currency", "¥"),
        "sponsorCount": len(normalized),
        "totalTimes": total_times,
        "totalAmount": int(total_sum) if float(total_sum).is_integer() else total_sum,
    }

    sponsors_payload = {
        "version": 1,
        "demo": bool(config.get("demo")),
        "updatedAt": now_iso,
        "summary": summary,
        "items": by_recent,
    }

    # 3. leaderboard.json（按累计金额降序）
    ranked = sorted(
        normalized,
        key=lambda s: (float(s["totalAmount"]), int(s["times"]), s["latestDate"]),
        reverse=True,
    )
    leaderboard_items = []
    for rank, s in enumerate(ranked, start=1):
        entry = {"rank": rank, **s}
        leaderboard_items.append(entry)

    leaderboard_payload = {
        "version": 1,
        "demo": bool(config.get("demo")),
        "updatedAt": now_iso,
        "summary": summary,
        "tiers": tiers,
        "items": leaderboard_items,
    }

    # 4. index.json（聚合入口）
    index_payload = {
        "version": 1,
        "demo": bool(config.get("demo")),
        "updatedAt": now_iso,
        "endpoints": {
            "qrcodes": full_url("api/qrcodes.json"),
            "sponsors": full_url("api/sponsors.json"),
            "leaderboard": full_url("api/leaderboard.json"),
        },
        "summary": summary,
        "presets": config.get("presets", [3, 6, 10, 20, 66, 100]),
        "qrcodes": qrcodes_out,
        "leaderboard": leaderboard_items,
    }

    for filename, payload in [
        ("qrcodes.json", qrcodes_payload),
        ("sponsors.json", sponsors_payload),
        ("leaderboard.json", leaderboard_payload),
        ("index.json", index_payload),
    ]:
        (API_DIR / filename).write_text(
            json.dumps(payload, ensure_ascii=False, indent=2) + "\n",
            encoding="utf-8",
        )


if __name__ == "__main__":
    main()
    print("Built api/*.json successfully.")
