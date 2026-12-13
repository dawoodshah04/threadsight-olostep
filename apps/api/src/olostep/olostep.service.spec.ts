import { OlostepService } from './olostep.service';

describe('OlostepService', () => {
  let service: OlostepService;

  beforeEach(() => {
    service = new OlostepService();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('parses valid JSON and fenced JSON from Answers responses', () => {
    const raw =
      'Here is the output:\n```json\n{"executive_summary":"Summary","problems":[{"title":"Slow UI","severity_score":9}]}\n```';
    const parsed = service.safeParseAnswersJson(raw);
    expect(parsed.executive_summary).toBe('Summary');
    expect(parsed.problems).toHaveLength(1);
    expect(parsed.problems?.[0].title).toBe('Slow UI');
  });

  it('deduplicates search links from Olostep /v1/searches', async () => {
    process.env.OLOSTEP_API_KEY = 'test-key';
    jest.spyOn(global, 'fetch').mockResolvedValue({
      ok: true,
      json: async () => ({
        links: [
          { title: 'Post 1', url: 'https://reddit.com/r/saas/1', description: 'Slow' },
          { title: 'Post 1 dup', url: 'https://reddit.com/r/saas/1', description: 'Slow' },
          { title: 'Post 2', url: 'https://news.ycombinator.com/item?id=2', description: 'Bug' },
        ],
        credits_consumed: 1,
      }),
    } as Response);

    const res = await service.searchComplaints('Notion', ['reddit.com'], 10);
    expect(res.links).toHaveLength(2);
    expect(res.credits).toBe(1);
  });

  it('uses an explicit apiKey override instead of process.env.OLOSTEP_API_KEY', async () => {
    process.env.OLOSTEP_API_KEY = 'env-key';
    const fetchSpy = jest.spyOn(global, 'fetch').mockResolvedValue({
      ok: true,
      json: async () => ({ links: [], credits_consumed: 1 }),
    } as Response);

    await service.searchComplaints('Linear', ['github.com', 'stackoverflow.com'], 10, 'user-custom-key');
    expect(fetchSpy).toHaveBeenCalledWith(
      expect.stringContaining('/searches'),
      expect.objectContaining({
        headers: expect.objectContaining({
          Authorization: 'Bearer user-custom-key',
        }),
      }),
    );
  });
});
