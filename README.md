# Pulse: Social Listening & Trend Discovery (Demo)

A **frontend-only demo** of an AI-powered social listening tool. It shows how the product will look and work before real data collection is built.

- **Platforms:** Reddit and TikTok (text only: posts, captions, comments, hashtags)
- **Region:** United States and Canada
- **No backend.** All data is static JSON bundled with the app. Filtering, search and aggregation run in the browser.

> Everything in the dataset is fictional. Handles are random (`user_8f3a`), communities are invented, and the app never contacts Reddit, TikTok or any other service.

## Getting started (for colleagues)

Clone the repo and run it locally. You need **Node 20+** and **git** installed.

```bash
# 1. Clone
git clone https://github.com/awais2723/social-listening-demo.git
cd social-listening-demo

# 2. Install dependencies (creates node_modules/, not committed)
npm install

# 3. Start the dev server
npm run dev        # open http://localhost:5173
```

That's everything — the sample data is bundled in `src/data/`, so the dashboard
works fully offline with no API keys, backend or configuration.

To get the latest changes a teammate pushed:

```bash
git pull
npm install        # only needed if package.json changed
```

> **Node version:** if `npm run dev` fails, check `node -v` is 20 or higher.
> `node_modules/` and `dist/` are intentionally **not** in the repo — `npm install`
> and `npm run build` recreate them.

## Run it

Requires Node 20+.

```bash
npm install
npm run dev        # http://localhost:5173
```

Other scripts:

| Command | What it does |
|---|---|
| `npm run build` | Type-checks and builds static files to `dist/` |
| `npm run preview` | Serves the production build locally |
| `npm run generate` | Regenerates the demo data in `src/data/` |

### Deploying

`npm run build` produces a static site in `dist/`. Netlify (`public/_redirects`) and Vercel (`vercel.json`) are already set up to send all routes to `index.html`, so deep links like `/jobs/job_grocery` work.

## What's in the demo

| Page | Highlights |
|---|---|
| **Overview** | KPI cards, mentions over time (Reddit vs TikTok), rising keywords and hashtags with sparklines, topic bars, platform donut, sentiment over time, trending-terms cloud, latest conversations, and an "AI Summary" placeholder |
| **Search** | Query syntax (`"exact phrase"`, `-exclude`, `#hashtag`; words are combined with AND), filters, three sort orders, highlighted matches, an insight side panel, **Export CSV**, and **Create job from this search** |
| **Conversation detail** | Opens as a modal from any item. Shows the full post, engagement stats and growth chart, collapsible threaded comments, and related conversations. The URL holds `?c=<id>`, so it can be linked |
| **Trends** | Sortable table with an **Emerging** badge, a detail drawer, and **Track this trend**, which opens a prefilled job |
| **Jobs** | Create, edit, pause/resume, run now, duplicate and delete jobs. Schedules are Manual, Hourly, Every 6 hours, Daily or a custom interval. The 5-step form ends with an estimated items-per-run. Each job has a run timeline and a runs chart |
| **Sources** | Reddit and TikTok, each with items collected, last run and a health indicator |

The global filters in the top bar (date range, platform, region) apply to every chart. Dark mode is in the top right.

### Job scheduling

- Jobs and runs are saved to `localStorage`, so they survive page reloads.
- Active jobs run on their **real schedule**: Hourly every hour, Every 6 hours every 6 hours, Daily once a day.
- **Custom** schedules take any interval from **10 seconds to 7 days**, entered in seconds, minutes or hours (e.g. "every 45 seconds" or "every 90 minutes"). A short custom interval is the easiest way to watch runs arrive during a demo.
- **Manual** jobs only run when you press **Run now**. On a scheduled job, Run now does not shift the next scheduled run.
- Jobs only run while the app is open. If a job became due while the tab was closed, it runs once when you return and then continues on schedule.
- Each run produces random but plausible counts. About **1 in 15 runs fails** with a realistic message, such as "Source rate limit reached, will retry next run".
- **Reset demo** (bottom of the sidebar) clears `localStorage` and reloads the original sample data.

