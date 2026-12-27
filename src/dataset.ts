/**
 * The dataset layer: one normalised page shape that both sources map onto —
 *   1. the Crawl Cove desktop app's Reports JSON export (crawlcove-export-spec), and
 *   2. crawlcove-cli's JSON result (also what crawl_site produces live) —
 * plus the pure queries the MCP tools expose. No MCP types in here, so it is
 * unit-testable and reusable from plain scripts.
 */

export interface Page {
  url: string
  finalUrl: string | null
  statusCode: number | null
  title: string | null
  titleLength: number | null
  metaDescription: string | null
  metaLength: number | null
  h1Count: number | null
  canonical: string | null
  robotsMeta: string | null
  /** The googlebot meta tag. null when the source does not record it. */
  googlebotMeta: string | null
  /** The X-Robots-Tag response header. null when absent, or when the source does not record it. */
  xRobotsTag: string | null
  indexable: boolean
  redirectHops: number
  fetchError: string | null
  /** Same-origin links from this page to pages that are broken. null when the source has no link graph (desktop export). */
  brokenInternalLinks: string[] | null
  depth: number | null
  wordCount: number | null
  contentType: string | null
}

export type DatasetSource = 'desktop-export' | 'cli-result' | 'live-crawl'

export interface Dataset {
  source: DatasetSource
  /** Where it came from: a file path, or the seed URL for a live crawl. */
  origin: string
  loadedAt: string
  pages: Page[]
  /** Only for live crawls / CLI results: URLs robots.txt kept the crawler out of. */
  robotsBlocked: string[]
  /** Only for live crawls / CLI results: true when the page cap stopped the crawl early. */
  truncated: boolean
}

export const ISSUE_TYPES = [
  'broken-page',
  'missing-title',
  'long-title',
  'duplicate-title',
  'missing-meta-description',
  'long-meta-description',
  'missing-h1',
  'multiple-h1',
  'noindex',
  'redirect-chain',
  'missing-canonical'
] as const
export type IssueType = (typeof ISSUE_TYPES)[number]

export const ISSUE_DESCRIPTIONS: Record<IssueType, string> = {
  'broken-page': 'The page returned a 4xx/5xx status or could not be fetched',
  'missing-title': 'No <title>',
  'long-title': '<title> longer than 60 characters (may be truncated in search results)',
  'duplicate-title': 'The same <title> is used on more than one page',
  'missing-meta-description': 'No <meta name="description">',
  'long-meta-description': 'Meta description longer than 160 characters',
  'missing-h1': 'No <h1> on a 200 HTML page',
  'multiple-h1': 'More than one <h1>',
  noindex: 'A robots or googlebot meta tag, or the X-Robots-Tag header, says noindex',
  'redirect-chain': 'The URL went through 2 or more redirects',
  'missing-canonical': 'No <link rel="canonical"> on an indexable page'
}

export interface Issue {
  type: IssueType
  url: string
  detail: string
}

const TITLE_MAX = 60
const META_MAX = 160

/* ---------- loading ---------- */

interface DesktopExportPage {
  url: string
  finalUrl: string | null
  statusCode: number | null
  contentType: string | null
  depth: number | null
  indexable: boolean
  title: string | null
  titleLength: number | null
  metaDescription: string | null
  metaLength: number | null
  canonical: string | null
  robotsMeta: string | null
  googlebotMeta?: string | null
  xRobotsTag?: string | null
  h1Count: number | null
  wordCount: number | null
  redirectHops: number
  fetchError: string | null
}

interface CliPage {
  url: string
  finalUrl: string
  statusCode: number | null
  redirectHops: number
  fetchError: string | null
  title: string | null
  titleLength: number | null
  metaDescription: string | null
  metaLength: number | null
  h1Count: number | null
  canonical: string | null
  robotsMeta: string | null
  googlebotMeta?: string | null
  xRobotsTag?: string | null
  indexable: boolean
  brokenInternalLinks: string[]
}

export interface CliResultLike {
  seedUrl: string
  pages: CliPage[]
  robotsBlocked?: string[]
  truncated?: boolean
}

