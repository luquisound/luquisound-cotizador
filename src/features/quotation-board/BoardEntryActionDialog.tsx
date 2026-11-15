import { useRef, useState } from 'react'
import { Dialog } from '../quotation/QuotationDialog'
import { BoardClientError } from './board-client'
import type { BoardEntryMutationCommand } from './shared-board-types'

interface BoardEntryActionDialogProps {
  command: BoardEntryMutationCommand
  name: string
  onClose: () => void
  onRefresh: () => void
  onMutate: (command: BoardEntryMutationCommand) => Promise<unknown>
}

export function BoardEntryActionDialog({ command, name, onClose, onRefresh, onMutate }: BoardEntryActionDialogProps) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [conflict, setConflict] = useState(false)
  const [uncertain, setUncertain] = useState(false)
  const submitting = useRef(false)
  const deleting = command.type === 'delete'

  function close() {
    if (!submitting.current) onClose()
  }

  async function submit() {
    if (submitting.current || conflict) return
    submitting.current = true
    setBusy(true)
    setError('')
    try {
      await onMutate(command)
      onClose()
    } catch (cause: unknown) {
      const changed = cause instanceof BoardClientError && (cause.code === 'conflict' || cause.code === 'not-found')
      const unconfirmed = cause instanceof BoardClientError && cause.mayHaveCommitted
      setConflict(changed)
      setUncertain(unconfirmed)
      setError(changed
        ? 'Este presupuesto cambió en otro dispositivo o ya no está disponible. Actualizá el tablero antes de volver a elegir la acción. Tu copia abierta se conserva.'
        : unconfirmed
          ? 'No se pudo confirmar la operación. Reintentá para consultar el resultado sin repetir el cambio. Tu copia abierta se conserva.'
          : cause instanceof BoardClientError && cause.code === 'capacity'
            ? 'El tablero o la papelera alcanzó su límite. El presupuesto se conserva en su ubicación actual.'
            : cause instanceof Error ? cause.message : 'No se pudo completar la operación. Tu presupuesto se conserva.')
    } finally {
      submitting.current = false
      setBusy(false)
    }
  }

  return <Dialog title={deleting ? 'Eliminar presupuesto' : 'Restaurar presupuesto'} onClose={close}>
    <form className="form-stack board-entry-action-form" aria-busy={busy} onSubmit={(event) => { event.preventDefault(); void submit() }}>
      <p>{deleting ? `¿Eliminar «${name}» del tablero?` : `¿Restaurar «${name}» al tablero?`}</p>
      <p className="field-help">{deleting
        ? 'Podés restaurarlo desde la papelera durante 30 días. Si lo tenés abierto, esa copia se conserva y podés guardarla como un presupuesto nuevo.'
        : 'Volverá a su categoría original con todos sus datos. El presupuesto que tenés abierto se conserva.'}</p>
      {error && <p className="field-errors" role="alert">{error}</p>}
      <div className="dialog-actions">
        <button className="button secondary" type="button" data-editor-autofocus="true" disabled={busy} onClick={close}>Cancelar</button>
        {conflict
          ? <button className="button primary" type="button" onClick={() => { onClose(); onRefresh() }}>Actualizar tablero</button>
          : <button className="button primary" type="submit" disabled={busy}>{busy ? 'Procesando…' : uncertain ? 'Reintentar' : deleting ? 'Eliminar' : 'Restaurar'}</button>}
      </div>
    </form>
  </Dialog>
}
