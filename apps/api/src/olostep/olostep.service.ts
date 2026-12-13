import { Injectable, Logger } from '@nestjs/common';
import {
  CompetitorPainRow,
  MineMode,
  ProblemWorthSolving,
  ScrapedThread,
  SearchLink,
} from './olostep.types';

const OLOSTEP_BASE_URL = 'https://api.olostep.com/v1';

export interface SynthesisResult {
  executive_summary: string;
  problems: ProblemWorthSolving[];
  competitor_matrix?: CompetitorPainRow[];
  sources: string[];
  credits_consumed: number;
}

@Injectable()
export class OlostepService {
  private readonly logger = new Logger(OlostepService.name);

  private getApiKey(): string {
    const key = process.env.OLOSTEP_API_KEY?.trim();
    if (!key) {
      throw new Error(
        'OLOSTEP_API_KEY is missing. Set it in apps/api/.env and restart the API (get credits with promo code OL75LH at olostep.com).',
      );
    }
    return key;
  }

  private async request<T>(
    path: string,
    options: { method?: 'GET' | 'POST'; body?: unknown; apiKey?: string } = {},
  ): Promise<T> {
    const apiKey = this.getApiKey();
    const res = await fetch(`${OLOSTEP_BASE_URL}${path}`, {
      method: options.method ?? 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: options.body ? JSON.stringify(options.body) : undefined,
    });

    if (!res.ok) {
      const text = await res.text();
      throw new Error(`Olostep API ${path} failed (${res.status}): ${text}`);
    }

    return (await res.json()) as T;
  }

  /**
   * Step 1: Discover complaint threads via Olostep Search API (/v1/searches).
   */
  async searchComplaints(
    target: string,
    domains: string[],
    limit = 12,
    apiKey?: string,
    options: { query?: string; urlPattern?: RegExp } = {},
  ): Promise<{ links: SearchLink[]; credits: number }> {
    const query =
      options.query ??
      `${target} complaints OR frustrated OR "alternative to" OR "hate" OR "broken" OR "wish there was"`;
    const payload: Record<string, unknown> = {
      query,
      limit,
    };
    if (domains.length > 0) {
      payload.include_domains = domains;
    }

    const data = await this.request<{
      id?: string;
      links?: Array<{ title?: string; url?: string; description?: string }>;
      result?: { links?: Array<{ title?: string; url?: string; description?: string }> };
      credits_consumed?: number;
    }>('/searches', { body: payload, apiKey });

    // Olostep returns results under result.links; older responses used a top-level links array.
    const rawLinks = data.result?.links ?? data.links ?? [];

    const seen = new Set<string>();
    const links: SearchLink[] = [];
    for (const item of rawLinks) {
      if (!item.url || seen.has(item.url)) continue;
      if (options.urlPattern && !options.urlPattern.test(item.url)) continue;
      seen.add(item.url);
      links.push({
        title: item.title || item.url,
        url: item.url,
        description: item.description || '',
      });
    }

    return { links, credits: data.credits_consumed ?? 1 };
  }