/** Identify which of the two supported JSON shapes `data` is, or null if neither. */
export function detectShape(data: unknown): 'desktop-export' | 'cli-result' | null {
  if (typeof data !== 'object' || data === null) return null
  const d = data as Record<string, unknown>
  if (!Array.isArray(d.pages)) return null
  if (typeof d.schemaVersion === 'string' && typeof d.auditRunId === 'number') return 'desktop-export'
  if (typeof d.seedUrl === 'string') return 'cli-result'
  return null
}

export function fromDesktopExport(data: { pages: DesktopExportPage[] }, origin: string, now = new Date()): Dataset {
  return {
    source: 'desktop-export',
    origin,
    loadedAt: now.toISOString(),
    truncated: false,
    robotsBlocked: [],
    pages: data.pages.map((p) => ({
      url: p.url,
      finalUrl: p.finalUrl,
      statusCode: p.statusCode,
      title: p.title,
      titleLength: p.titleLength,
      metaDescription: p.metaDescription,
      metaLength: p.metaLength,
      h1Count: p.h1Count,
      canonical: p.canonical,
      robotsMeta: p.robotsMeta,
      googlebotMeta: p.googlebotMeta ?? null,
      xRobotsTag: p.xRobotsTag ?? null,
      indexable: p.indexable,
      redirectHops: p.redirectHops,
      fetchError: p.fetchError,
      brokenInternalLinks: null,
      depth: p.depth,
      wordCount: p.wordCount,
      contentType: p.contentType
    }))
  }
}

export function fromCliResult(
  data: CliResultLike,
  origin: string,
  source: 'cli-result' | 'live-crawl' = 'cli-result',
  now = new Date()
): Dataset {
  return {
    source,
    origin,
    loadedAt: now.toISOString(),
    truncated: data.truncated ?? false,
    robotsBlocked: data.robotsBlocked ?? [],
    pages: data.pages.map((p) => ({
      url: p.url,
      finalUrl: p.finalUrl,
      statusCode: p.statusCode,
      title: p.title,
      titleLength: p.titleLength,
      metaDescription: p.metaDescription,
      metaLength: p.metaLength,
      h1Count: p.h1Count,
      canonical: p.canonical,
      robotsMeta: p.robotsMeta,
      googlebotMeta: p.googlebotMeta ?? null,
      xRobotsTag: p.xRobotsTag ?? null,
      indexable: p.indexable,
      redirectHops: p.redirectHops,
      fetchError: p.fetchError,
      brokenInternalLinks: p.brokenInternalLinks,
      depth: null,
      wordCount: null,
      contentType: null
    }))
  }
}

/** Parse already-read JSON text into a Dataset, whichever supported shape it is. Throws with a clear message otherwise. */
export function fromJsonText(text: string, origin: string): Dataset {
  let data: unknown
  try {
    data = JSON.parse(text)
  } catch (err) {
    throw new Error(`${origin} is not valid JSON: ${(err as Error).message}`)
  }
  const shape = detectShape(data)
  if (shape === 'desktop-export') return fromDesktopExport(data as { pages: DesktopExportPage[] }, origin)
  if (shape === 'cli-result') return fromCliResult(data as CliResultLike, origin)
  throw new Error(
    `${origin} is neither a Crawl Cove desktop export (schemaVersion + pages) nor a crawlcove-cli result (seedUrl + pages).`
  )
}

/* ---------- queries ---------- */

export function isBrokenPage(p: Page): boolean {
  return p.fetchError !== null || (p.statusCode !== null && p.statusCode >= 400)
}

/** Why the page did not load. A 401, 403, 418 or 429 is an answer to the crawler, not about the page: say so, or "HTTP 403" reads as a dead page. */
function failureOf(p: Page): string {
  if (p.fetchError !== null) return p.fetchError
  return [401, 403, 418, 429].includes(p.statusCode ?? 0)
    ? `HTTP ${p.statusCode}: the site refused the crawler, so this page was not checked. It may work in a browser`
    : `HTTP ${p.statusCode}`
}

/** `none` is Google's short form of `noindex, nofollow`; "max-image-preview: none" is about pictures. */
function saysNoindex(directives: string | null): boolean {
  return /(^|[\s,])(noindex|none)(?=[\s,]|$)/i.test((directives ?? '').replace(/max-[a-z-]+\s*:\s*[^\s,]+/gi, ''))
}

