#!/usr/bin/env python3
"""
reddit_fetch.py — pull Reddit search / listing data via the official OAuth API.

This is the supported, Terms-compliant way to read Reddit search and listing
data without a browser. It does NOT replay a browser session, spoof a human,
or defeat any bot protection — it authenticates as a registered API client and
honors Reddit's published rate limits.

Setup
-----
1. Create a "script" app at https://www.reddit.com/prefs/apps
   (gives you a client id + client secret).
2. Export credentials (never hard-code them):

     export REDDIT_CLIENT_ID=xxxx
     export REDDIT_CLIENT_SECRET=xxxx
     # App-only (read public data) needs only the two above.
     # To act as a user instead, also set:
     export REDDIT_USERNAME=you
     export REDDIT_PASSWORD=yourpassword

3. Run:

     python3 scripts/reddit_fetch.py --query "grocery prices" --limit 200
     python3 scripts/reddit_fetch.py --subreddit FrugalNorth --sort new --limit 100
     python3 scripts/reddit_fetch.py --query "ai agent" --out src/data/reddit_live.json

Output is a JSON file of records shaped like the dashboard's `Item` type, so it
can feed the same views as the sample data.

Compliance notes
----------------
* Reddit Data API Terms: https://www.redditinc.com/policies/data-api-terms
* Set a descriptive, unique User-Agent (required by Reddit).
* The API returns x-ratelimit-remaining / x-ratelimit-reset headers; this script
  reads them and sleeps when the budget runs low, rather than hammering.
"""
from __future__ import annotations

import argparse
import json
import os
import sys
import time
import urllib.parse
import urllib.request
from datetime import datetime, timezone

# A descriptive User-Agent is required by Reddit. Format they recommend:
# <platform>:<app id>:<version> (by /u/<reddit username>)
USER_AGENT = os.environ.get(
    "REDDIT_USER_AGENT",
    "python:social-listening-demo:0.1 (by /u/your_reddit_username)",
)

TOKEN_URL = "https://www.reddit.com/api/v1/access_token"
API_BASE = "https://oauth.reddit.com"


class RateLimiter:
    """Tracks Reddit's x-ratelimit-* headers and paces requests accordingly."""

    def __init__(self) -> None:
        self.remaining: float | None = None
        self.reset: float | None = None

    def update(self, headers) -> None:
        rem = headers.get("x-ratelimit-remaining")
        rst = headers.get("x-ratelimit-reset")
        if rem is not None:
            try:
                self.remaining = float(rem)
            except ValueError:
                pass
        if rst is not None:
            try:
                self.reset = float(rst)
            except ValueError:
                pass

    def wait_if_needed(self) -> None:
        # When the budget is nearly spent, wait for the window to reset.
        if self.remaining is not None and self.remaining < 2 and self.reset:
            sleep_for = min(self.reset + 1, 60)
            print(f"  [rate-limit] {self.remaining} left; sleeping {sleep_for:.0f}s",
                  file=sys.stderr)
            time.sleep(sleep_for)
        else:
            # Gentle default spacing: well under the ~100 req/min allowance.
            time.sleep(1.0)


def _require_env(name: str) -> str:
    val = os.environ.get(name)
    if not val:
        sys.exit(f"Missing required environment variable: {name}")
    return val


def get_token() -> str:
    """Obtain an OAuth bearer token. App-only unless a username/password is set."""
    client_id = _require_env("REDDIT_CLIENT_ID")
    client_secret = _require_env("REDDIT_CLIENT_SECRET")
    username = os.environ.get("REDDIT_USERNAME")
    password = os.environ.get("REDDIT_PASSWORD")

    if username and password:
        data = {
            "grant_type": "password",
            "username": username,
            "password": password,
        }
    else:
        # Installed/app-only read access to public data.
        data = {"grant_type": "client_credentials"}

    body = urllib.parse.urlencode(data).encode()
    req = urllib.request.Request(TOKEN_URL, data=body, method="POST")
    req.add_header("User-Agent", USER_AGENT)

    # HTTP Basic auth with the app's client id/secret.
    import base64

    cred = base64.b64encode(f"{client_id}:{client_secret}".encode()).decode()
    req.add_header("Authorization", f"Basic {cred}")

    try:
        with urllib.request.urlopen(req, timeout=30) as resp:
            payload = json.load(resp)
    except urllib.error.HTTPError as e:
        detail = e.read().decode(errors="replace")
        sys.exit(f"Auth failed ({e.code}): {detail}")

    token = payload.get("access_token")
    if not token:
        sys.exit(f"No access_token in response: {payload}")
    return token


def api_get(path: str, params: dict, token: str, limiter: RateLimiter) -> dict:
    limiter.wait_if_needed()
    url = f"{API_BASE}{path}?{urllib.parse.urlencode(params)}"
    req = urllib.request.Request(url)
    req.add_header("User-Agent", USER_AGENT)
    req.add_header("Authorization", f"Bearer {token}")

    try:
        with urllib.request.urlopen(req, timeout=30) as resp:
            limiter.update(resp.headers)
            return json.load(resp)
    except urllib.error.HTTPError as e:
        limiter.update(e.headers)
        if e.code == 429:
            # Respect the rate limit: back off and let the caller retry.
            print("  [429] rate limited; backing off 10s", file=sys.stderr)
            time.sleep(10)
            return {"_retry": True}
        detail = e.read().decode(errors="replace")[:300]
        sys.exit(f"Request failed ({e.code}) for {path}: {detail}")


