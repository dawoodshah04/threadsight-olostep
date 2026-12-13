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

```mermaid
flowchart TB
    web["<b>Next.js web app</b> · apps/web :3000<br/>Research form, tabs, live progress,<br/>ranked problems, Markdown/JSON export"]

    subgraph api["NestJS API · apps/api :3001"]
        direction LR
        reports[("Saved reports<br/>data/reports/*.json")]
        miner["<b>MinerModule</b><br/>Job orchestration, SSE stream"]
        olo["<b>OlostepModule</b><br/>Search, read, rank"]
        miner --> reports
        miner --> olo
    end

    subgraph ext["Olostep API · api.olostep.com/v1"]
        direction LR
        s1["<b>1 Search</b><br/>/v1/searches"] --> s2["<b>2 Scrape / Batch</b><br/>/v1/scrapes, /v1/batches"] --> s3["<b>3 Answers</b><br/>/v1/answers (json_format)"]
    end

    web -- "HTTP + SSE" --> miner
    olo -- "HTTPS" --> s1

    classDef app fill:#E1F5EE,stroke:#0F6E56,color:#04342C
    classDef service fill:#FAECE7,stroke:#993C1D,color:#4A1B0C
    class web,miner,olo app
    class s1,s2,s3 service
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