/** The header's noindex, for Google or for everyone: a rule for another crawler ("otherbot: noindex, nofollow") holds until the next name. */
function headerSaysNoindex(header: string | null): boolean {
  let forGoogle = true
  for (const part of (header ?? '').split(',')) {
    const named = /^\s*(?!max-|unavailable_after)([\w-]+)\s*:\s*(.*)$/is.exec(part)
    if (named) forGoogle = /^googlebot$/i.test(named[1]!)
    if (forGoogle && saysNoindex(named ? named[2]! : part)) return true
  }
  return false
}

/** Where the page says noindex, in words, or null when it does not. */
export function noindexSource(p: Page): string | null {
  if (saysNoindex(p.robotsMeta)) return `robots meta: ${p.robotsMeta}`
  if (saysNoindex(p.googlebotMeta)) return `googlebot meta: ${p.googlebotMeta}`
  if (headerSaysNoindex(p.xRobotsTag)) return `X-Robots-Tag header: ${p.xRobotsTag}`
  return null
}

export function isNoindex(p: Page): boolean {
  return noindexSource(p) !== null
}

/**
 * True when the page's rel=canonical names a different URL. Such a page declares
 * itself a copy (a `?sort=` variant of a category, a print view), so sharing its
 * title with the canonical page is expected, not a duplicate-title problem.
 */
export function canonicalizesElsewhere(p: Page): boolean {
  if (!p.canonical) return false
  const norm = (u: string, base?: string): string => {
    try {
      const x = new URL(u, base)
      x.hash = ''
      return x.href
    } catch {
      return u
    }
  }
  const target = norm(p.canonical, p.finalUrl ?? p.url)
  return target !== norm(p.url) && target !== norm(p.finalUrl ?? p.url)
}

/** True for a URL that answered but is not an HTML page: the crawler parsed nothing out of it. */
function isFile(p: Page): boolean {
  return p.h1Count === null && !p.title && !p.metaDescription
}

/** Every issue on every page, in ISSUE_TYPES order then page order. */
export function findIssues(dataset: Dataset, only?: IssueType): Issue[] {
  const issues: Issue[] = []
  const want = (t: IssueType) => only === undefined || only === t
  const pages = dataset.pages
  const okHtml = (p: Page) => p.statusCode === 200 && p.fetchError === null

  // Only pages that compete in search share a title in a way that matters: a noindex
  // page, one whose canonical names another URL, or a URL that redirected (the same
  // page as its destination, e.g. /blog -> /blog/) is not a duplicate of anything.
  const competes = (p: Page) => okHtml(p) && p.redirectHops === 0 && !isNoindex(p) && !canonicalizesElsewhere(p)
  const titleCounts = new Map<string, number>()
  for (const p of pages) {
    if (competes(p) && p.title) titleCounts.set(p.title, (titleCounts.get(p.title) ?? 0) + 1)
  }

  const byType = Object.fromEntries(ISSUE_TYPES.map((t) => [t, [] as Issue[]])) as unknown as Record<IssueType, Issue[]>
  for (const p of pages) {
    if (isBrokenPage(p)) {
      byType['broken-page'].push({ type: 'broken-page', url: p.url, detail: failureOf(p) })
      continue // the remaining checks are meaningless on a page that did not load
    }
    if (!okHtml(p)) continue // redirects that were not followed, non-200s without a body
    if (isFile(p)) continue // a linked PDF, image or feed has no title or description to miss
    if (!p.title || p.title.trim() === '') byType['missing-title'].push({ type: 'missing-title', url: p.url, detail: 'no <title>' })
    else {
      if ((p.titleLength ?? p.title.length) > TITLE_MAX)
        byType['long-title'].push({ type: 'long-title', url: p.url, detail: `${p.titleLength ?? p.title.length} chars: "${p.title}"` })
      if (competes(p) && (titleCounts.get(p.title) ?? 0) > 1)
        byType['duplicate-title'].push({ type: 'duplicate-title', url: p.url, detail: `"${p.title}" is used on ${titleCounts.get(p.title)} pages` })
    }
    if (!p.metaDescription || p.metaDescription.trim() === '')
      byType['missing-meta-description'].push({ type: 'missing-meta-description', url: p.url, detail: 'no meta description' })
    else if ((p.metaLength ?? p.metaDescription.length) > META_MAX)
      byType['long-meta-description'].push({ type: 'long-meta-description', url: p.url, detail: `${p.metaLength ?? p.metaDescription.length} chars` })
    if (p.h1Count === 0) byType['missing-h1'].push({ type: 'missing-h1', url: p.url, detail: 'no <h1>' })
    else if (p.h1Count !== null && p.h1Count > 1) byType['multiple-h1'].push({ type: 'multiple-h1', url: p.url, detail: `${p.h1Count} <h1> elements` })
    const hidden = noindexSource(p)
    if (hidden !== null) byType.noindex.push({ type: 'noindex', url: p.url, detail: hidden })
    if (p.redirectHops >= 2) byType['redirect-chain'].push({ type: 'redirect-chain', url: p.url, detail: `${p.redirectHops} hops → ${p.finalUrl}` })
    if (p.indexable && (p.canonical === null || p.canonical === ''))
      byType['missing-canonical'].push({ type: 'missing-canonical', url: p.url, detail: 'indexable page without a canonical' })
  }
  // redirect chains are recorded on the requested URL even when the final page broke — add them for broken pages too
  for (const p of pages) {
    if (isBrokenPage(p) && p.redirectHops >= 2)
      byType['redirect-chain'].push({ type: 'redirect-chain', url: p.url, detail: `${p.redirectHops} hops → ${p.finalUrl}` })
  }

  for (const t of ISSUE_TYPES) if (want(t)) issues.push(...byType[t])
  return issues
}

