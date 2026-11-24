import { useEffect, useId, useRef, useState } from 'react'
import { calculateQuotation } from '../quotation/calculation'
import { BoardQuotationThumbnail } from './BoardQuotationThumbnail'
import { BoardEntryActionDialog } from './BoardEntryActionDialog'
import type { BoardCardEntry, BoardView } from './board-types'
import type { BoardEmptyTrashCommand, BoardEntryMutationCommand, BoardTrashEntrySummary } from './shared-board-types'
import './board-screen.css'

interface BoardScreenProps {
  view: BoardView | null
  onChangeView: (view: BoardView) => void
  entries: readonly BoardCardEntry[]
  activeEntryId: string | null
  onOpen: (id: string) => void
  onBack: () => void
  onNew: () => void
  loading?: boolean
  error?: string | null
  openingEntryId?: string | null
  onRefresh?: () => void
  onLoadPreview?: (id: string) => Promise<unknown>
  previewErrors?: ReadonlySet<string>
  epoch?: string
  revision?: number
  trash?: readonly BoardTrashEntrySummary[]
  actionsDisabled?: boolean
  onMutate?: (command: BoardEntryMutationCommand) => Promise<unknown>
  onEmptyTrash?: (command: BoardEmptyTrashCommand) => Promise<unknown>
}

const dateFormatter = new Intl.DateTimeFormat('es-AR', {
  day: '2-digit', month: 'short', year: 'numeric', timeZone: 'America/Argentina/Buenos_Aires',
})

function searchKey(value: string): string {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('es-AR').trim()
}

function updatedLabel(value: string): string {
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? 'Fecha sin registrar' : `Actualizado el ${dateFormatter.format(date)}`
}

function EntryPreview({ entry, failed, onLoad }: {
  entry: BoardCardEntry
  failed: boolean
  onLoad?: (id: string) => Promise<unknown>
}) {
  const container = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (entry.quotation || failed || !onLoad || !container.current) return
    const observer = new IntersectionObserver((observations) => {
      if (!observations.some((observation) => observation.isIntersecting)) return
      observer.disconnect()
      void onLoad(entry.id).catch(() => undefined)
    }, { rootMargin: '160px' })
    observer.observe(container.current)
    return () => observer.disconnect()
  }, [entry.id, entry.quotation, failed, onLoad])
  return <div ref={container} className="board-entry-preview" aria-hidden="true">
    {entry.quotation ? <BoardQuotationThumbnail quotation={entry.quotation} />
      : <p className="board-preview-placeholder">{failed ? 'Abrí el presupuesto para cargar su vista previa.' : 'Cargando vista previa…'}</p>}
  </div>
}

