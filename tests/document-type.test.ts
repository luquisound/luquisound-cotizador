import assert from 'node:assert/strict'
import test from 'node:test'
import {
  quotationBaseline, readBoardSaveCommand, toPublicBoardEntry,
} from '../src/features/quotation-board/board-contract.ts'
import {
  getQuotationDocumentLines, QUOTATION_DOCUMENT_TYPES, readQuotationDocumentType,
} from '../src/features/quotation/document-type.ts'
import { createQuotation, duplicateQuotation, hasQuotationContent } from '../src/features/quotation/model.ts'
import type { Quotation, Workspace } from '../src/features/quotation/model.ts'
import { parseWorkspace, serializeWorkspace } from '../src/features/quotation/persistence.ts'
import type { StorageAdapter } from '../src/features/quotation/persistence.ts'
import {
  CURRENT_QUOTATION_STORAGE_KEY, loadCurrentQuotation, saveCurrentQuotation,
} from '../src/features/quotation/working-storage.ts'

function workspace(quotation: Quotation): Workspace {
  return { version: 1, activeQuotationId: quotation.id, quotations: [quotation], catalog: [] }
}

function memoryStorage(initial?: string) {
  const values = new Map(initial === undefined ? [] : [[CURRENT_QUOTATION_STORAGE_KEY, initial]])
  const writes: string[] = []
  const storage: StorageAdapter = {
    getItem(key) { return values.get(key) ?? null },
    setItem(key, value) { writes.push(key); values.set(key, value) },
  }
  return { storage, values, writes }
}

test('legacy quotations retain the audio heading without read-time metadata or writes', () => {
  const quotation = { ...createQuotation(), title: 'Synthetic legacy quotation' }
  const raw = `\ufeff${serializeWorkspace(workspace(quotation))}\n`
  const memory = memoryStorage(raw)
  const loaded = loadCurrentQuotation(memory.storage)
  assert.deepEqual(loaded.quotation, quotation)
  assert.equal(Object.hasOwn(loaded.quotation!, 'documentType'), false)
  assert.deepEqual(getQuotationDocumentLines(loaded.quotation!.documentType), ['PRESUPUESTO', 'DE AUDIO'])
  assert.equal(memory.values.get(CURRENT_QUOTATION_STORAGE_KEY), raw)
  assert.deepEqual(memory.writes, [])
})

for (const { value } of QUOTATION_DOCUMENT_TYPES) {
  test(`${value} heading survives workspace, recovery, duplication and shared-board parsing`, () => {
    const quotation: Quotation = { ...createQuotation(), title: 'Synthetic quotation', documentType: value }
    assert.deepEqual(parseWorkspace(serializeWorkspace(workspace(quotation))).quotations[0], quotation)
    assert.equal(duplicateQuotation(quotation).documentType, value)

    const memory = memoryStorage()
    const saved = saveCurrentQuotation(memory.storage, quotation, { expectedRaw: null })
    assert.equal(saved.ok, true)
    assert.deepEqual(loadCurrentQuotation(memory.storage).quotation, quotation)
    assert.deepEqual(memory.writes, [CURRENT_QUOTATION_STORAGE_KEY])

    const command = readBoardSaveCommand({
      type: 'save', operationId: 'synthetic-operation', epoch: 'initial', mode: 'new',
      entryId: 'synthetic-entry', expectedRevision: null, name: 'Synthetic heading',
      categoryId: null, quotation,
    })
    assert.deepEqual(command.quotation, quotation)
    const entry = toPublicBoardEntry({
      id: 'synthetic-entry', name: 'Synthetic heading', categoryId: null, revision: 1,
      updatedAt: quotation.updatedAt, createdAt: quotation.createdAt,
      lastOperationId: command.operationId, lastOperationHash: 'a'.repeat(64), quotation: command.quotation,
    })
    assert.deepEqual(entry.quotation, { ...quotation, exchangeRateMode: 'frozen' })
  })
}

test('only non-default document headings make an otherwise blank quotation recoverable', () => {
  const blank = createQuotation()
  assert.equal(hasQuotationContent(blank), false)
  assert.equal(hasQuotationContent({ ...blank, documentType: 'audio' }), false)
  for (const documentType of ['soundproofing', 'general'] as const) {
    const quotation = { ...blank, documentType }
    assert.equal(hasQuotationContent(quotation), true)
    const memory = memoryStorage()
    assert.equal(saveCurrentQuotation(memory.storage, quotation).ok, true)
    assert.deepEqual(loadCurrentQuotation(memory.storage).quotation, quotation)
    assert.notEqual(quotationBaseline(blank), quotationBaseline(quotation))
  }
})

test('malformed optional document types are omitted without changing valid quotation content', () => {
  const quotation = { ...createQuotation(), title: 'Synthetic retained quotation' }
  for (const documentType of [null, '', 'Audio', 'unknown', 1, {}, ['general']]) {
    assert.equal(readQuotationDocumentType(documentType), undefined)
    const candidate = { ...quotation, documentType }
    const restored = parseWorkspace(JSON.stringify({ ...workspace(quotation), quotations: [candidate] })).quotations[0]
    assert.deepEqual(restored, quotation)
    assert.equal(Object.hasOwn(restored!, 'documentType'), false)
  }
})

test('document heading text supplies only the selected caption', () => {
  assert.deepEqual(getQuotationDocumentLines('audio'), ['PRESUPUESTO', 'DE AUDIO'])
  assert.deepEqual(getQuotationDocumentLines('soundproofing'), ['PRESUPUESTO', 'DE INSONORIZACIÓN'])
  assert.deepEqual(getQuotationDocumentLines('general'), ['PRESUPUESTO'])
})