## Demo data

`scripts/generate-data.ts` (run with `npm run generate`) writes:

| File | Contents |
|---|---|
| `items.json` | ~1,500 posts and comments over 30 days. Comments are threaded up to 3 levels |
| `trends.json` | Tracked keywords and hashtags, with daily counts per platform |
| `jobs.json` | 5 sample collection jobs (active, paused, completed, failed) |
| `job_runs.json` | About 2 weeks of run history |
| `sources.json` | Source catalogue |

The generator uses a fixed seed, so output is reproducible. Use `npm run generate -- --seed 7` for a different dataset. It builds **four emerging trends** that spike in the last 3–5 days: *ai agent*, *run club*, *no-buy* and *protein coffee*. The steady themes include grocery prices, return-to-office, dating app fatigue, Gen Z budgeting, rent and viral dupes.

At load time, all timestamps are shifted so the newest item lines up with "now". The demo stays current no matter when it is opened.

## Pulling real Reddit data (`scripts/reddit_fetch.py`)

`scripts/reddit_fetch.py` fetches real Reddit search / listing data through
Reddit's **official OAuth API** — the supported, Terms-compliant way to read
Reddit without a browser. It uses only the Python standard library (Python 3.9+),
reads credentials from environment variables, and honors Reddit's published rate
limits. It does **not** replay a browser session or bypass any bot protection.

```bash
export REDDIT_CLIENT_ID=xxxx
export REDDIT_CLIENT_SECRET=xxxx
# optional, to act as a user instead of app-only:
export REDDIT_USERNAME=you
export REDDIT_PASSWORD=yourpassword

python3 scripts/reddit_fetch.py --query "grocery prices" --limit 200 --out src/data/reddit_live.json
python3 scripts/reddit_fetch.py --subreddit FrugalNorth --sort new --limit 100
```

Output records match the dashboard's `Item` shape (`src/types.ts`), with
`sentiment` / `topic` / `region` left `null` for a later classifier step rather
than fabricated.

> **Heads-up on access:** as of November 2025 Reddit **closed self-service API
> app creation**. New OAuth credentials now require approval under Reddit's
> Responsible Builder Policy, and the old "create app" form may show
> *"Max clients have been reached"* even on accounts with no apps. Request access
> through Reddit's Developer Platform before expecting this script to authenticate.
> Never commit your client secret — keep it in environment variables only.

## Connecting a real API later

All data access goes through **`src/lib/dataService.ts`**. No page or component imports the JSON files directly.

To switch to a real backend:

1. Replace `loadDataset()` with API calls that return the same shapes (types in `src/types.ts`).
2. For large datasets, move `searchItems()`, `computeTrends()` and `itemsForJob()` to server endpoints and keep their signatures.
3. Replace the job functions in `src/context/jobs.tsx` (`createJob`, `updateJob`, `runNow`, …) with API calls and let a backend scheduler run the jobs. Then remove the in-browser scheduler in that file and the fake run results in `src/lib/simulator.ts`. Keep `intervalMs()` / `scheduleLabel()` for display.

## Project structure

```
src/
  data/            static JSON (generated)
  lib/             dataService.ts (load/filter/search/aggregate), match.ts (query parsing),
                   storage.ts (localStorage), simulator.ts (fake job runs), format.ts
  context/         data, global filters + theme, jobs (+ scheduler), toasts
  components/      ui primitives, charts, layout, ItemCard, CommentThread,
                   ConversationModal, widgets (KPIs, trend drawer), jobParts
  pages/           Overview, Search, Trends, Jobs, JobForm, JobDetail, Sources
scripts/
  generate-data.ts
```

**Stack:** React 19, TypeScript, Vite, Tailwind CSS v4, Recharts, lucide-react, React Router.
