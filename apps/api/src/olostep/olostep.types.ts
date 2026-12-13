export type MineMode = 'single' | 'compare';

export interface SearchLink {
  title: string;
  url: string;
  description?: string;
}

export interface ScrapedThread {
  url: string;
  title?: string;
  markdown: string;
}

export interface ProblemWorthSolving {
  id: string;
  title: string;
  problem_summary: string;
  severity_score: number;
  frequency_signal: 'High' | 'Medium' | 'Low';
  willingness_to_pay_signal: 'Strong' | 'Moderate' | 'Weak';
  affected_persona: string;
  target_product?: string;
  verbatim_quotes: string[];
  suggested_solution_wedge: string;
  source_urls: string[];
}

export interface CompetitorPainRow {
  competitor: string;
  top_complaints: string[];
  switching_triggers: string[];
  wedge_opportunity: string;
  source_urls: string[];
}

export interface OlostepTelemetry {
  endpoints_used: string[];
  searches_run: number;
  urls_discovered: number;
  threads_scraped: number;
  answers_calls: number;
  credits_consumed: number;
  duration_ms: number;
}

export interface PainPointReport {
  id: string;
  created_at: string;
  mode: MineMode;
  targets: string[];
  sources: string[];
  executive_summary: string;
  problems: ProblemWorthSolving[];
  competitor_matrix?: CompetitorPainRow[];
  discovered_links: SearchLink[];
  telemetry: OlostepTelemetry;
}

export interface MineProgressEvent {
  jobId: string;
  stage: 'queued' | 'searching' | 'scraping' | 'synthesizing' | 'completed' | 'error';
  message: string;
  progress: number;
  telemetry?: Partial<OlostepTelemetry>;
  reportId?: string;
  /** Full report, sent with the completed event so clients need no second request. */
  report?: PainPointReport;
  error?: string;
}
