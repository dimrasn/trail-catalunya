// Edition gate for the enrichment batch (taste profiles + reviewed route maps).
// Pure; mirrored in app/lib/edition.js (site) and supabase/functions/mcp/edition.ts
// (MCP) — keep the two identical, both are tested.
//
// The batch in docs/enrichment/2026-batch/ was crawled and reviewed from the
// 2026 editions' pages. It is joined to events by (race_url, town), which does
// not change between editions — so without this gate a 2027 edition silently
// inherits 2026 route maps and taste notes. The route review explicitly withheld
// prior-edition routes (2025 Colldejou), so prior-edition data shown on a newer
// edition is the same defect. An event whose year is known and differs from the
// batch's edition gets no batch data until a new batch is crawled and reviewed.
// An event with no known year keeps the old behaviour.

export const ENRICHMENT_BATCH_YEAR = 2026

export function eventYear(ev: { date?: string | null; expectedYear?: number | null } | null | undefined): number | null {
  if (typeof ev?.date === 'string' && ev.date.length >= 4) return Number(ev.date.slice(0, 4))
  if (ev?.expectedYear != null) return Number(ev.expectedYear)
  return null
}

export function batchAppliesTo(
  ev: { date?: string | null; expectedYear?: number | null } | null | undefined,
  batchYear: number = ENRICHMENT_BATCH_YEAR,
): boolean {
  const y = eventYear(ev)
  return y == null || y === batchYear
}
