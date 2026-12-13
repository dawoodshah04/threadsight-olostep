import { Injectable, Logger, MessageEvent, NotFoundException } from '@nestjs/common';
import * as fs from 'fs';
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

const DEFAULT_DOMAINS = [
  'reddit.com',
  'news.ycombinator.com',
  'x.com',
  'indiehackers.com',
  'g2.com',
  'stackoverflow.com',
  'github.com',
];

@Injectable()
export class MinerService {
  private readonly logger = new Logger(MinerService.name);
  private readonly jobs = new Map<string, ReplaySubject<MineProgressEvent>>();
  private readonly reportsDir = fs.existsSync(path.resolve(process.cwd(), 'data/reports'))
    ? path.resolve(process.cwd(), 'data/reports')
    : path.resolve(process.cwd(), '../../data/reports');

  constructor(private readonly olostep: OlostepService) {
    fs.mkdirSync(this.reportsDir, { recursive: true });
  }

  startMining(dto: MineRequestDto): { jobId: string } {
    const jobId = `job_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const subject = new ReplaySubject<MineProgressEvent>(20);
    this.jobs.set(jobId, subject);

    this.emit(subject, {
      jobId,
      stage: 'queued',
      message: 'Initialized PainRadar analysis...',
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
    if (!fs.existsSync(this.reportsDir)) return [];
    const files = fs
      .readdirSync(this.reportsDir)
      .filter((f) => f.endsWith('.json'));

    const reports: PainPointReport[] = [];
    for (const file of files) {
      try {
        const raw = fs.readFileSync(path.join(this.reportsDir, file), 'utf-8');
        reports.push(JSON.parse(raw) as PainPointReport);
      } catch (err) {
        this.logger.warn(`Skipping unreadable report ${file}: ${String(err)}`);
      }
    }

    return reports.sort(
      (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
    );
  }

  getReport(id: string): PainPointReport {
    const safeId = id.replace(/[^a-zA-Z0-9_-]/g, '');
    const filePath = path.join(this.reportsDir, `${safeId}.json`);
    if (!fs.existsSync(filePath)) {
      throw new NotFoundException(`Report ${id} not found`);
    }
    return JSON.parse(fs.readFileSync(filePath, 'utf-8')) as PainPointReport;
  }

  toMarkdown(report: PainPointReport): string {
    const lines: string[] = [
      `# PainRadar Report: ${report.targets.join(' vs ')}`,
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
    const domains = dto.sources && dto.sources.length > 0 ? dto.sources : DEFAULT_DOMAINS;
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
      for (const target of targets) {
        const res = await this.olostep.searchComplaints(
          target,
          domains,
          limit,
          dto.apiKey,
        );
        credits += res.credits;
        for (const link of res.links) {
          if (!seenUrls.has(link.url)) {
            seenUrls.add(link.url);
            allLinks.push(link);
          }
        }
      }

      // Stage 2: Olostep Scrape / Batch
      this.emit(subject, {
        jobId,
        stage: 'scraping',
        message: `Found ${allLinks.length} real threads. Extracting full discussions via Olostep...`,
        progress: 50,
        telemetry: {
          searches_run: targets.length,
          urls_discovered: allLinks.length,
        },
      });

      const scrapeRes = await this.olostep.scrapeThreads(allLinks, dto.apiKey);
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
        dto.apiKey,
      );
      credits += synthesis.credits_consumed;

      const telemetry: OlostepTelemetry = {
        endpoints_used: Array.from(endpointsUsed),
        searches_run: targets.length,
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

      fs.writeFileSync(
        path.join(this.reportsDir, `${reportId}.json`),
        JSON.stringify(report, null, 2),
        'utf-8',
      );

      this.emit(subject, {
        jobId,
        stage: 'completed',
        message: `Done! Identified ${report.problems.length} Problems Worth Solving.`,
        progress: 100,
        telemetry,
        reportId,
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
