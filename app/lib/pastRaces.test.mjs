import test from 'node:test'
import assert from 'node:assert/strict'
import {
  normalizeSlug, resolveSlugAlias, pastKind, keepRetiredEvents, todayISO, SITE_LAUNCH_ISO,
} from './pastRaces.js'

test('normalizeSlug drops case, accents and separators', () => {
  assert.equal(normalizeSlug('Moon_Trail Llavaneres'), 'moontrailllavaneres')
  assert.equal(normalizeSlug('cursa-de-l-alba'), 'cursadelalba')
  assert.equal(normalizeSlug('Marató del Montseny'), 'maratodelmontseny')
  assert.equal(normalizeSlug(''), '')
  assert.equal(normalizeSlug(null), '')
})

test('resolveSlugAlias: the guessed slug ChatGPT used in September resolves', () => {
  const ids = ['moon-trail-llavaneres', 'burriac-atac', 'cursa-de-l-alba']
  assert.equal(resolveSlugAlias('moontrail-llavaneres', ids), 'moon-trail-llavaneres')
  assert.equal(resolveSlugAlias('Cursa-De-L-Alba', ids), 'cursa-de-l-alba')
})

test('resolveSlugAlias never guesses: exact ids, no match, or two matches give null', () => {
  const ids = ['moon-trail-llavaneres', 'moontrail-llavaneres', 'burriac-atac']
  assert.equal(resolveSlugAlias('moon-trail-llavaneres', ids), null) // exact id is not an alias
  assert.equal(resolveSlugAlias('moontrail_llavaneres', ids), null) // ambiguous: two ids share the key
  assert.equal(resolveSlugAlias('pedraforca-xtrail', ids), null)
  assert.equal(resolveSlugAlias('', ids), null)
  assert.equal(resolveSlugAlias('---', ids), null)
})

test('pastKind: dated past, multi-day end, removed-but-ahead, suspended, live', () => {
  const today = '2026-11-02'
  assert.equal(pastKind({ date: '2026-10-25' }, today), 'past')
  assert.equal(pastKind({ date: '2026-11-01', status: 'REMOVED', lastSeen: '2026-09-28T05:00:00Z' }, today), 'past') // Tap Trail: listed for a date now behind us
  assert.equal(pastKind({ date: null, status: 'SUSPESA' }, today), 'suspended') // Fem Sui 2026
  assert.equal(pastKind({ date: '2026-10-18', status: 'SUSPESA' }, today), 'suspended') // suspended beats past
  assert.equal(pastKind({ date: '2026-11-01', dateEnd: '2026-11-03' }, today), null) // still running
  assert.equal(pastKind({ date: '2026-10-30', dateEnd: '2026-11-01' }, today), 'past')
  assert.equal(pastKind({ date: '2026-12-12', status: 'REMOVED' }, today), 'unlisted')
  assert.equal(pastKind({ date: null, status: 'REMOVED' }, today), 'unlisted')
  assert.equal(pastKind({ date: '2026-12-12', status: 'ACTIVA' }, today), null)
  assert.equal(pastKind({ date: null, status: 'ACTIVA' }, today), null)
  assert.equal(pastKind({ date: '2026-11-02' }, today), null) // race day itself is not past
})

test('keepRetiredEvents: only URLs that were ever public, never a live key or id', () => {
  const live = [{ id: 'cursa-del-bolet', url: 'https://x/bolet-2027', town: 'Olot' }]
  const removed = [
    { id: 'burriac-atac', url: 'https://x/burriac', town: 'Cabrera', lastSeen: '2026-10-05T05:00:00Z' }, // keep
    { id: 'old-never-public', url: 'https://x/old', town: 'Vic', lastSeen: '2026-06-01T05:00:00Z' },      // pre-launch
    { id: 'cursa-del-bolet-olot', url: 'https://x/bolet-2027', town: 'Olot', lastSeen: '2026-10-05T05:00:00Z' }, // live key
    { id: 'cursa-del-bolet', url: 'https://x/bolet-2026', town: 'Olot', lastSeen: '2026-10-05T05:00:00Z' },      // live id
    { id: 'no-last-seen', url: 'https://x/n', town: 'Reus' },                                                     // unknown → drop
    { id: 'launch-day', url: 'https://x/l', town: 'Reus', lastSeen: `${SITE_LAUNCH_ISO}T05:00:00Z` },            // keep (boundary)
  ]
  assert.deepEqual(keepRetiredEvents(removed, live).map(e => e.id), ['burriac-atac', 'launch-day'])
})

test('todayISO formats local date as YYYY-MM-DD', () => {
  assert.equal(todayISO(new Date(2026, 0, 5)), '2026-01-05')
  assert.equal(todayISO(new Date(2026, 10, 2)), '2026-11-02')
})
