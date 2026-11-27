import assert from 'node:assert/strict'
import test from 'node:test'
import { calculateQuotation } from '../src/features/quotation/calculation.ts'
import { createQuotation, createRow, hasQuotationContent, type Quotation, type QuotationPaymentLedger } from '../src/features/quotation/model.ts'
import { presentQuotationPayments, readQuotationPayments } from '../src/features/quotation/payments.ts'
import { parseWorkspace, serializeWorkspace } from '../src/features/quotation/persistence.ts'
import { cloneBoardQuotation, quotationBaseline } from '../src/features/quotation-board/board-contract.ts'

const usdPayments = {
  currency: 'USD',
  entries: [
    { id: 'deposit-a', kind: 'deposit', date: '2026-01-10', currency: 'USD', amount: '1.000' },
    { id: 'partial-b', kind: 'partial', date: '2026-01-11', currency: 'ARS', amount: '300.000', exchangeRate: '1.500' },
  ],
} satisfies QuotationPaymentLedger

function quotation(): Quotation {
  return {
    ...createQuotation(), title: 'Synthetic quotation',
    rows: [{ ...createRow(), concept: 'Synthetic equipment', unitPrice: '2.000', currency: 'USD', priceState: 'priced' }],
    exchangeRate: '1.600', payments: structuredClone(usdPayments),
  }
}

test('multiple payments use their own rates and do not change the discounted quotation total', () => {
  const quote = quotation()
  quote.discount = { scope: 'total', percentage: '10' }
  const calculation = calculateQuotation(quote)
  assert.equal(calculation.totals.USD, 180_000)
  const summary = presentQuotationPayments(quote.payments!, calculation)
  assert.equal(summary.paid, 'usd 1.200,00')
  assert.equal(summary.balanceLabel, 'Saldo pendiente')
  assert.equal(summary.balanceAmount, 'usd 600,00')
  assert.equal(summary.details[0]!.label, 'Seña recibida · 10/01/2026')
  assert.match(summary.details[1]!.amount, /300\.000,00.*200,00.*1\.500/)
  const updated = calculateQuotation({ ...quote, exchangeRate: '2.000' })
  assert.deepEqual(presentQuotationPayments(quote.payments!, updated), summary)
  assert.deepEqual(quote.payments, usdPayments)
})

test('balance follows pending prices, unavailable totals, paid in full and credit', () => {
  const quote = quotation()
  const pending = { ...createRow(), concept: 'Synthetic pending' }
  const partial = calculateQuotation({ ...quote, rows: [...quote.rows, pending] })
  assert.equal(presentQuotationPayments(usdPayments, partial).balanceLabel, 'Saldo parcial')
  assert.equal(presentQuotationPayments(usdPayments, calculateQuotation({ ...quote, rows: [pending] })).balanceAmount, 'Por determinar')
  const priced = quote.rows[0]!
  for (const [unitPrice, label, amount] of [
    ['1.200', 'Sin saldo pendiente', 'usd 0,00'],
    ['1.000', 'Saldo a favor', 'usd 200,00'],
  ]) {
    const result = calculateQuotation({ ...quote, rows: [{ ...priced, unitPrice }] })
    const summary = presentQuotationPayments(usdPayments, result)
    assert.equal(summary.balanceLabel, label)
    assert.equal(summary.balanceAmount, amount)
  }
})

test('ledger validates dates, rates, identifiers, amounts and safe totals', () => {
  const payment = usdPayments.entries[0]!
  const reject = (entry: unknown) => assert.throws(() => readQuotationPayments({ currency: 'USD', entries: [entry] }))
  reject({ ...payment, date: '2026-02-30' })
  reject({ ...payment, date: '' })
  reject({ ...payment, amount: '0' })
  reject({ ...payment, amount: '-10' })
  reject({ ...payment, currency: 'ARS' })
  reject({ ...payment, exchangeRate: '1000' })
  reject({ ...payment, kind: 'refund' })
  assert.throws(() => readQuotationPayments({ currency: 'USD', entries: [payment, payment] }))
  assert.throws(() => readQuotationPayments({ currency: 'USD', entries: [
    { ...payment, amount: '90.071.992.547.409,91' }, { ...payment, id: 'extra', amount: '0,01' },
  ] }))
  assert.equal(readQuotationPayments({ currency: 'ARS', entries: [{ ...payment, exchangeRate: '1500' }] }).entries[0]!.exchangeRate, '1.500')
})

test('payments survive workspace recovery and board opening, and enter the revision baseline', () => {
  const quote = quotation()
  const restored = parseWorkspace(serializeWorkspace({ version: 1, activeQuotationId: quote.id, quotations: [quote], catalog: [] })).quotations[0]!
  assert.deepEqual(restored.payments, usdPayments)
  const clone = cloneBoardQuotation(restored)
  assert.deepEqual(clone.payments, restored.payments)
  assert.notEqual(clone.payments!.entries, restored.payments!.entries)
  assert.notEqual(quotationBaseline(quote), quotationBaseline({ ...quote, payments: undefined }))
  assert.equal(hasQuotationContent({ ...createQuotation(), payments: usdPayments }), true)
})
