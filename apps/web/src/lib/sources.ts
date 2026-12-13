export interface SourceDef {
  /** Id sent to the API. Scoped sources use domain/path, e.g. github.com/issues. */
  id: string;
  /** Domain used to load the site's icon. */
  domain: string;
  label: string;
  /** What this source is good at, in plain words. */
  strength: string;
  /** Brand color for the fallback monogram. */
  color: string;
  monogram: string;
  /** Small marker drawn on the icon to tell scoped sources apart. */
  marker?: { color: string; label: string };
  /** Evidence from this source points at an unresolved product or feature gap. */
  signalsGap?: boolean;
  /** Matches a post URL to this source. */
  match?: RegExp;
}

export const SOURCE_CATALOG: SourceDef[] = [
  {
    id: 'reddit.com',
    domain: 'reddit.com',
    label: 'Reddit',
    strength: 'Long, candid threads from everyday users and niche communities.',
    color: '#FF4500',
    monogram: 'r',
  },
  {
    id: 'news.ycombinator.com',
    domain: 'news.ycombinator.com',
    label: 'Hacker News',
    strength: 'Technical founders and engineers debating tools in depth.',
    color: '#FF6600',
    monogram: 'Y',
  },
  {
    id: 'stackoverflow.com',
    domain: 'stackoverflow.com',
    label: 'Stack Overflow',
    strength: 'Concrete bugs and workarounds developers keep running into.',
    color: '#F48024',
    monogram: 'S',
  },
  {
    id: 'github.com/issues',
    domain: 'github.com',
    label: 'GitHub Issues',
    strength: 'Bugs and feature requests users filed and are still waiting on. Strong sign of a product gap.',
    color: '#1F883D',
    monogram: 'GI',
    marker: { color: '#1F883D', label: 'Issue' },
    signalsGap: true,
    match: /github\.com\/[^/]+\/[^/]+\/issues\//i,
  },
  {
    id: 'github.com/discussions',
    domain: 'github.com',
    label: 'GitHub Discussions',
    strength: 'Questions and ideas from a product’s own community, including limits people work around.',
    color: '#8250DF',
    monogram: 'GD',
    marker: { color: '#8250DF', label: 'Discussion' },
    signalsGap: true,
    match: /github\.com\/.*\/discussions\//i,
  },
  {
    id: 'quora.com',
    domain: 'quora.com',
    label: 'Quora',
    strength: 'Plain-language questions from non-technical buyers comparing options.',
    color: '#B92B27',
    monogram: 'Q',
  },
  {
    id: 'x.com',
    domain: 'x.com',
    label: 'X',
    strength: 'Fast, public frustration right after something breaks.',
    color: '#000000',
    monogram: 'X',
  },
  {
    id: 'indiehackers.com',
    domain: 'indiehackers.com',
    label: 'Indie Hackers',
    strength: 'Bootstrapped founders sharing what they pay for and why.',
    color: '#0E2439',
    monogram: 'IH',
  },
  {
    id: 'g2.com',
    domain: 'g2.com',
    label: 'G2',
    strength: 'Structured software reviews from paying business customers.',
    color: '#FF492C',
    monogram: 'G2',
  },
];

/** Generic GitHub, for links that are neither issues nor discussions. */
const GITHUB_GENERIC: SourceDef = {
  id: 'github.com',
  domain: 'github.com',
  label: 'GitHub',
  strength: '',
  color: '#181717',
  monogram: 'G',
};

export const DEFAULT_SOURCES = [
  'reddit.com',
  'news.ycombinator.com',
  'stackoverflow.com',
  'github.com/issues',
  'github.com/discussions',
  'quora.com',
];

/** Cleans a saved selection: drops unknown ids and upgrades the old bare github.com. */
export function normalizeSelection(ids: string[]): string[] {
  const expanded = ids.flatMap((id) =>
    id === 'github.com' ? ['github.com/issues', 'github.com/discussions'] : [id],
  );
  return Array.from(new Set(expanded)).filter((id) => SOURCE_CATALOG.some((s) => s.id === id));
}

export function hostnameOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
}

/** Maps a post URL, a source id or a hostname to a catalog entry, if any. */
export function findSource(urlOrId: string): SourceDef | undefined {
  const byId = SOURCE_CATALOG.find((s) => s.id === urlOrId);
  if (byId) return byId;
  if (urlOrId === 'github.com') return GITHUB_GENERIC;

  const isUrl = /^https?:\/\//i.test(urlOrId);
  const host = isUrl ? hostnameOf(urlOrId) : urlOrId.replace(/^www\./, '');
  if (host === 'twitter.com') return SOURCE_CATALOG.find((s) => s.id === 'x.com');

  const sameHost = SOURCE_CATALOG.filter((s) => host === s.domain || host.endsWith(`.${s.domain}`));
  if (sameHost.length === 0) return undefined;
  const scoped = sameHost.find((s) => s.match?.test(urlOrId));
  if (scoped) return scoped;
  const plain = sameHost.find((s) => !s.match);
  return plain ?? (host === 'github.com' ? GITHUB_GENERIC : undefined);
}

export function isGapEvidence(url: string): boolean {
  return Boolean(findSource(url)?.signalsGap);
}

/** A short, readable path for a post link: "/r/SaaS/comments/…" */
export function shortPath(url: string): string {
  try {
    const u = new URL(url);
    const path = u.pathname.replace(/\/$/, '');
    if (!path || path === '/') return u.search ? u.search.slice(0, 32) : '';
    return path.length > 42 ? `${path.slice(0, 40)}…` : path;
  } catch {
    return '';
  }
}
