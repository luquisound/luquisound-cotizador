import { formatMoney, parseMoney, type QuotationCalculation } from './calculation.ts'
import { convertTotals, parseExchangeRate } from './exchange.ts'
import type { Currency, QuotationPayment, QuotationPaymentLedger } from './model.ts'

export const MAX_QUOTATION_PAYMENTS = 100
const paymentInputLimit = 24

function record(value: unknown): Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) throw new Error('Pago inválido.')
  return value as Record<string, unknown>
}

function currency(value: unknown): Currency {
  if (value !== 'ARS' && value !== 'USD') throw new Error('Elegí una moneda válida.')
  return value
}

function readPayment(value: unknown, settlement: Currency) {
  const data = record(value)
  if (typeof data.id !== 'string' || !/^[a-zA-Z0-9_-]{1,128}$/.test(data.id)) throw new Error('Identificador de pago inválido.')
  if (data.kind !== 'deposit' && data.kind !== 'partial') throw new Error('Elegí el tipo de pago.')
  if (typeof data.date !== 'string' || !/^[1-9][0-9]{3}-[0-9]{2}-[0-9]{2}$/.test(data.date)
    || !Number.isFinite(Date.parse(data.date)) || new Date(data.date).toISOString().slice(0, 10) !== data.date) {
    throw new Error('Ingresá la fecha real del pago.')
  }
  if (typeof data.amount !== 'string' || data.amount.length > paymentInputLimit) throw new Error('Ingresá un importe válido.')
  const amount = parseMoney(data.amount)
  if (!amount.ok || amount.cents === 0) throw new Error('Ingresá un importe mayor que cero, con hasta dos decimales.')
  const paymentCurrency = currency(data.currency)
  const payment: QuotationPayment = { id: data.id, date: data.date, kind: data.kind, currency: paymentCurrency, amount: data.amount.trim() }
  if (paymentCurrency === settlement) {
    if (data.exchangeRate !== undefined) throw new Error('El pago en la misma moneda no usa tipo de cambio.')
    return { payment, cents: amount.cents, originalCents: amount.cents }
  }
  const rate = parseExchangeRate(typeof data.exchangeRate === 'string' ? data.exchangeRate : '')
  if (!rate.ok) throw new Error('Ingresá el tipo de cambio acordado para este pago.')
  const converted = convertTotals(amount.cents, paymentCurrency, rate.normalized)
  if (!converted.ok) throw new Error(converted.reason)
  const cents = settlement === 'ARS' ? converted.arsCents : converted.usdCents
  if (cents === 0) throw new Error('El pago convertido debe representar al menos un centavo.')
  return { payment: { ...payment, exchangeRate: rate.normalized }, cents, originalCents: amount.cents }
}

function inspectLedger(value: unknown) {
  const data = record(value)
  const settlement = currency(data.currency)
  if (!Array.isArray(data.entries) || data.entries.length < 1 || data.entries.length > MAX_QUOTATION_PAYMENTS) {
    throw new Error('La lista de pagos está vacía o supera el límite permitido.')
  }
  const ids = new Set<string>()
  let paidCents = 0
  const payments = data.entries.map((item) => {
    const read = readPayment(item, settlement)
    if (ids.has(read.payment.id)) throw new Error('El pago está duplicado.')
    ids.add(read.payment.id)
    paidCents += read.cents
    if (!Number.isSafeInteger(paidCents)) throw new Error('El total de pagos supera el límite de cálculo seguro.')
    return read
  })
  return { currency: settlement, paidCents, payments }
}

export function readQuotationPayments(value: unknown): QuotationPaymentLedger {
  const { currency: settlement, payments } = inspectLedger(value)
  return { currency: settlement, entries: payments.map(({ payment }) => payment) }
}

export function presentQuotationPayments(ledger: QuotationPaymentLedger, calculation: QuotationCalculation) {
  const { currency: settlement, paidCents, payments } = inspectLedger(ledger)
  const total = calculation.totals[settlement]
  const partial = calculation.pendingPriceCount > 0
  const balance = total === null ? null : total - paidCents
  const details = payments.map(({ payment, cents, originalCents }) => {
    const date = payment.date.split('-').reverse().join('/')
    const kind = payment.kind === 'deposit' ? 'Seña recibida' : 'Pago parcial'
    const amount = formatMoney(originalCents, payment.currency)
    const rate = payment.exchangeRate ? ` · ${formatMoney(cents, settlement)} al cambio acordado de ${payment.exchangeRate} ARS/USD` : ''
    return { id: payment.id, label: `${kind} · ${date}`, amount: `${amount}${rate}` }
  })
  return {
    details,
    paidLabel: details.length === 1 ? details[0]!.label : 'Pagos recibidos',
    paid: formatMoney(paidCents, settlement),
    balanceLabel: balance === null ? 'Saldo' : partial ? (balance < 0 ? 'Diferencia parcial a favor' : 'Saldo parcial')
      : balance < 0 ? 'Saldo a favor' : balance === 0 ? 'Sin saldo pendiente' : 'Saldo pendiente',
    balanceAmount: balance === null ? 'Por determinar' : formatMoney(Math.abs(balance), settlement),
  }
}
