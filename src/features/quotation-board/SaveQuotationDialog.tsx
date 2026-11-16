import { useId, useRef, useState, type FormEvent } from 'react'
import { Dialog } from '../quotation/QuotationDialog'
import type { Quotation } from '../quotation/model'
import type { BoardEntry, BoardSaveRequest } from './board-types'
import './save-quotation-dialog.css'

interface SaveQuotationDialogProps {
  quotation: Quotation
  source: Pick<BoardEntry, 'name' | 'categoryId'> | null
  onClose: () => void
  onSave: (request: BoardSaveRequest) => void
  error?: string
  saving?: boolean
  canReplace?: boolean
  pendingSave?: boolean
  initialDraft?: BoardSaveRequest
  onRetryPending?: () => void
}

interface FieldErrors {
  name?: string
}

export function SaveQuotationDialog({
  quotation, source, onClose, onSave, error, saving = false, canReplace = true,
  pendingSave = false, initialDraft, onRetryPending,
}: SaveQuotationDialogProps) {
  const [name, setName] = useState(() => initialDraft?.name ?? source?.name
    ?? (/^presupuesto$/i.test(quotation.title.trim()) ? '' : quotation.title.trim()))
  const [errors, setErrors] = useState<FieldErrors>({})
  const nameInput = useRef<HTMLInputElement>(null)
  const nameHelpId = useId()
  const nameErrorId = useId()

  function save(mode: BoardSaveRequest['mode']) {
    if (saving || pendingSave) return
    const nextErrors: FieldErrors = {}
    const savedName = name.trim()
    if (!savedName || savedName.length > 120) nextErrors.name = 'Ingresá un nombre de hasta 120 caracteres.'
    setErrors(nextErrors)
    if (nextErrors.name) nameInput.current?.focus()
    if (Object.keys(nextErrors).length > 0) return
    onSave({
      mode,
      name: savedName,
      categoryId: mode === 'replace' ? source?.categoryId ?? null : null,
    })
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (pendingSave) { if (!saving) onRetryPending?.(); return }
    save(source && canReplace ? 'replace' : 'new')
  }

  return (
    <Dialog title="Guardar en tablero" className="board-save-dialog" onClose={onClose}>
      <form className="form-stack board-save-form" noValidate aria-busy={saving} onSubmit={submit}>
        <div className="form-stack board-save-content">
          <p className="field-help">Podés guardar un presupuesto incompleto y seguir armándolo después.</p>
          <label>Nombre en el tablero
            <input
              ref={nameInput} data-editor-autofocus="true" value={name} required maxLength={120}
              disabled={saving || pendingSave} autoComplete="off" placeholder="Por ejemplo, Audio Auto básico"
              aria-invalid={Boolean(errors.name)} aria-describedby={`${nameHelpId}${errors.name ? ` ${nameErrorId}` : ''}`}
              onChange={(event) => {
                setName(event.target.value)
                setErrors((previous) => ({ ...previous, name: undefined }))
              }}
            />
          </label>
          <p id={nameHelpId} className="field-help">Este nombre identifica la ficha. El título del presupuesto para el cliente se conserva.</p>
          {errors.name && <p id={nameErrorId} className="field-errors" role="alert">{errors.name}</p>}
          {pendingSave && <p className="board-save-source-help">No se pudo confirmar el guardado anterior. Reintentá esa misma operación antes de guardar otra versión. Los cambios posteriores seguirán pendientes.</p>}
          {source && !pendingSave && <p className="board-save-source-help">{canReplace
            ? `Reemplazar actualiza «${source.name}». Guardar como nuevo conserva esa ficha y crea otra con el nombre elegido.`
            : `La ficha «${source.name}» cambió o ya no está disponible para reemplazarla desde esta versión. Podés conservar tu trabajo guardándolo como nuevo.`}</p>}
          {error && <p className="field-errors" role="alert">{error}</p>}
        </div>
        <div className="dialog-actions board-save-actions">
          <button className="button secondary" type="button" disabled={saving} onClick={onClose}>Cancelar</button>
          {source && canReplace && !pendingSave && <button className="button secondary" type="button" disabled={saving} onClick={() => save('new')}>Guardar como nuevo</button>}
          <button className="button primary" type="submit" disabled={saving}>{saving ? 'Guardando…' : pendingSave ? 'Reintentar guardado' : source ? canReplace ? 'Reemplazar' : 'Guardar como nuevo' : 'Guardar en tablero'}</button>
        </div>
      </form>
    </Dialog>
  )
}
