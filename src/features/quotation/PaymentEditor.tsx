import { useState, type FormEvent } from 'react'
import { Dialog } from './QuotationDialog'
import { MAX_QUOTATION_PAYMENTS, readQuotationPayments } from './payments'
import type { Currency, Quotation, QuotationPayment, QuotationPaymentLedger } from './model'

interface PaymentEditorProps {
  quotation: Quotation
  payment?: QuotationPayment
  onSave: (payments: QuotationPaymentLedger | undefined) => void
  onClose: () => void
}

export function PaymentEditor({ quotation, payment, onSave, onClose }: PaymentEditorProps) {
  const ledger = quotation.payments
  const [settlement, setSettlement] = useState(ledger?.currency ?? quotation.currency)
  const [paymentCurrency, setPaymentCurrency] = useState(payment?.currency ?? settlement)
  const [kind, setKind] = useState<QuotationPayment['kind']>(payment?.kind ?? (ledger ? 'partial' : 'deposit'))
  const [date, setDate] = useState(payment?.date ?? '')
  const [amount, setAmount] = useState(payment?.amount ?? '')
  const [rate, setRate] = useState(payment?.exchangeRate ?? '')
  const [error, setError] = useState('')
  const [confirmRemove, setConfirmRemove] = useState(false)

  function changeSettlement(value: Currency) {
    if (paymentCurrency === settlement) setPaymentCurrency(value)
    setSettlement(value)
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const next: QuotationPayment = {
      id: payment?.id ?? crypto.randomUUID(), date, kind, currency: paymentCurrency, amount,
      ...(paymentCurrency === settlement ? {} : { exchangeRate: rate }),
    }
    const entries = payment ? ledger?.entries.map((item) => item.id === payment.id ? next : item) : [...(ledger?.entries ?? []), next]
    try { onSave(readQuotationPayments({ currency: settlement, entries })) }
    catch (failure) { setError(failure instanceof Error ? failure.message : 'No se pudo registrar el pago.') }
  }

  function remove() {
    if (!payment || !ledger) return
    if (!confirmRemove) { setConfirmRemove(true); return }
    const entries = ledger.entries.filter(({ id }) => id !== payment.id)
    onSave(entries.length > 0 ? { currency: ledger.currency, entries } : undefined)
  }

  return (
    <Dialog title={payment ? 'Editar pago' : 'Registrar seña o pago'} className="discount-editor-dialog" onClose={onClose}>
      <form className="form-stack discount-editor-form" onSubmit={submit}>
        <div className="form-stack discount-editor-content">
          <label>Tipo de pago
            <select value={kind} onChange={(event) => setKind(event.target.value === 'deposit' ? 'deposit' : 'partial')}>
              <option value="deposit">Seña</option><option value="partial">Pago parcial</option>
            </select>
          </label>
          <label>Fecha del pago<input type="date" required value={date} onChange={(event) => setDate(event.target.value)} /></label>
          <label>Importe del pago<input data-editor-autofocus="true" required inputMode="decimal" maxLength={24} value={amount}
            onChange={(event) => setAmount(event.target.value)} placeholder="Ej.: 5.000" /></label>
          <label>Moneda del pago
            <select value={paymentCurrency} onChange={(event) => setPaymentCurrency(event.target.value as Currency)}>
              <option value="ARS">Pesos (ARS)</option><option value="USD">Dólares (USD)</option>
            </select>
          </label>
          {ledger ? <p className="field-help">El saldo de esta ficha se lleva en {settlement}.</p> : <label>Moneda del saldo
            <select value={settlement} onChange={(event) => changeSettlement(event.target.value as Currency)}>
              <option value="ARS">Pesos (ARS)</option><option value="USD">Dólares (USD)</option>
            </select>
          </label>}
          {paymentCurrency !== settlement && <label>Cotización acordada (ARS por USD)
            <input required inputMode="decimal" maxLength={64} value={rate} onChange={(event) => setRate(event.target.value)} placeholder="Ej.: 1.695" />
          </label>}
          <p className="field-help">Anotá solo pagos recibidos. La cotización de cada pago no se actualiza con el dólar del presupuesto.</p>
          {error && <p className="field-errors" role="alert">{error}</p>}
          {confirmRemove && <p className="field-help" role="status">Este pago se quitará de la ficha y se recalculará el saldo.</p>}
        </div>
        <div className="dialog-actions discount-editor-actions">
          {payment && <button type="button" className="button danger" onClick={remove}>{confirmRemove ? 'Confirmar quitar' : 'Quitar pago'}</button>}
          <button type="button" className="button secondary" onClick={onClose}>Cancelar</button>
          <button type="submit" className="button primary" disabled={!payment && (ledger?.entries.length ?? 0) >= MAX_QUOTATION_PAYMENTS}>Guardar pago</button>
        </div>
      </form>
    </Dialog>
  )
}
