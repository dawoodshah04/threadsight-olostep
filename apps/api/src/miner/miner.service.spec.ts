import { OlostepService } from '../olostep/olostep.service';
import { PainPointReport } from '../olostep/olostep.types';
import { MinerService } from './miner.service';

describe('MinerService', () => {
  it('formats a PainPointReport into clean Markdown with real source links', () => {
    const mockOlostep = {} as OlostepService;
    const service = new MinerService(mockOlostep);

    const report: PainPointReport = {
      id: 'rep_test',
      created_at: '2026-12-13T00:00:00.000Z',
      mode: 'single',
      targets: ['AI coding assistants'],
      sources: ['reddit.com', 'news.ycombinator.com'],
      executive_summary: 'Users struggle with context loss on large repos.',
      problems: [
        {
          id: 'prob-1',
          title: 'Context window drops across multi-file refactors',
          problem_summary: 'Developers report agents forgetting types across files.',
          severity_score: 9,
          frequency_signal: 'High',
          willingness_to_pay_signal: 'Strong',
          affected_persona: 'Senior Engineers',
          verbatim_quotes: ['It broke 4 files because it forgot the interface.'],
          suggested_solution_wedge: 'AST-indexed repo graph memory.',
          source_urls: ['https://news.ycombinator.com/item?id=12345'],
        },
      ],
      discovered_links: [],
      telemetry: {
        endpoints_used: ['/v1/searches', '/v1/scrapes', '/v1/answers'],
        searches_run: 1,
        urls_discovered: 10,
        threads_scraped: 4,
        answers_calls: 1,
        credits_consumed: 6,
        duration_ms: 4200,
      },
    };

    const md = service.toMarkdown(report);
    expect(md).toContain('# Threadsight Report: AI coding assistants');
    expect(md).toContain('Context window drops across multi-file refactors (Severity: 9/10)');
    expect(md).toContain('https://news.ycombinator.com/item?id=12345');
  });
});
