import { test } from 'node:test'
import assert from 'node:assert/strict'
import { fetchAllRows } from './supabasePaging.js'

// A fake PostgREST table of `total` rows: fetchPage(from, to) returns the
// inclusive slice, like supabase-js `.range(from, to)`.
function fakeTable(total, { failOnCall = null } = {}) {
  const rows = Array.from({ length: total }, (_, i) => ({ race_hash: `h${String(i).padStart(5, '0')}` }))
  const calls = []
  const fetchPage = async (from, to) => {
    calls.push([from, to])
    if (failOnCall === calls.length) return { data: null, error: { message: 'boom' } }
    return { data: rows.slice(from, to + 1), error: null }
  }
  return { rows, calls, fetchPage }
}

test('0 rows → [] after one call', async () => {
  const t = fakeTable(0)
  assert.deepEqual(await fetchAllRows(t.fetchPage), [])
  assert.deepEqual(t.calls, [[0, 999]])
})

test('999 rows → 999 after one call (a short page ends the read)', async () => {
  const t = fakeTable(999)
  const out = await fetchAllRows(t.fetchPage)
  assert.equal(out.length, 999)
  assert.equal(t.calls.length, 1)
})

test('exactly 1,000 rows → 1,000 after two calls (a full page cannot prove the end)', async () => {
  const t = fakeTable(1000)
  const out = await fetchAllRows(t.fetchPage)
  assert.equal(out.length, 1000)
  assert.deepEqual(t.calls, [[0, 999], [1000, 1999]])
})

test('1,000 then 512 → 1,512 rows, in order, none repeated', async () => {
  const t = fakeTable(1512)
  const out = await fetchAllRows(t.fetchPage)
  assert.equal(out.length, 1512)
  assert.deepEqual(out, t.rows)
  assert.equal(new Set(out.map(r => r.race_hash)).size, 1512)
  assert.equal(t.calls.length, 2)
})

test('an error on the second page throws — a partial read never passes as complete', async () => {
  const t = fakeTable(1512, { failOnCall: 2 })
  await assert.rejects(() => fetchAllRows(t.fetchPage), /boom/)
})

test('a null data page with no error is read as empty, not a crash', async () => {
  const out = await fetchAllRows(async () => ({ data: null, error: null }))
  assert.deepEqual(out, [])
})

test('pageSize is honoured', async () => {
  const t = fakeTable(5)
  const out = await fetchAllRows(t.fetchPage, 2)
  assert.equal(out.length, 5)
  assert.deepEqual(t.calls, [[0, 1], [2, 3], [4, 5]])
})
