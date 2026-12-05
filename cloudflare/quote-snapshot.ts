import { calculateQuotation } from '../src/features/quotation/calculation.ts'
import type { BoardDetailResponse } from '../src/features/quotation-board/shared-board-types.ts'

export function agreedQuoteSnapshot({ entry }: BoardDetailResponse) {
  const quotation = entry.quotation
  const calculation = calculateQuotation(quotation)
  if (!calculation.isComplete) throw new Error('quotation-incomplete')
  const { currency, title, subtitle, exchangeRate, exchangeRateQuote, discount } = quotation
  const totalCents = calculation.totals[currency]
  if (totalCents === null) throw new Error('quotation-total-unavailable')
  return {
    id: entry.id, revision: entry.revision, title, subtitle, currency, totalCents,
    totals: calculation.totals, exchangeRate, exchangeRateQuote, discount,
    discountByCurrency: calculation.discount,
    rows: calculation.rows.map(({ row, lineTotalCents }) => ({
      section: row.section, concept: row.concept, detail: row.detail, quantity: row.quantity,
      currency: row.currency, unitPrice: row.unitPrice, priceState: row.priceState, lineTotalCents,
    })),
  }
}