  /**
   * Step 2: Extract full thread Markdown via Olostep Scrapes (/v1/scrapes) or Batches (/v1/batches).
   * Uses parallel scrapes for <= 4 URLs (low latency) and Batches for >= 5 URLs.
   */
  async scrapeThreads(
    links: SearchLink[],
    apiKey?: string,
  ): Promise<{ threads: ScrapedThread[]; endpointUsed: string; credits: number }> {
    const selected = links.slice(0, 6);
    if (selected.length === 0) {
      return { threads: [], endpointUsed: 'none', credits: 0 };
    }

    if (selected.length <= 4) {
      const settled = await Promise.allSettled(
        selected.map(async (link) => {
          const data = await this.request<{
            result?: { markdown_content?: string };
            markdown_content?: string;
            credits_consumed?: number;
          }>('/scrapes', {
            body: {
              url_to_scrape: link.url,
              formats: ['markdown'],
            },
            apiKey,
          });
          const markdown =
            data.result?.markdown_content || data.markdown_content || link.description || '';
          return {
            thread: {
              url: link.url,
              title: link.title,
              markdown: markdown.slice(0, 4500),
            } satisfies ScrapedThread,
            credits: data.credits_consumed ?? 1,
          };
        }),
      );

      const threads: ScrapedThread[] = [];
      let credits = 0;
      for (const item of settled) {
        if (item.status === 'fulfilled') {
          threads.push(item.value.thread);
          credits += item.value.credits;
        }
      }
      return { threads, endpointUsed: '/v1/scrapes', credits };
    }

    // Batch API for 5+ URLs
    const batch = await this.request<{ id: string }>('/batches', {
      body: {
        items: selected.map((link, idx) => ({
          custom_id: `thread-${idx + 1}`,
          url: link.url,
        })),
      },
      apiKey,
    });

    const maxAttempts = 18;
    for (let attempt = 0; attempt < maxAttempts; attempt++) {
      await new Promise((resolve) => setTimeout(resolve, 2500));
      const status = await this.request<{
        status: string;
        completed_urls?: number;
        total_urls?: number;
      }>(`/batches/${batch.id}`, { method: 'GET', apiKey });

      if (status.status === 'completed') {
        break;
      }
      if (status.status === 'failed') {
        throw new Error(`Olostep batch ${batch.id} failed`);
      }
    }

    const itemsRes = await this.request<{
      items?: Array<{
        custom_id?: string;
        url?: string;
        retrieve_id?: string;
      }>;
    }>(`/batches/${batch.id}/items`, { method: 'GET', apiKey });

    const threads: ScrapedThread[] = [];
    for (const item of itemsRes.items ?? []) {
      const matched = selected.find((l) => l.url === item.url);
      let markdown = matched?.description || '';
      if (item.retrieve_id) {
        try {
          const retrieved = await this.request<{ markdown_content?: string }>(
            `/retrieve?retrieve_id=${encodeURIComponent(item.retrieve_id)}&formats=markdown`,
            { method: 'GET', apiKey },
          );
          if (retrieved.markdown_content) {
            markdown = retrieved.markdown_content.slice(0, 4500);
          }
        } catch (err) {
          this.logger.warn(`Failed to retrieve batch item ${item.retrieve_id}: ${String(err)}`);
        }
      }
      if (item.url) {
        threads.push({
          url: item.url,
          title: matched?.title,
          markdown,
        });
      }
    }

    return {
      threads,
      endpointUsed: '/v1/batches',
      credits: threads.length,
    };
  }

