import { Injectable, Logger, MessageEvent, NotFoundException } from '@nestjs/common';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { Observable, ReplaySubject } from 'rxjs';
import { OlostepService } from '../olostep/olostep.service';
import {
  MineProgressEvent,
  OlostepTelemetry,
  PainPointReport,
  SearchLink,
} from '../olostep/olostep.types';
import { MineRequestDto } from './dto/mine-request.dto';
import { resolveProfiles, SourceProfile } from './source-profiles';


@Injectable()
export class MinerService {
  private readonly logger = new Logger(MinerService.name);
  private readonly jobs = new Map<string, ReplaySubject<MineProgressEvent>>();
  /** Reports from this process, so they stay available even if the disk is read-only. */
  private readonly reportCache = new Map<string, PainPointReport>();
  /** Bundled sample reports (read-only on serverless hosts). */
  private readonly bundledDir = fs.existsSync(path.resolve(process.cwd(), 'data/reports'))
    ? path.resolve(process.cwd(), 'data/reports')
    : path.resolve(process.cwd(), '../../data/reports');
  /** Where new reports are written: the bundled dir if writable, else the temp dir. */
  private readonly writeDir: string;

  constructor(private readonly olostep: OlostepService) {
    this.writeDir = this.pickWritableDir();
  }

  private pickWritableDir(): string {
    const candidates = [this.bundledDir, path.join(os.tmpdir(), 'threadsight-reports')];
    for (const dir of candidates) {
      try {
        fs.mkdirSync(dir, { recursive: true });
        fs.accessSync(dir, fs.constants.W_OK);
        return dir;
      } catch {
        this.logger.warn(`Reports directory ${dir} is not writable, trying the next option`);
      }
    }
    return candidates[candidates.length - 1];
  }

  private reportDirs(): string[] {
    return Array.from(new Set([this.bundledDir, this.writeDir]));
  }

  private saveReport(report: PainPointReport): void {
    this.reportCache.set(report.id, report);
    try {
      fs.mkdirSync(this.writeDir, { recursive: true });
      fs.writeFileSync(
        path.join(this.writeDir, `${report.id}.json`),
        JSON.stringify(report, null, 2),
        'utf-8',
      );
    } catch (err) {
      // Not fatal: the report is still served from memory.
      this.logger.warn(`Could not save report ${report.id} to disk: ${String(err)}`);
    }
  }

  startMining(dto: MineRequestDto): { jobId: string } {
    const jobId = `job_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const subject = new ReplaySubject<MineProgressEvent>(20);
    this.jobs.set(jobId, subject);

    this.emit(subject, {
      jobId,
      stage: 'queued',
      message: 'Initialized Threadsight analysis...',
      progress: 5,
    });

    void this.runPipeline(jobId, dto, subject);
    return { jobId };
  }

  streamJob(jobId: string): Observable<MessageEvent> {
    const subject = this.jobs.get(jobId);
    if (!subject) {
      throw new NotFoundException(`Job ${jobId} not found`);
    }
    return new Observable<MessageEvent>((subscriber) => {
      const sub = subject.subscribe({
        next: (event) => subscriber.next({ data: event } as MessageEvent),
        error: (err) => subscriber.error(err),
        complete: () => subscriber.complete(),
      });
      return () => sub.unsubscribe();
    });
  }

  listReports(): PainPointReport[] {
    const byId = new Map<string, PainPointReport>();
    for (const dir of this.reportDirs()) {
      if (!fs.existsSync(dir)) continue;
      for (const file of fs.readdirSync(dir).filter((f) => f.endsWith('.json'))) {
        try {
          const report = JSON.parse(fs.readFileSync(path.join(dir, file), 'utf-8')) as PainPointReport;
          byId.set(report.id, report);
        } catch (err) {
          this.logger.warn(`Skipping unreadable report ${file}: ${String(err)}`);
        }
      }
    }
    for (const [id, report] of this.reportCache) byId.set(id, report);

    return Array.from(byId.values()).sort(
      (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
    );
  }

  getReport(id: string): PainPointReport {
    const safeId = id.replace(/[^a-zA-Z0-9_-]/g, '');
    const cached = this.reportCache.get(safeId);
    if (cached) return cached;
    for (const dir of this.reportDirs()) {
      const filePath = path.join(dir, `${safeId}.json`);
      if (fs.existsSync(filePath)) {
        return JSON.parse(fs.readFileSync(filePath, 'utf-8')) as PainPointReport;
      }
    }
    throw new NotFoundException(`Report ${id} not found`);
  }

  toMarkdown(report: PainPointReport): string {
    const lines: string[] = [
      `# Threadsight Report: ${report.targets.join(' vs ')}`,
      ``,
      `- **Mode:** ${report.mode === 'compare' ? 'Competitor Comparison' : 'Single-Target Discovery'}`,
      `- **Sources:** ${report.sources.join(', ')}`,
      `- **Generated:** ${report.created_at}`,
      `- **Olostep Endpoints Used:** ${report.telemetry.endpoints_used.join(', ')}`,
      `- **Threads Discovered / Scraped:** ${report.telemetry.urls_discovered} / ${report.telemetry.threads_scraped}`,
      ``,
      `## Executive Summary`,
      report.executive_summary,
      ``,
      `## Problems Worth Solving`,
      ``,
    ];

