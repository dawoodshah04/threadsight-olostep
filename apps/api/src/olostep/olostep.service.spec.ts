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
        result: {
          links: [
            { title: 'Post 1', url: 'https://reddit.com/r/saas/1', description: 'Slow' },
            { title: 'Post 1 dup', url: 'https://reddit.com/r/saas/1', description: 'Slow' },
            { title: 'Post 2', url: 'https://news.ycombinator.com/item?id=2', description: 'Bug' },
          ],
        },
        credits_consumed: 1,
      }),
    } as Response);

    const res = await service.searchComplaints('Notion', ['reddit.com'], 10);
    expect(res.links).toHaveLength(2);
    expect(res.credits).toBe(1);
  });

  it('keeps only URLs matching a source filter, e.g. GitHub issue pages', async () => {
    process.env.OLOSTEP_API_KEY = 'test-key';
    jest.spyOn(global, 'fetch').mockResolvedValue({
      ok: true,
      json: async () => ({
        result: {
          links: [
            { url: 'https://github.com/supabase/supabase/issues/49838' },
            { url: 'https://github.com/supabase/supabase/issues?q=label%3Abug' },
            { url: 'https://github.com/orgs/supabase/discussions/53201' },
          ],
        },
        credits_consumed: 15,
      }),
    } as Response);

    const res = await service.searchComplaints('Supabase', ['github.com'], 10, undefined, {
      urlPattern: /github\.com\/[^/]+\/[^/]+\/issues\/\d+/i,
    });
    expect(res.links.map((l) => l.url)).toEqual(['https://github.com/supabase/supabase/issues/49838']);
  });

  it('always authenticates with process.env.OLOSTEP_API_KEY, ignoring client-supplied keys', async () => {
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
          Authorization: 'Bearer env-key',
        }),
      }),
    );
  });
});
