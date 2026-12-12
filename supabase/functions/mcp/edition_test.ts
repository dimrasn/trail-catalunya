import { assertEquals } from 'jsr:@std/assert@1'
import { batchAppliesTo, eventYear } from './edition.ts'

Deno.test('2026-batch data applies to 2026 editions only (mirror: app/lib/edition.test.mjs)', () => {
  assertEquals(batchAppliesTo({ date: '2026-11-15' }), true)
  assertEquals(batchAppliesTo({ date: '2027-04-11' }), false) // 2027 edition must not inherit 2026 routes
  assertEquals(batchAppliesTo({ date: null, expectedYear: 2027 }), false)
  assertEquals(batchAppliesTo({ date: null, expectedYear: 2026 }), true)
  assertEquals(batchAppliesTo({ date: null }), true) // unknown year: unchanged behaviour
  assertEquals(eventYear({ date: '2027-01-02' }), 2027)
})