    for (const [index, problem] of report.problems.entries()) {
      lines.push(
        `### ${index + 1}. ${problem.title} (Severity: ${problem.severity_score}/10)`,
        `- **Frequency:** ${problem.frequency_signal} | **Willingness to Pay:** ${problem.willingness_to_pay_signal}`,
        `- **Affected Persona:** ${problem.affected_persona}`,
        ``,
        problem.problem_summary,
        ``,
        `**Suggested Solution Wedge:** ${problem.suggested_solution_wedge}`,
        ``,
      );
      if (problem.verbatim_quotes.length > 0) {
        lines.push(`**Evidence Quotes:**`);
        for (const q of problem.verbatim_quotes) {
          lines.push(`> "${q}"`);
        }
        lines.push('');
      }
      if (problem.source_urls.length > 0) {
        lines.push(`**Real Post Links:**`);
        for (const url of problem.source_urls) {
          lines.push(`- ${url}`);
        }
        lines.push('');
      }
    }

    if (report.competitor_matrix && report.competitor_matrix.length > 0) {
      lines.push(`## Competitor Pain Matrix`, '');
      for (const row of report.competitor_matrix) {
        lines.push(
          `### ${row.competitor}`,
          `- **Top Complaints:** ${row.top_complaints.join('; ')}`,
          `- **Switching Triggers:** ${row.switching_triggers.join('; ')}`,
          `- **Wedge Opportunity:** ${row.wedge_opportunity}`,
          `- **Sources:** ${row.source_urls.join(', ')}`,
          '',
        );
      }
    }

