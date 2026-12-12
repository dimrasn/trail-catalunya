// 2027 calendar support (2026-12-12). No network: pages are inline HTML.
import { assert, assertEquals, assertRejects } from 'jsr:@std/assert@1'
import { calendarUrls, parseCalendar } from './parser.ts'
import { fetchAllCalendars, HttpError } from './sources.ts'

const page = (month: string, header: string[], rows: string[][]) => `<html><body>
  <h3>${month}</h3>
  <table><tr>${header.map((h) => `<th>${h}</th>`).join('')}</tr>
  ${rows.map((r) => `<tr>${r.map((c, i) => `<td>${i === 1 ? `<a href="https://x.cat/${c.replace(/\W/g, '')}">${c}</a>` : c}</td>`).join('')}</tr>`).join('')}
  </table></body></html>`

// The real 2027 layout: no PREU column.
const P2027 = page('Gener 2027', ['DATA', 'CURSA', 'DISTANCIA-DESNIVELL', 'POBLACIÓ', 'PROVINCIA'], [
  ['02/01/2027', 'Cursa La Torronada', '5km D+63m', 'Calldetenes', 'BARCELONA'],
  ['03/01/2027', 'La Crematorrons', '5,8km D+290m', 'Castellar del Vallès', 'BARCELONA'],
])
const P2026 = page('Desembre 2026', ['DATA', 'CURSA', 'DISTANCIA-DESNIVELL', 'PREU', 'POBLACIÓ', 'PROVINCIA'], [
  ['13/12/2026', 'Cursa Entre Cabanes', '20km D+200m', '18€', 'Preixana', 'LLEIDA'],
])

Deno.test('2027 table without a PREU column: town is NOT read into price', async () => {
  const rows = await parseCalendar(P2027)
  assertEquals(rows.length, 2)
  assertEquals(rows[0].town, 'Calldetenes')
  assertEquals(rows[0].price, '') // absent, not the town (the bug: price === 'Calldetenes')
  assertEquals(rows[0].province, 'BARCELONA')
  assertEquals(rows[0].date, '2027-01-02')
  assertEquals(rows[0].year, 2027)
  assertEquals(rows[1].distance_km, 5.8)
})

Deno.test('2026 table with PREU still parses price and town', async () => {
  const [r] = await parseCalendar(P2026)
  assertEquals([r.price, r.town, r.province], ['18€', 'Preixana', 'LLEIDA'])
})

Deno.test('calendarUrls: current year required, next year optional', () => {
  assertEquals(calendarUrls(new Date(Date.UTC(2026, 11, 12))), [
    { year: 2026, url: 'https://ultrescatalunya.com/calendari-trail-catalunya-2026', optional: false },
    { year: 2027, url: 'https://ultrescatalunya.com/calendari-trail-catalunya-2027', optional: true },
  ])
  assertEquals(calendarUrls(new Date(Date.UTC(2027, 0, 4)))[0].year, 2027) // January rolls over
})

const now = new Date(Date.UTC(2026, 11, 12))

Deno.test('both pages are scraped and combined', async () => {
  const { races, pages } = await fetchAllCalendars((u) => Promise.resolve(u.endsWith('2026') ? P2026 : P2027), now)
  assertEquals(races.length, 3)
  assertEquals(pages.map((p) => [p.year, p.rows]), [[2026, 1], [2027, 2]])
})

Deno.test('next year not published yet (404): skipped and recorded, current year still published', async () => {
  const { races, pages } = await fetchAllCalendars((u) =>
    u.endsWith('2026') ? Promise.resolve(P2026) : Promise.reject(new HttpError(404, u)), now)
  assertEquals(races.length, 1)
  assertEquals(pages[1].skipped, 'not published yet (404)')
})

Deno.test('next year failing any other way (5xx, timeout) fails the run — no half calendar', async () => {
  await assertRejects(() => fetchAllCalendars((u) =>
    u.endsWith('2026') ? Promise.resolve(P2026) : Promise.reject(new HttpError(503, u)), now), Error, 'HTTP 503')
  await assertRejects(() => fetchAllCalendars((u) =>
    u.endsWith('2026') ? Promise.resolve(P2026) : Promise.reject(new Error('timeout')), now), Error, 'timeout')
})

Deno.test('current year 404 or an empty page fails the run', async () => {
  await assertRejects(() => fetchAllCalendars((u) => Promise.reject(new HttpError(404, u)), now), Error, 'HTTP 404')
  await assertRejects(() => fetchAllCalendars((u) =>
    Promise.resolve(u.endsWith('2026') ? P2026 : '<html><body></body></html>'), now), Error, '0 rows')
})

Deno.test('the two years never collide on race_hash (month carries the year)', async () => {
  const a = await parseCalendar(P2026)
  const b = await parseCalendar(page('Desembre 2027', ['DATA', 'CURSA', 'DISTANCIA-DESNIVELL', 'POBLACIÓ', 'PROVINCIA'],
    [['12/12/2027', 'Cursa Entre Cabanes', '20km D+200m', 'Preixana', 'LLEIDA']]))
  assert(a[0].race_hash !== b[0].race_hash)
})
