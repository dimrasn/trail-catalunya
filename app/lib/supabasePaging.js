// Read every row of a Supabase (PostgREST) query, not just the first page.
//
// Why this exists (2026-12-25): the API returns at most 1,000 rows per request
// and says nothing when it cuts a result short. A read that silently stops at
// 1,000 looks healthy and drops whatever came after — for retired race pages
// that means URLs going 404 with no error anywhere.
//
// `fetchPage(from, to)` runs the query for the inclusive row range and resolves
// to `{ data, error }` — the shape supabase-js returns for `.range(from, to)`.
// The query MUST carry a stable `.order(...)` on a unique column, or pages can
// overlap or skip rows. Pages are read until one comes back short; any error
// throws, so a partial read never passes as a complete one.
export async function fetchAllRows(fetchPage, pageSize = 1000) {
  const rows = []
  for (let from = 0; ; from += pageSize) {
    const { data, error } = await fetchPage(from, from + pageSize - 1)
    if (error) throw new Error(`Supabase paged read failed at row ${from}: ${error.message || error}`)
    const page = data || []
    rows.push(...page)
    if (page.length < pageSize) return rows
  }
}
