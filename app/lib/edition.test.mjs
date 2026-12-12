import { test } from 'node:test'
import assert from 'node:assert/strict'
import { batchAppliesTo, eventYear } from './edition.js'

test('2026-batch data applies to 2026 editions only (mirror: mcp/edition_test.ts)', () => {
  assert.equal(batchAppliesTo({ date: '2026-11-15' }), true)
  assert.equal(batchAppliesTo({ date: '2027-04-11' }), false)
  assert.equal(batchAppliesTo({ date: null, expectedYear: 2027 }), false)
  assert.equal(batchAppliesTo({ date: null, expectedYear: 2026 }), true)
  assert.equal(batchAppliesTo({ date: null }), true)
  assert.equal(eventYear({ date: '2027-01-02' }), 2027)
})
