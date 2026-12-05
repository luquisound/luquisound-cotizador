import assert from 'node:assert/strict'
import test from 'node:test'
import { agreedQuoteSnapshot } from '../cloudflare/quote-snapshot.ts'
import { createQuotation, createRow } from '../src/features/quotation/model.ts'
import type { BoardDetailResponse } from '../src/features/quotation-board/shared-board-types.ts'

function fixture() {
  return {
    entry: {
      id: '02cf9f96-7e34-45ed-8f1a-5c5f172def98', revision: 4,
      quotation: {
        ...createQuotation(), title: 'Vehículo de ejemplo', currency: 'USD', exchangeRate: '1.600',
        discount: { scope: 'total', percentage: '10' },
        rows: [{ ...createRow(), concept: 'Equipo', currency: 'USD', unitPrice: '2.000', priceState: 'priced' }],
        payments: { currency: 'USD', entries: [{ id: 'a', kind: 'deposit', date: '2026-01-01', currency: 'USD', amount: '1.000' }] },
      },
    },
  } as BoardDetailResponse
}
test('OT preserves the selected revision, native prices and frozen discount, excluding payments', () => {
  const input = fixture()
  const snapshot = agreedQuoteSnapshot(input)
  assert.equal(snapshot.revision, 4)
  assert.equal(snapshot.totalCents, 180_000)
  assert.equal(snapshot.rows[0]?.lineTotalCents, 200_000)
  assert.equal(snapshot.exchangeRate, '1.600')
  input.entry.quotation.rows[0]!.unitPrice = '3.000'
  assert.equal(snapshot.rows[0]?.unitPrice, '2.000')
  assert.equal(Object.hasOwn(snapshot, 'payments'), false)
})
test('OT rejects a quote with unpriced active rows', () => {
  const input = fixture()
  input.entry.quotation.rows.push({ ...createRow(), concept: 'Sin precio' })
  assert.throws(() => agreedQuoteSnapshot(input), /incomplete/)
})
