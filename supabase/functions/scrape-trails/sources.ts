// Fetch + parse every calendar page we scrape (current year + next year).
// Pure orchestration over an injected page fetcher, so it is unit-tested
// without the network (sources_test.ts).
//
// Failure rules — never publish a partial calendar silently:
//   • the current year's page must load and parse to ≥ 1 row, else throw;
//   • next year's page may not exist yet: HTTP 404 → skipped (recorded);
//   • any OTHER failure on next year's page (timeout, 5xx, 0 rows from a page
//     that exists) → throw. Publishing only one year would mark every row of
//     the other year REMOVED.

import { calendarUrls, parseCalendar, type Race } from './parser.ts'

export class HttpError extends Error {
  constructor(public status: number, url: string) {
    super(`HTTP ${status} from ${url}`)
  }
}

export interface PageReport {
  year: number
  url: string
  rows: number
  skipped?: string
}

export async function fetchAllCalendars(
  fetchPage: (url: string) => Promise<string>,
  now: Date,
): Promise<{ races: Race[]; pages: PageReport[] }> {
  const races: Race[] = []
  const pages: PageReport[] = []
  for (const src of calendarUrls(now)) {
    let html: string
    try {
      html = await fetchPage(src.url)
    } catch (e) {
      if (src.optional && e instanceof HttpError && e.status === 404) {
        pages.push({ year: src.year, url: src.url, rows: 0, skipped: 'not published yet (404)' })
        continue
      }
      throw e
    }
    const rows = await parseCalendar(html)
    if (rows.length === 0) {
      throw new Error(`Parser returned 0 rows for ${src.url} — possible HTML structure change`)
    }
    races.push(...rows)
    pages.push({ year: src.year, url: src.url, rows: rows.length })
  }
  return { races, pages }
}