def normalize_post(child: dict) -> dict:
    """Map a Reddit 'link' (t3) object to the dashboard's Item shape."""
    d = child.get("data", {})
    fullname = f"t3_{d.get('id', '')}"
    created = datetime.fromtimestamp(
        d.get("created_utc", 0), tz=timezone.utc
    ).isoformat()
    return {
        "id": fullname,
        "platform": "reddit",
        "type": "post",
        "parentId": None,
        "rootId": fullname,
        "depth": 0,
        "community": f"r/{d.get('subreddit', '')}",
        "author": d.get("author", "[unknown]"),
        "title": d.get("title"),
        "text": d.get("selftext", "") or "",
        "hashtags": [],  # Reddit posts don't use hashtags; left empty by design
        "createdAt": created,
        "likes": int(d.get("score", 0)),
        "comments": int(d.get("num_comments", 0)),
        "shares": 0,  # Reddit's API does not expose a share count
        "views": int(d.get("view_count") or 0),
        # The fields below are left as nulls/placeholders for a classifier step;
        # this fetcher does not fabricate sentiment/topic/region.
        "sentiment": None,
        "topic": None,
        "region": None,
        "_permalink": "https://www.reddit.com" + d.get("permalink", ""),
    }


def search(query: str, limit: int, sort: str, token: str,
           limiter: RateLimiter, subreddit: str | None) -> list[dict]:
    items: list[dict] = []
    after: str | None = None
    path = f"/r/{subreddit}/search" if subreddit else "/search"

    while len(items) < limit:
        page_size = min(100, limit - len(items))
        params = {
            "q": query,
            "limit": page_size,
            "sort": sort,
            "type": "link",
            "raw_json": 1,
        }
        if subreddit:
            params["restrict_sr"] = "true"
        if after:
            params["after"] = after

        resp = api_get(path, params, token, limiter)
        if resp.get("_retry"):
            continue

        data = resp.get("data", {})
        children = data.get("children", [])
        if not children:
            break
        for c in children:
            if c.get("kind") == "t3":
                items.append(normalize_post(c))
        print(f"  fetched {len(items)}/{limit}", file=sys.stderr)

        after = data.get("after")
        if not after:
            break

    return items[:limit]


def listing(subreddit: str, limit: int, sort: str, token: str,
            limiter: RateLimiter) -> list[dict]:
    items: list[dict] = []
    after: str | None = None
    path = f"/r/{subreddit}/{sort}"

    while len(items) < limit:
        params = {"limit": min(100, limit - len(items)), "raw_json": 1}
        if after:
            params["after"] = after
        resp = api_get(path, params, token, limiter)
        if resp.get("_retry"):
            continue
        data = resp.get("data", {})
        children = data.get("children", [])
        if not children:
            break
        for c in children:
            if c.get("kind") == "t3":
                items.append(normalize_post(c))
        print(f"  fetched {len(items)}/{limit}", file=sys.stderr)
        after = data.get("after")
        if not after:
            break
    return items[:limit]


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__,
                                 formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--query", help="Search query (full-text search).")
    ap.add_argument("--subreddit", help="Restrict search, or (without --query) list this subreddit.")
    ap.add_argument("--sort", default="relevance",
                    help="search: relevance|new|top|comments; listing: hot|new|top|rising")
    ap.add_argument("--limit", type=int, default=100, help="Max posts to fetch.")
    ap.add_argument("--out", help="Write JSON here (default: stdout).")
    args = ap.parse_args()

    if not args.query and not args.subreddit:
        ap.error("Provide --query and/or --subreddit.")

    print("Authenticating with Reddit OAuth...", file=sys.stderr)
    token = get_token()
    limiter = RateLimiter()

    if args.query:
        sort = args.sort if args.sort in {"relevance", "new", "top", "comments"} else "relevance"
        print(f"Searching for {args.query!r} (sort={sort})...", file=sys.stderr)
        items = search(args.query, args.limit, sort, token, limiter, args.subreddit)
    else:
        sort = args.sort if args.sort in {"hot", "new", "top", "rising"} else "hot"
        print(f"Listing r/{args.subreddit} ({sort})...", file=sys.stderr)
        items = listing(args.subreddit, args.limit, sort, token, limiter)

    out = {
        "generatedAt": datetime.now(timezone.utc).isoformat(),
        "source": "reddit-official-api",
        "count": len(items),
        "items": items,
    }
    text = json.dumps(out, indent=2, ensure_ascii=False)

    if args.out:
        with open(args.out, "w", encoding="utf-8") as f:
            f.write(text)
        print(f"Wrote {len(items)} items to {args.out}", file=sys.stderr)
    else:
        print(text)


if __name__ == "__main__":
    main()
