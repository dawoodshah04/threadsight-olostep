/**
 * How each selectable source is searched.
 *
 * Plain domain sources are searched together in one Olostep search.
 * Scoped sources (GitHub Issues, GitHub Discussions) share a domain with
 * other content, so each gets its own search with a tailored query and a
 * URL filter that keeps only the matching page type.
 */
export interface SourceProfile {
  id: string;
  domain: string;
  /** Builds a source-specific query. Omit to use the shared complaint query. */
  query?: (target: string) => string;
  /** Keep only result URLs that match. */
  urlPattern?: RegExp;
}

export const SOURCE_PROFILES: SourceProfile[] = [
  { id: 'reddit.com', domain: 'reddit.com' },
  { id: 'news.ycombinator.com', domain: 'news.ycombinator.com' },
  { id: 'x.com', domain: 'x.com' },
  { id: 'stackoverflow.com', domain: 'stackoverflow.com' },
  {
    id: 'quora.com',
    domain: 'quora.com',
    query: (t) => `${t} problems OR "why is" OR "frustrating" OR "alternative to" OR "worth it"`,
  },
  {
    id: 'github.com/issues',
    domain: 'github.com',
    query: (t) => `${t} github issues "feature request" OR bug OR "not working" OR "please add" OR regression`,
    urlPattern: /github\.com\/[^/]+\/[^/]+\/issues\/\d+/i,
  },
  {
    id: 'github.com/discussions',
    domain: 'github.com',
    query: (t) => `${t} github discussions "feature request" OR "how do I" OR "is there a way" OR limitation`,
    urlPattern: /github\.com\/(orgs\/[^/]+\/discussions|[^/]+\/[^/]+\/discussions)\/\d+/i,
  },
  { id: 'indiehackers.com', domain: 'indiehackers.com' },
  { id: 'g2.com', domain: 'g2.com' },
];

export const DEFAULT_SOURCE_IDS = [
  'reddit.com',
  'news.ycombinator.com',
  'stackoverflow.com',
  'github.com/issues',
  'github.com/discussions',
  'quora.com',
];

/** Resolves requested ids (including the legacy bare "github.com") to profiles. */
export function resolveProfiles(ids: string[] | undefined): SourceProfile[] {
  const wanted = ids && ids.length > 0 ? ids : DEFAULT_SOURCE_IDS;
  const expanded = wanted.flatMap((id) =>
    id === 'github.com' ? ['github.com/issues', 'github.com/discussions'] : [id],
  );
  const known = SOURCE_PROFILES.filter((p) => expanded.includes(p.id));
  const unknown = expanded
    .filter((id) => !SOURCE_PROFILES.some((p) => p.id === id))
    .map((id) => ({ id, domain: id }));
  return [...known, ...unknown];
}