    return lines.join('\n');
  }

  private async runPipeline(
    jobId: string,
    dto: MineRequestDto,
    subject: ReplaySubject<MineProgressEvent>,
  ): Promise<void> {
    const startedAt = Date.now();
    const targets = dto.targets.map((t) => t.trim()).filter(Boolean);
    const profiles = resolveProfiles(dto.sources);
    const domains = profiles.map((p) => p.id);
    // Plain domains share one search; scoped sources (e.g. GitHub Issues) get their own.
    const shared = profiles.filter((p) => !p.query && !p.urlPattern);
    const scoped = profiles.filter((p) => p.query || p.urlPattern);
    const searchPlans: Array<{ domains: string[]; profile?: SourceProfile }> = [
      ...(shared.length > 0 ? [{ domains: Array.from(new Set(shared.map((p) => p.domain))) }] : []),
      ...scoped.map((p) => ({ domains: [p.domain], profile: p })),
    ];
    const limit = dto.limit ?? 10;

    let credits = 0;
    const endpointsUsed = new Set<string>(['/v1/searches']);

    try {
      // Stage 1: Olostep Search
      this.emit(subject, {
        jobId,
        stage: 'searching',
        message: `Searching ${domains.join(', ')} via Olostep Search API for "${targets.join(' vs ')}"...`,
        progress: 20,
      });

      const allLinks: SearchLink[] = [];
      const seenUrls = new Set<string>();
      let searchesRun = 0;
      const buckets: SearchLink[][] = [];
      let failedSearches = 0;
      let lastSearchError: unknown;
      for (const target of targets) {
        const results = await Promise.all(
          searchPlans.map((plan) =>
            this.olostep
              .searchComplaints(target, plan.domains, plan.profile ? Math.ceil(limit / 2) + 2 : limit, undefined, {
                query: plan.profile?.query?.(target),
                urlPattern: plan.profile?.urlPattern,
              })
              .catch((err: unknown) => {
                failedSearches += 1;
                lastSearchError = err;
                this.logger.warn(`Search failed for ${plan.domains.join(',')}: ${String(err)}`);
                return { links: [] as SearchLink[], credits: 0 };
              }),
          ),
        );
        searchesRun += searchPlans.length;
        results.forEach((res, i) => {
          credits += res.credits;
          buckets[i] = [...(buckets[i] ?? []), ...res.links];
        });
      }
      // Interleave results across sources so the limited scrape budget covers
      // every selected source (e.g. GitHub Issues), not just the first search.
      const longest = Math.max(0, ...buckets.map((b) => b.length));
      for (let i = 0; i < longest; i++) {
        for (const bucket of buckets) {
          const link = bucket[i];
          if (link && !seenUrls.has(link.url)) {
            seenUrls.add(link.url);
            allLinks.push(link);
          }
        }
      }
      if (searchesRun > 0 && failedSearches === searchesRun) {
        throw lastSearchError instanceof Error ? lastSearchError : new Error('Every Olostep search failed');
      }

      // Stage 2: Olostep Scrape / Batch
      this.emit(subject, {
        jobId,
        stage: 'scraping',
        message: `Found ${allLinks.length} real threads. Extracting full discussions via Olostep...`,
        progress: 50,
        telemetry: {
          searches_run: searchesRun,
          urls_discovered: allLinks.length,
        },
      });

      const scrapeRes = await this.olostep.scrapeThreads(allLinks);
      credits += scrapeRes.credits;
      if (scrapeRes.endpointUsed !== 'none') {
        endpointsUsed.add(scrapeRes.endpointUsed);
      }

      // Stage 3: Olostep Answers Synthesis
      endpointsUsed.add('/v1/answers');
      this.emit(subject, {
        jobId,
        stage: 'synthesizing',
        message: `Scraped ${scrapeRes.threads.length} threads. Clustering complaints into Problems Worth Solving via Olostep Answers...`,
        progress: 80,
        telemetry: {
          threads_scraped: scrapeRes.threads.length,
        },
      });

      const synthesis = await this.olostep.synthesizeProblems(
        targets,
        scrapeRes.threads,
        dto.mode,
      );
      credits += synthesis.credits_consumed;

      const telemetry: OlostepTelemetry = {
        endpoints_used: Array.from(endpointsUsed),
        searches_run: searchesRun,
        urls_discovered: allLinks.length,
        threads_scraped: scrapeRes.threads.length,
        answers_calls: 1,
        credits_consumed: credits,
        duration_ms: Date.now() - startedAt,
      };

      const reportId = `rep_${Date.now()}`;
      const report: PainPointReport = {
        id: reportId,
        created_at: new Date().toISOString(),
        mode: dto.mode,
        targets,
        sources: domains,
        executive_summary: synthesis.executive_summary,
        problems: synthesis.problems,
        competitor_matrix: synthesis.competitor_matrix,
        discovered_links: allLinks.slice(0, 15),
        telemetry,
      };

      this.saveReport(report);

      this.emit(subject, {
        jobId,
        stage: 'completed',
        message: `Done! Identified ${report.problems.length} Problems Worth Solving.`,
        progress: 100,
        telemetry,
        reportId,
        report,
      });
      subject.complete();
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      this.logger.error(`Pipeline failed for ${jobId}: ${message}`);
      this.emit(subject, {
        jobId,
        stage: 'error',
        message,
        progress: 100,
        error: message,
      });
      subject.complete();
    }
  }

  private emit(subject: ReplaySubject<MineProgressEvent>, event: MineProgressEvent): void {
    subject.next(event);
  }
}
