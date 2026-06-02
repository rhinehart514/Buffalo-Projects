#!/usr/bin/env python3
"""
Citation-share digest. Reads log.jsonl, reports citation share = mentions / total queries,
per LLM, with the week-over-week delta. Track the DELTA, not the absolute — it moves slowly.

Citation share is the KPI GA4 cannot give you: Claude emits no numbered citations and much
AI-referral traffic arrives direct-shaped, so the only way to see it is firing the queries.

Optional: set SLACK_WEBHOOK_URL to post the digest to Slack.
"""
import json
import os
import pathlib
import datetime
import urllib.request

ROOT = pathlib.Path(__file__).parent
LOG = ROOT / "log.jsonl"


def load():
    if not LOG.exists() or not LOG.read_text().strip():
        return []
    return [json.loads(l) for l in LOG.read_text().splitlines() if l.strip()]


def share_by_llm(rows):
    out = {}
    for r in rows:
        d = out.setdefault(r["llm"], {"hits": 0, "total": 0})
        d["total"] += 1
        if r["mentioned"]:
            d["hits"] += 1
    return {k: (v["hits"] / v["total"] if v["total"] else 0.0) for k, v in out.items()}


def in_window(rows, start, end):
    return [r for r in rows if start <= r["date"] < end]


def main():
    rows = load()
    if not rows:
        print("citation-monitor: no rows yet. Run run.py with provider keys set.")
        return

    today = os.environ.get("GEO_RUN_DATE") or datetime.date.today().isoformat()
    t = datetime.date.fromisoformat(today)
    wk = (t - datetime.timedelta(days=7)).isoformat()
    wk2 = (t - datetime.timedelta(days=14)).isoformat()

    this_week = in_window(rows, wk, (t + datetime.timedelta(days=1)).isoformat())
    last_week = in_window(rows, wk2, wk)

    cur = share_by_llm(this_week)
    prev = share_by_llm(last_week)

    lines = [f"*Citation share — Buffalo Projects* (week ending {today})", ""]
    for llm in sorted(set(cur) | set(prev)):
        c = cur.get(llm, 0.0)
        p = prev.get(llm)
        delta = f"{(c - p) * 100:+.0f}pt WoW" if p is not None else "new"
        lines.append(f"  {llm:<12} {c * 100:4.0f}%   ({delta})")
    overall = (sum(1 for r in this_week if r["mentioned"]) / len(this_week)) if this_week else 0.0
    lines += ["", f"  overall this week: {overall * 100:.0f}%  ({len(this_week)} query-runs)"]
    digest = "\n".join(lines)
    print(digest)

    hook = os.environ.get("SLACK_WEBHOOK_URL")
    if hook:
        try:
            req = urllib.request.Request(
                hook, data=json.dumps({"text": digest}).encode(),
                headers={"Content-Type": "application/json"}, method="POST")
            urllib.request.urlopen(req, timeout=15)
            print("\n(posted to Slack)")
        except Exception as e:
            print(f"\n(slack post failed: {e})")


if __name__ == "__main__":
    main()