export function BoardScreen({
  view, onChangeView, entries, activeEntryId, onOpen, onBack, onNew, loading = false, error,
  openingEntryId, onRefresh, onLoadPreview, previewErrors,
  epoch, revision, trash = [], actionsDisabled = false, onMutate, onEmptyTrash,
}: BoardScreenProps) {
  const [query, setQuery] = useState('')
  const showTrash = view === 'trash'
  const [action, setAction] = useState<{ command: BoardEntryMutationCommand | BoardEmptyTrashCommand; name: string; count?: number } | null>(null)
  const [notice, setNotice] = useState('')
  const [previousView, setPreviousView] = useState(view)
  const actionTrigger = useRef<HTMLElement | null>(null)
  const trashButton = useRef<HTMLButtonElement>(null)
  const searchId = useId()
  const headingId = useId()
  const normalizedQuery = searchKey(query)
  const visibleEntries = entries.filter((entry) => searchKey(`${entry.name} ${entry.quotation?.title ?? entry.title ?? ''} ${entry.quotation?.subtitle ?? entry.subtitle ?? ''}`).includes(normalizedQuery))
    .toSorted((left, right) => right.updatedAt.localeCompare(left.updatedAt))
  const resultCount = visibleEntries.length

  // Discard the previous route's confirmation before rendering the new view.
  if (previousView !== view) {
    setPreviousView(view)
    setAction(null)
    setNotice('')
  }

  function chooseAction(type: BoardEntryMutationCommand['type'], entry: { id: string; name: string; revision: number }) {
    if (!epoch || !onMutate || actionsDisabled) return
    actionTrigger.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
    actionTrigger.current?.closest('details')?.removeAttribute('open')
    setNotice('')
    setAction({ name: entry.name, command: {
      type, operationId: crypto.randomUUID(), epoch, entryId: entry.id, expectedRevision: entry.revision,
    } })
  }

  function closeAction() {
    setAction(null)
    window.requestAnimationFrame(() => {
      const trigger = actionTrigger.current
      const target = trigger?.isConnected ? trigger.closest('details')?.querySelector('summary') ?? trigger : trashButton.current
      target?.focus()
    })
  }

  function chooseEmptyTrash() {
    if (!epoch || revision === undefined || !onEmptyTrash || actionsDisabled || loading || error || trash.length === 0) return
    actionTrigger.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
    setNotice('')
    setAction({ name: 'Papelera', count: trash.length, command: {
      type: 'empty-trash', operationId: crypto.randomUUID(), epoch, expectedRevision: revision,
    } })
  }

  return (
    <main className="quotation-board" aria-labelledby={headingId}>
      <header className="board-heading">
        <div className="board-heading-copy">
          <p className="board-eyebrow">LUQUISOUND</p>
          <h1 id={headingId} tabIndex={-1}>Tablero de presupuestos</h1>
          <p>Plantillas y presupuestos para seguir editando.</p>
        </div>
        <div className="board-heading-actions">
          <button type="button" className="button secondary" onClick={onBack}>Volver al presupuesto</button>
          <button type="button" className="button primary" onClick={onNew}>Nuevo presupuesto</button>
          <button ref={trashButton} type="button" className="button secondary" aria-pressed={showTrash} onClick={() => onChangeView(showTrash ? 'list' : 'trash')}>{showTrash ? 'Ver presupuestos' : `Papelera (${trash.length})`}</button>
        </div>
      </header>

      {loading && <p className="board-service-notice" role="status">Cargando tablero…</p>}
      {error && <div className="board-service-notice" role="alert"><p>{error}</p>{onRefresh && <button className="button secondary" type="button" onClick={onRefresh} disabled={loading}>Reintentar</button>}</div>}
      {notice && <p className="board-service-notice" role="status">{notice}</p>}
      {actionsDisabled && <p className="board-service-notice">Confirmá el guardado pendiente antes de eliminar, restaurar o vaciar la papelera.</p>}

      <div hidden={showTrash}>
      <div className="board-toolbar">
        <div className="board-search-field">
          <label htmlFor={searchId}>Buscar presupuesto</label>
          <input id={searchId} type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Nombre, título o vehículo" autoComplete="off" />
        </div>
      </div>
      <p className="board-result-count" role="status">{resultCount === 1 ? '1 presupuesto' : `${resultCount} presupuestos`}{normalizedQuery ? resultCount === 1 ? ' encontrado' : ' encontrados' : ' en el tablero'}</p>

      <ul className="board-entry-grid" aria-label="Presupuestos guardados">
        {visibleEntries.map((entry) => {
          const active = entry.id === activeEntryId
          const pending = entry.quotation ? !calculateQuotation(entry.quotation).isComplete : entry.pending === true
          return (
            <li className={`board-entry-card${active ? ' board-entry-active' : ''}`} key={entry.id}>
              <EntryPreview entry={entry} failed={previewErrors?.has(entry.id) ?? false} onLoad={onLoadPreview} />
              <div className="board-entry-caption">
                <div className="board-entry-state">{pending && <span className="board-entry-pending">Por completar</span>}{active && <span className="board-entry-current">En edición</span>}</div>
                <h2>{entry.name}</h2>
                <p>{updatedLabel(entry.updatedAt)}</p>
                {openingEntryId === entry.id && <span role="status">Abriendo…</span>}
              </div>
              <button type="button" className="board-entry-open" disabled={openingEntryId != null} onClick={() => onOpen(entry.id)} aria-label={`Abrir ${entry.name}${pending ? ', por completar' : ''}${active ? ', en edición' : ''}`} />
              {onMutate && <details className="board-entry-menu">
                <summary aria-label={`Opciones de ${entry.name}`}>⋯</summary>
                <button className="button secondary" type="button" disabled={actionsDisabled || openingEntryId != null || !epoch} onClick={() => chooseAction('delete', entry)}>Eliminar presupuesto</button>
              </details>}
            </li>
          )
        })}
      </ul>

      {resultCount === 0 && !loading && !error && (
        <div className="board-empty">
          <h2>{entries.length === 0 ? 'Tu tablero empieza acá' : 'No encontramos presupuestos'}</h2>
          <p>{entries.length === 0 ? 'Armá un presupuesto y guardalo para volver a usarlo, incluso si está incompleto.' : 'Probá con otro nombre, título o vehículo.'}</p>
          {entries.length === 0
            ? <button type="button" className="button primary" onClick={onNew}>Nuevo presupuesto</button>
            : <button type="button" className="button secondary" onClick={() => setQuery('')}>Limpiar búsqueda</button>}
        </div>
      )}
      </div>
      {showTrash && <section className="board-trash" aria-label="Papelera">
        <div className="board-trash-heading">
          <h2 tabIndex={-1}>Papelera</h2>
          {onEmptyTrash && <button className="button secondary" type="button" disabled={trash.length === 0 || actionsDisabled || loading || Boolean(error) || !epoch || revision === undefined || openingEntryId != null} onClick={chooseEmptyTrash}>Vaciar papelera</button>}
        </div>
        <p>Los presupuestos eliminados se pueden restaurar durante 30 días.</p>
        {trash.length === 0 ? <p className="board-empty">La papelera está vacía.</p> : <ul className="board-trash-list">
          {trash.toSorted((left, right) => right.deletedAt.localeCompare(left.deletedAt)).map((entry) => <li key={entry.id}>
            <div><h3>{entry.name}</h3><p>{entry.title}</p><p>Eliminado el {dateFormatter.format(new Date(entry.deletedAt))}. Disponible hasta el {dateFormatter.format(new Date(entry.expiresAt))}.</p></div>
            <button className="button secondary" type="button" aria-label={`Restaurar ${entry.name}`} disabled={actionsDisabled || !epoch || !onMutate} onClick={() => chooseAction('restore', entry)}>Restaurar</button>
          </li>)}
        </ul>}
      </section>}
      {action && <BoardEntryActionDialog
        key={action.command.operationId} command={action.command} name={action.name} count={action.count} onClose={closeAction}
        onRefresh={() => onRefresh?.()} onMutate={async (command) => {
          if (command.type === 'empty-trash') {
            if (!onEmptyTrash) throw new Error('No se pudo vaciar la papelera. Volvé a cargar el tablero.')
            await onEmptyTrash(command)
            setNotice('Papelera vaciada. Tu copia abierta se conserva.')
          } else {
            if (!onMutate) throw new Error('No se pudo completar la operación. Volvé a cargar el tablero.')
            await onMutate(command)
            setNotice(command.type === 'delete' ? 'Presupuesto enviado a la papelera. Tu copia abierta se conserva.' : 'Presupuesto restaurado en el tablero.')
          }
        }}
      />}
    </main>
  )
}
