# Pulse: Social Listening & Trend Discovery (Demo)

A **frontend-only demo** of an AI-powered social listening tool. It shows how the product will look and work before real data collection is built.

- **Platforms:** Reddit and TikTok (text only: posts, captions, comments, hashtags)
- **Region:** United States and Canada
- **No backend.** All data is static JSON bundled with the app. Filtering, search and aggregation run in the browser.

> Everything in the dataset is fictional. Handles are random (`user_8f3a`), communities are invented, and the app never contacts Reddit, TikTok or any other service.

## Getting started 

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
