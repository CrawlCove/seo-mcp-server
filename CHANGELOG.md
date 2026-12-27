# Changelog

## Unreleased

- A page that answered 401, 403, 418 or 429 is still listed under `broken-page`, but the detail says the
  site refused the crawler and the page may be fine. It used to say only "HTTP 403".

## 1.1.5, 2026-12-26

- A page kept out of search by the `X-Robots-Tag` header or a `googlebot` meta tag
  is listed as noindex, with the place it was found. A desktop app export holds the
  header, and `get_issues` did not read it.

## 1.1.4, 2026-12-25

- `load_export` reads UTF-16 files, which `crawlcove … > crawl.json` writes in
  Windows PowerShell, and files with a byte-order mark. Both were "not valid JSON".

## 1.1.3, 2026-12-25

- `crawl_site` reads `example.com` and `localhost:3000` without a scheme.
- With crawlcove 1.2.6, a site that cannot be reached is reported as that, with
  the reason. It used to be reported as "robots.txt disallows".

## 1.1.2, 2026-12-24

- Linked PDFs, images and feeds are no longer reported as `missing-title` and
  `missing-meta-description`. Only HTML pages are.

## 1.1.1, 2026-11-29

- Published to npm as `crawlcove-mcp`, so clients start it with `npx -y crawlcove-mcp`.
- The crawler now comes from the `crawlcove` 1.2.1 package on npm instead of a GitHub tag.

## 1.1.0, 2026-11-20

- `duplicate-title` only compares pages that compete in search: a noindex page,
  a page whose canonical names another URL (a `?sort=` variant of a category)
  or a URL that redirected (`/blog` to `/blog/`) no longer counts. On
  [seo-test-site](https://github.com/CrawlCove/seo-test-site) the count goes
  from 31 to the 2 pages that really share a title.
- Plain punctuation in two tool messages.

## 1.0.0 — 2026-09-29

Initial release. Stdio MCP server with six tools:

- `crawl_site` — live crawl (same-origin, robots.txt respected, capped at 200
  pages) via [crawlcove-cli](https://github.com/CrawlCove/seo-crawler-cli)'s
  crawler; becomes the active dataset.
- `load_export` — load a Crawl Cove desktop JSON export
  ([crawlcove-export-spec](https://github.com/CrawlCove/seo-crawl-export-spec))
  or a crawlcove-cli JSON result from disk.
- `get_issues` — 11 issue types (broken pages, missing/long/duplicate titles,
  missing/long meta descriptions, missing/multiple H1, noindex, redirect
  chains, missing canonical), filterable by type.
- `get_page` — everything recorded about one URL, tolerant of a missing
  scheme or trailing slash.
- `list_broken_links` — source → target pairs (live/CLI datasets) or the
  broken pages (desktop export, which carries no link graph).
- `list_pages` — filter by status, indexability, URL substring.

Every tool returns readable text plus `structuredContent`.