export function countIssues(dataset: Dataset): Record<IssueType, number> {
  const counts = Object.fromEntries(ISSUE_TYPES.map((t) => [t, 0])) as Record<IssueType, number>
  for (const i of findIssues(dataset)) counts[i.type] += 1
  return counts
}

/** Find a page by URL, tolerating a missing/extra trailing slash and scheme-less input. */
export function findPage(dataset: Dataset, url: string): Page | undefined {
  const norm = (u: string) => u.replace(/^https?:\/\//, '').replace(/\/+$/, '').toLowerCase()
  const target = norm(url)
  return dataset.pages.find((p) => p.url === url) ?? dataset.pages.find((p) => norm(p.url) === target || (p.finalUrl !== null && norm(p.finalUrl) === target))
}

export interface BrokenLink {
  source: string
  target: string
  detail: string
}

/** Source → target pairs for broken internal links (CLI/live datasets), or null when the dataset has no link graph. */
export function listBrokenLinks(dataset: Dataset): BrokenLink[] | null {
  if (dataset.pages.some((p) => p.brokenInternalLinks === null)) return null
  const detailOf = new Map(dataset.pages.map((p) => [p.url, p.fetchError ?? (p.statusCode !== null ? `HTTP ${p.statusCode}` : 'unknown')]))
  const out: BrokenLink[] = []
  for (const p of dataset.pages) {
    for (const target of p.brokenInternalLinks ?? []) out.push({ source: p.url, target, detail: detailOf.get(target) ?? 'not crawled' })
  }
  return out
}

export interface PageFilter {
  status?: number
  indexable?: boolean
  urlContains?: string
}

export function listPages(dataset: Dataset, filter: PageFilter = {}): Page[] {
  return dataset.pages.filter(
    (p) =>
      (filter.status === undefined || p.statusCode === filter.status) &&
      (filter.indexable === undefined || p.indexable === filter.indexable) &&
      (filter.urlContains === undefined || p.url.includes(filter.urlContains))
  )
}

/** One-paragraph description of a dataset, used by every tool's text output. */
export function describe(dataset: Dataset): string {
  const counts = countIssues(dataset)
  const total = Object.values(counts).reduce((a, b) => a + b, 0)
  const where =
    dataset.source === 'desktop-export'
      ? `Crawl Cove desktop export ${dataset.origin}`
      : dataset.source === 'cli-result'
        ? `crawlcove-cli result ${dataset.origin}`
        : `live crawl of ${dataset.origin}`
  return (
    `${where}: ${dataset.pages.length} pages, ${total} issues` +
    (dataset.truncated ? ' (crawl stopped at the page cap; the desktop app has no cap)' : '') +
    (dataset.robotsBlocked.length > 0 ? `, ${dataset.robotsBlocked.length} URLs skipped per robots.txt` : '') +
    '.'
  )
}
