import { test } from 'node:test'
import assert from 'node:assert/strict'
import { evaluateFreshness, expectedRunSince } from './scrapeFreshnessCheck.js'

const at = (iso) => Date.parse(iso)

test('expectedRunSince: before Monday 06:00 UTC still points at the previous Monday', () => {
  assert.equal(new Date(expectedRunSince(at('2026-11-09T05:30:00Z'))).toISOString(), '2026-11-02T05:00:00.000Z')
  assert.equal(new Date(expectedRunSince(at('2026-11-09T06:00:00Z'))).toISOString(), '2026-11-09T05:00:00.000Z')
  assert.equal(new Date(expectedRunSince(at('2026-11-12T10:00:00Z'))).toISOString(), '2026-11-09T05:00:00.000Z') // Thursday
  assert.equal(new Date(expectedRunSince(at('2026-11-15T23:59:00Z'))).toISOString(), '2026-11-09T05:00:00.000Z') // Sunday
})

test('the incident: on Mon 5 Oct 06:05 with the last success on 28 Sep, the check FAILS', () => {
  const r = evaluateFreshness({
    nowMs: at('2026-10-05T06:05:00Z'),
    latestSuccessAt: '2026-09-28T05:00:04.120Z',
    latestLastSeenAt: '2026-09-28T05:00:04.120Z',
  })
  assert.equal(r.ok, false)
  assert.equal(r.expectedSince, '2026-10-05T05:00:00.000Z')
  assert.equal(r.failures.length, 2)
})

test('and it keeps failing every following day until a scrape succeeds', () => {
  for (const d of ['2026-10-06', '2026-10-09', '2026-10-12', '2026-11-01']) {
    const r = evaluateFreshness({ nowMs: at(`${d}T06:05:00Z`), latestSuccessAt: '2026-09-28T05:00:04Z', latestLastSeenAt: '2026-09-28T05:00:04Z' })
    assert.equal(r.ok, false, d)
  }
})

test('a healthy Monday run passes', () => {
  const r = evaluateFreshness({ nowMs: at('2026-11-09T06:05:00Z'), latestSuccessAt: '2026-11-09T05:00:03Z', latestLastSeenAt: '2026-11-09T05:00:03Z' })
  assert.deepEqual(r, { ok: true, failures: [], expectedSince: '2026-11-09T05:00:00.000Z' })
})

test('a success marker without published rows behind it fails (forged or half-written)', () => {
  const r = evaluateFreshness({ nowMs: at('2026-11-09T06:05:00Z'), latestSuccessAt: '2026-11-09T05:00:03Z', latestLastSeenAt: '2026-11-02T14:15:00Z' })
  assert.equal(r.ok, false)
  assert.match(r.failures[0], /last_seen/)
})

test('missing or garbage timestamps fail — absence is never success', () => {
  for (const v of [null, undefined, '', 'not-a-date', 42]) {
    const r = evaluateFreshness({ nowMs: at('2026-11-09T06:05:00Z'), latestSuccessAt: v, latestLastSeenAt: v })
    assert.equal(r.ok, false, String(v))
    assert.equal(r.failures.length, 2)
  }
})

// ---- Sunday never satisfies Monday (Codex review 2026-12-13) ----
test('a Sunday manual scrape does not satisfy Monday: the 06:05 Monday check fails', () => {
  const r = evaluateFreshness({ nowMs: at('2026-12-21T06:05:00Z'), latestSuccessAt: '2026-12-20T18:00:00Z', latestLastSeenAt: '2026-12-20T18:00:00Z' })
  assert.equal(r.ok, false)
  assert.equal(r.expectedSince, '2026-12-21T05:00:00.000Z')
})

test('a run that started before 04:55 Monday does not count either', () => {
  const r = evaluateFreshness({ nowMs: at('2026-12-21T06:05:00Z'), latestSuccessAt: '2026-12-21T04:50:00Z', latestLastSeenAt: '2026-12-21T04:50:00Z' })
  assert.equal(r.ok, false)
})

// ---- site delivery: judged against the last DATA-CHANGING run ----
import { evaluateSiteDelivery, parseFooterDate, isDataChangingRun, evaluateMonitorRan, targetMonitorMonday } from './scrapeFreshnessCheck.js'

test('parseFooterDate reads the live footer markup, including React comment separators', () => {
  assert.equal(parseFooterDate('Last updated <!-- -->12 December 2026<!-- --> · <a'), '2026-12-12')
  assert.equal(parseFooterDate('Last updated 7 June 2027'), '2027-06-07')
  assert.equal(parseFooterDate('Last updated unknown'), null)
  assert.equal(parseFooterDate(''), null)
})

test('isDataChangingRun: added/changed/removed > 0', () => {
  assert.equal(isDataChangingRun({ added: 0, changed: 0, removed: 0 }), false)
  assert.equal(isDataChangingRun({ added: 0, changed: 4, removed: 0 }), true)
  assert.equal(isDataChangingRun(null), false)
})

test('delivery: data changed Monday 05:00, footer still last week at 08:20 → fails', () => {
  const r = evaluateSiteDelivery({ nowMs: at('2026-12-21T08:20:00Z'), latestChangingSuccessAt: '2026-12-21T05:00:03Z', footerDate: '2026-12-14' })
  assert.equal(r.ok, false)
})

