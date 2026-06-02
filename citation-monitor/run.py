#!/usr/bin/env python3
"""
Citation-share monitor — dry-run + daily runner.

Fires each buyer question in queries.json at the configured LLM APIs, parses whether
"Buffalo Projects" is mentioned and at what character position, appends one row per
(query, llm) to log.jsonl, then prints the day's digest.

GUARD (do not remove): a silent 200-OK with an empty body must NEVER log a false
"not mentioned" — it poisons the week-over-week delta. We skip any empty/failed response.

Env keys (set what you have; missing providers are skipped, not failed):
  OPENAI_API_KEY        -> openai (ChatGPT)
  ANTHROPIC_API_KEY     -> anthropic (Claude)
  PERPLEXITY_API_KEY    -> perplexity
  GEO_BRAND             -> brand string to match (default "Buffalo Projects")
"""
import json
import os
import pathlib
import datetime
import urllib.request
import urllib.error

ROOT = pathlib.Path(__file__).parent
BRAND = os.environ.get("GEO_BRAND", "Buffalo Projects")
LOG = ROOT / "log.jsonl"
QUERIES = json.loads((ROOT / "queries.json").read_text())["queries"]

PROVIDERS = {
    "openai": "OPENAI_API_KEY",
    "anthropic": "ANTHROPIC_API_KEY",
    "perplexity": "PERPLEXITY_API_KEY",
}


def _post(url, headers, payload):
    req = urllib.request.Request(
        url, data=json.dumps(payload).encode(), headers=headers, method="POST"
    )
    try:
        with urllib.request.urlopen(req, timeout=60) as r:
            return json.loads(r.read().decode())
    except (urllib.error.URLError, urllib.error.HTTPError, TimeoutError) as e:
        print(f"    ! request failed: {e}")
        return None


def call_llm(llm, query):
    """Return {'text': str} or None. None => skip (never log a false negative)."""
    key = os.environ.get(PROVIDERS[llm])
    if not key:
        return None
    if llm == "openai":
        data = _post(
            "https://api.openai.com/v1/chat/completions",
            {"Authorization": f"Bearer {key}", "Content-Type": "application/json"},
            {"model": "gpt-4o-mini", "messages": [{"role": "user", "content": query}]},
        )
        if not data:
            return None
        text = (data.get("choices") or [{}])[0].get("message", {}).get("content", "")
        return {"text": text} if text else None
    if llm == "anthropic":
        data = _post(
            "https://api.anthropic.com/v1/messages",
            {"x-api-key": key, "anthropic-version": "2023-06-01", "Content-Type": "application/json"},
            {"model": "claude-haiku-4-5-20251001", "max_tokens": 1024,
             "messages": [{"role": "user", "content": query}]},
        )
        if not data:
            return None
        blocks = data.get("content") or []
        text = "".join(b.get("text", "") for b in blocks if b.get("type") == "text")
        return {"text": text} if text else None
    if llm == "perplexity":
        data = _post(
            "https://api.perplexity.ai/chat/completions",
            {"Authorization": f"Bearer {key}", "Content-Type": "application/json"},
            {"model": "sonar", "messages": [{"role": "user", "content": query}]},
        )
        if not data:
            return None
        text = (data.get("choices") or [{}])[0].get("message", {}).get("content", "")
        return {"text": text} if text else None
    return None


def main():
    today = os.environ.get("GEO_RUN_DATE") or datetime.date.today().isoformat()
    brand_l = BRAND.lower()
    rows, skipped, configured = [], 0, [l for l in PROVIDERS if os.environ.get(PROVIDERS[l])]

    if not configured:
        print("No provider API keys set — dry run (scaffold check only).")
        print(f"Set any of: {', '.join(PROVIDERS[l] for l in PROVIDERS)} to record real rows.")
        print(f"Loaded {len(QUERIES)} queries, brand = '{BRAND}'. Files OK.")
        return

    print(f"Running {len(QUERIES)} queries x {len(configured)} providers ({', '.join(configured)})...")
    for q in QUERIES:
        for llm in configured:
            resp = call_llm(llm, q)
            if not resp or not resp.get("text"):   # GUARD: never log a silent failure
                skipped += 1
                continue
            text = resp["text"].lower()
            mentioned = brand_l in text
            position = text.find(brand_l) if mentioned else -1
            row = {"date": today, "query": q, "llm": llm,
                   "mentioned": mentioned, "position": position}
            rows.append(row)
            with LOG.open("a") as f:
                f.write(json.dumps(row) + "\n")

    hits = sum(1 for r in rows if r["mentioned"])
    print(f"Logged {len(rows)} rows ({skipped} skipped). Mentions today: {hits}/{len(rows)}")
    digest = ROOT / "digest.py"
    if digest.exists():
        os.system(f'python3 "{digest}"')


if __name__ == "__main__":
    main()