  /**
   * Step 3: Synthesize & rank "Problems Worth Solving" via Olostep Answers API (/v1/answers).
   */
  async synthesizeProblems(
    targets: string[],
    threads: ScrapedThread[],
    mode: MineMode,
    apiKey?: string,
  ): Promise<SynthesisResult> {
    const contextBlock = threads
      .map(
        (t, idx) =>
          `[Source ${idx + 1}] ${t.title || 'Thread'} (${t.url})\n${t.markdown.slice(0, 2200)}`,
      )
      .join('\n\n---\n\n');

    const targetLabel =
      mode === 'compare' ? targets.join(' vs ') : targets[0];

    const task = [
      `You are a product discovery analyst. Analyze real user complaints from Reddit, Hacker News, X, Stack Overflow, Quora, GitHub Issues, GitHub Discussions, and forums about: ${targetLabel}.`,
      `Treat open GitHub issues and discussions as evidence of unresolved product or feature gaps: say so in problem_summary and aim suggested_solution_wedge at closing that gap.`,
      `Use the scraped forum discussions below AND live web verification to identify the top 5-6 concrete, high-value "Problems Worth Solving".`,
      `Every problem MUST cite real post URLs from the provided sources or verified web results.`,
      mode === 'compare'
        ? `Also populate competitor_matrix comparing each product (${targets.join(', ')}) with top_complaints, switching_triggers, and wedge_opportunity.`
        : `Leave competitor_matrix as an empty array.`,
      `Be specific, grounded, and business-actionable. Return valid JSON matching json_format.`,
      `\nScraped Forum Evidence:\n${contextBlock}`,
    ].join('\n');

    const jsonFormat = {
      executive_summary: '',
      problems: [
        {
          id: 'prob-1',
          title: '',
          problem_summary: '',
          severity_score: 8,
          frequency_signal: 'High',
          willingness_to_pay_signal: 'Strong',
          affected_persona: '',
          target_product: '',
          verbatim_quotes: [''],
          suggested_solution_wedge: '',
          source_urls: [''],
        },
      ],
      competitor_matrix:
        mode === 'compare'
          ? [
              {
                competitor: '',
                top_complaints: [''],
                switching_triggers: [''],
                wedge_opportunity: '',
                source_urls: [''],
              },
            ]
          : [],
    };

    const data = await this.request<{
      result?: {
        json_content?: string;
        sources?: string[];
      };
      credits_consumed?: number;
    }>('/answers', {
      body: {
        task,
        json_format: jsonFormat,
      },
      apiKey,
    });

    const rawJson = data.result?.json_content ?? '{}';
    const parsed = this.safeParseAnswersJson(rawJson);
    const fallbackSources = data.result?.sources ?? threads.map((t) => t.url);

    const problems: ProblemWorthSolving[] = (parsed.problems ?? []).map((p, idx) => ({
      id: p.id || `prob-${idx + 1}`,
      title: p.title || 'Untitled Pain Point',
      problem_summary: p.problem_summary || '',
      severity_score: Math.min(10, Math.max(1, Number(p.severity_score) || 7)),
      frequency_signal: this.normalizeFrequency(p.frequency_signal),
      willingness_to_pay_signal: this.normalizeWtp(p.willingness_to_pay_signal),
      affected_persona: p.affected_persona || 'Product & Engineering Teams',
      target_product: p.target_product || targets[0],
      verbatim_quotes: Array.isArray(p.verbatim_quotes) ? p.verbatim_quotes.filter(Boolean) : [],
      suggested_solution_wedge: p.suggested_solution_wedge || '',
      source_urls:
        Array.isArray(p.source_urls) && p.source_urls.length > 0
          ? p.source_urls.filter((u) => typeof u === 'string' && u.startsWith('http'))
          : fallbackSources.slice(0, 2),
    }));

    return {
      executive_summary:
        parsed.executive_summary ||
        `Synthesized ${problems.length} validated pain points for ${targetLabel}.`,
      problems: problems.sort((a, b) => b.severity_score - a.severity_score),
      competitor_matrix:
        mode === 'compare' && Array.isArray(parsed.competitor_matrix)
          ? parsed.competitor_matrix
          : undefined,
      sources: fallbackSources,
      credits_consumed: data.credits_consumed ?? 1,
    };
  }

  safeParseAnswersJson(raw: string): {
    executive_summary?: string;
    problems?: Partial<ProblemWorthSolving>[];
    competitor_matrix?: CompetitorPainRow[];
  } {
    try {
      return JSON.parse(raw);
    } catch {
      const match = raw.match(/\{[\s\S]*\}/);
      if (match) {
        try {
          return JSON.parse(match[0]);
        } catch {
          return {};
        }
      }
      return {};
    }
  }

  private normalizeFrequency(val?: string): 'High' | 'Medium' | 'Low' {
    const v = (val || '').toLowerCase();
    if (v.includes('high')) return 'High';
    if (v.includes('low')) return 'Low';
    return 'Medium';
  }

  private normalizeWtp(val?: string): 'Strong' | 'Moderate' | 'Weak' {
    const v = (val || '').toLowerCase();
    if (v.includes('strong') || v.includes('high')) return 'Strong';
    if (v.includes('weak') || v.includes('low')) return 'Weak';
    return 'Moderate';
  }
}