test('delivery: inside the 2h rebuild grace it is not judged yet', () => {
  const r = evaluateSiteDelivery({ nowMs: at('2026-12-21T06:05:00Z'), latestChangingSuccessAt: '2026-12-21T05:00:03Z', footerDate: '2026-12-14' })
  assert.equal(r.ok, true)
})

test('delivery: an UNCHANGED Monday scrape does not demand a rebuild (judged against last week\'s change)', () => {
  // Latest success is today but changed nothing; the last data-changing run was 14 Dec; footer 14 Dec.
  const r = evaluateSiteDelivery({ nowMs: at('2026-12-21T08:20:00Z'), latestChangingSuccessAt: '2026-12-14T05:00:03Z', footerDate: '2026-12-14' })
  assert.equal(r.ok, true)
})

test('delivery: footer delivered, or unreadable', () => {
  assert.equal(evaluateSiteDelivery({ nowMs: at('2026-12-21T08:20:00Z'), latestChangingSuccessAt: '2026-12-21T05:00:03Z', footerDate: '2026-12-21' }).ok, true)
  assert.equal(evaluateSiteDelivery({ nowMs: at('2026-12-21T08:20:00Z'), latestChangingSuccessAt: '2026-12-21T05:00:03Z', footerDate: null }).ok, false)
})

// ---- did GitHub start Monday's scheduled monitor? ----
const sched = (createdAt, conclusion = 'success', status = 'completed', event = 'schedule') => ({ createdAt, conclusion, status, event, url: 'https://github.com/x/runs/1' })

test('target Monday: before 08:00 UTC Monday the watcher still looks at last Monday', () => {
  assert.equal(new Date(targetMonitorMonday(at('2026-12-21T07:59:00Z'))).toISOString().slice(0, 10), '2026-12-14')
  assert.equal(new Date(targetMonitorMonday(at('2026-12-21T08:30:00Z'))).toISOString().slice(0, 10), '2026-12-21')
  assert.equal(new Date(targetMonitorMonday(at('2026-12-23T10:00:00Z'))).toISOString().slice(0, 10), '2026-12-21')
})

test('watcher: Monday scheduled run succeeded and workflow active → ok', () => {
  const r = evaluateMonitorRan({ nowMs: at('2026-12-21T08:30:00Z'), workflowState: 'active', runs: [sched('2026-12-21T06:19:00Z'), sched('2026-12-20T06:07:00Z')] })
  assert.equal(r.ok, true, r.failures.join('; '))
  assert.equal(r.monday, '2026-12-21')
})

test('watcher: only Sunday\'s run exists (even a late one that slipped past midnight Sunday) → FAILS', () => {
  for (const sunday of ['2026-12-20T06:07:00Z', '2026-12-20T23:50:00Z']) {
    const r = evaluateMonitorRan({ nowMs: at('2026-12-21T08:30:00Z'), workflowState: 'active', runs: [sched(sunday)] })
    assert.equal(r.ok, false, sunday)
    assert.match(r.failures[0], /did not start/)
  }
})

test('watcher: a MANUAL run on Monday does not count as the scheduled one', () => {
  const r = evaluateMonitorRan({ nowMs: at('2026-12-21T08:30:00Z'), workflowState: 'active', runs: [sched('2026-12-21T06:30:00Z', 'success', 'completed', 'workflow_dispatch')] })
  assert.equal(r.ok, false)
})

test('watcher: a run created after 12:00 UTC Monday is outside the window', () => {
  const r = evaluateMonitorRan({ nowMs: at('2026-12-21T13:00:00Z'), workflowState: 'active', runs: [sched('2026-12-21T12:30:00Z')] })
  assert.equal(r.ok, false)
})

test('watcher: Monday run failed, or still running, or the workflow got disabled', () => {
  const now = at('2026-12-21T08:30:00Z')
  assert.match(evaluateMonitorRan({ nowMs: now, workflowState: 'active', runs: [sched('2026-12-21T06:10:00Z', 'failure')] }).failures[0], /FAILED/)
  assert.match(evaluateMonitorRan({ nowMs: now, workflowState: 'active', runs: [sched('2026-12-21T06:10:00Z', null, 'in_progress')] }).failures[0], /still/)
  const d = evaluateMonitorRan({ nowMs: now, workflowState: 'disabled_inactivity', runs: [sched('2026-12-21T06:10:00Z')] })
  assert.equal(d.ok, false)
  assert.match(d.failures[0], /disabled_inactivity/)
})

test('watcher: garbage input fails closed', () => {
  assert.equal(evaluateMonitorRan({ nowMs: at('2026-12-21T08:30:00Z'), workflowState: undefined, runs: undefined }).ok, false)
})

import { evaluateGoldenRefresh } from './scrapeFreshnessCheck.js'
test('upkeep: golden refresh fails from 14 days ahead, passes before, ignores runs without the field', () => {
  assert.equal(evaluateGoldenRefresh({ nowMs: at('2027-06-01T08:00:00Z'), refreshBy: '2027-06-19' }).ok, true)
  assert.equal(evaluateGoldenRefresh({ nowMs: at('2027-06-05T08:00:00Z'), refreshBy: '2027-06-19' }).ok, false)
  assert.equal(evaluateGoldenRefresh({ nowMs: at('2027-07-01T08:00:00Z'), refreshBy: '2027-06-19' }).ok, false)
  assert.equal(evaluateGoldenRefresh({ nowMs: at('2027-06-05T08:00:00Z'), refreshBy: null }).ok, true)
})
