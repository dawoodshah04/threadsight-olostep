# Threadsight

> Turn raw user complaints from Reddit, Hacker News, X, Stack Overflow, GitHub, and trusted forums into a ranked list of **Problems Worth Solving**—with real source links, severity/frequency signals, and competitor wedges.

---

## How Threadsight Works

Threadsight uses **Olostep as its entire web-intelligence and synthesis backbone** (no external LLM API keys required):

1. **Discovery (`POST /v1/searches`)**: Queries live discussions across `reddit.com`, `news.ycombinator.com`, `stackoverflow.com`, `quora.com`, GitHub Issues, GitHub Discussions, `x.com`, `indiehackers.com` and `g2.com`. GitHub Issues and Discussions get their own searches, filtered to real issue and discussion pages, and are flagged in the UI as **feature gaps** using `include_domains` and complaint-hunting search patterns (`"frustrated with"`, `"alternative to"`, `"hate"`, `"broken"`, `"wish there was"`).
2. **Deep Thread Extraction (`POST /v1/scrapes` & `POST /v1/batches`)**: Extracts clean Markdown from the top discovered forum threads and comment sections (using parallel Scrapes for small sets and Olostep Batches for larger manifests) so the agent reads real user context rather than just search snippets.
3. **Structured Problem Synthesis (`POST /v1/answers`)**: Uses Olostep's Answers API with a strict `json_format` schema to cluster raw complaints into ranked **Problems Worth Solving** (severity score `1–10`, frequency signal, willingness-to-pay signal, affected persona, verbatim evidence, solution wedge, and verified `sources[]` URLs). In **Competitor Comparison** mode, it also builds a side-by-side **Competitor Pain Matrix**.

---

## Architecture

```
Next.js App Router (apps/web :3000)
   ├── Single-Target Discovery & Competitor Comparison UI
   ├── Real-time SSE Pipeline Progress
   └── Ranked "Problems Worth Solving" Cards + Markdown/JSON Export
          │
          ▼ HTTP + SSE
NestJS API (apps/api :3001)
   ├── MinerModule (job orchestration, SSE stream, report persistence)
   └── OlostepModule (Search → Scrape/Batch → Answers with json_format)
          │
          ▼ HTTPS
Olostep API (https://api.olostep.com/v1)
```

---

## Quick Start

### 1. Configure Environment
Create `apps/api/.env`:
```env
OLOSTEP_API_KEY=your_olostep_api_key_here
PORT=3001
```

### 2. Install Dependencies
```bash
npm --prefix apps/api install
npm --prefix apps/web install
```

### 3. Run Both Apps
Terminal 1 (NestJS API):
```bash
npm run dev:api
```
Terminal 2 (Next.js Web):
```bash
npm run dev:web
```
Open `http://localhost:3000`. The Olostep key is read only from `apps/api/.env` on the server; it is never entered in or sent from the browser.
