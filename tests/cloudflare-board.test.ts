import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { DatabaseSync } from 'node:sqlite'
import test from 'node:test'
import { calculateQuotation } from '../src/features/quotation/calculation.ts'
import { BoardClientError, createBoardClient } from '../src/features/quotation-board/board-client.ts'
import { BOARD_MAX_BYTES, readBoardSaveCommand } from '../src/features/quotation-board/board-contract.ts'
import type { BoardEmptyTrashCommand, BoardEntryMutationCommand, BoardSaveCommand } from '../src/features/quotation-board/shared-board-types.ts'
import { createQuotation, createRow } from '../src/features/quotation/model.ts'
import { invalidateD1BoardEpoch } from '../src/server/cloudflare-board-recovery.ts'
import { createD1BoardRepository, D1_BOARD_ENTRY_MAX_BYTES, D1BoardError, type D1BoardDatabase, type D1BoardResult, type D1BoardStatement } from '../src/server/cloudflare-board-store.ts'
import { D1_BOARD_REQUEST_MAX_BYTES, serveCloudflareQuotationBoard } from '../src/server/cloudflare-board.ts'

const ORIGIN = 'https://synthetic-board.example'
const NOW = new Date('2026-11-04T15:00:00.000Z')
const migration = ['0001_quotation_board.sql', '0004_quotation_board_trash.sql'].map((file) => readFileSync(new URL(`../cloudflare/migrations/${file}`, import.meta.url), 'utf8')).join('\n')

class SqliteStatement implements D1BoardStatement {
  readonly database: SqliteDatabase
  readonly sql: string
  readonly values: (string | number | null)[]

  constructor(database: SqliteDatabase, sql: string, values: (string | number | null)[] = []) {
    this.database = database
    this.sql = sql
    this.values = values
  }
  bind(...values: (string | number | null)[]): D1BoardStatement { return new SqliteStatement(this.database, this.sql, values) }
  async all<T>(): Promise<D1BoardResult<T>> { return this.database.execute<T>(this) }
}

class SqliteDatabase implements D1BoardDatabase {
  readonly sqlite = new DatabaseSync(':memory:')
  readonly executed: string[] = []
  interruptAfterCommit = false
  beforeWrite: (() => Promise<unknown>) | null = null

  constructor() { this.sqlite.exec('PRAGMA foreign_keys = ON'); this.sqlite.exec(migration) }
  prepare(sql: string): D1BoardStatement { return new SqliteStatement(this, sql) }
  execute<T>(statement: SqliteStatement): D1BoardResult<T> {
    this.executed.push(statement.sql)
    const results = this.sqlite.prepare(statement.sql).all(...statement.values) as unknown as T[]
    const meta = this.sqlite.prepare('SELECT changes() AS changes').get() as { changes: number }
    return { success: true, results, meta }
  }
  async batch<T>(statements: D1BoardStatement[]): Promise<D1BoardResult<T>[]> {
    if (this.beforeWrite && statements.some((statement) => (statement as SqliteStatement).sql.startsWith('UPDATE quotation_board_meta SET revision'))) {
      const action = this.beforeWrite
      this.beforeWrite = null
      await action()
    }
    this.sqlite.exec('BEGIN IMMEDIATE')
    let results: D1BoardResult<T>[]
    try { results = statements.map((statement) => this.execute<T>(statement as SqliteStatement)); this.sqlite.exec('COMMIT') }
    catch (error) { this.sqlite.exec('ROLLBACK'); throw error }
    if (this.interruptAfterCommit && statements.some((statement) => (statement as SqliteStatement).sql.startsWith('UPDATE quotation_board_meta SET revision'))) {
      this.interruptAfterCommit = false
      throw new Error('Synthetic interrupted committed response')
    }
    return results
  }
  count(table: 'quotation_board_entries' | 'quotation_board_categories' | 'quotation_board_versions' | 'quotation_board_trash' | 'quotation_board_deleted_ids'): number {
    return (this.sqlite.prepare(`SELECT COUNT(*) AS count FROM ${table}`).get() as { count: number }).count
  }
}

function command(id = 'entry-a', operationId = `operation-${id}`): BoardSaveCommand {
  return {
    type: 'save', operationId, epoch: 'initial', mode: 'new', entryId: id, expectedRevision: null,
    name: 'Synthetic partial', categoryId: null,
    quotation: { ...createQuotation(), title: 'Synthetic title', exchangeRate: '1000', exchangeRateMode: 'automatic', rows: [{ ...createRow(), concept: 'Synthetic pending concept' }] },
  }
}

function request(value: unknown, headers: Record<string, string> = {}): Request {
  return new Request(`${ORIGIN}/api/quotation-board`, { method: 'POST', headers: { Origin: ORIGIN, 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(value) })
}

function save(database: D1BoardDatabase, value: BoardSaveCommand): Promise<Response> {
  return serveCloudflareQuotationBoard(request(value), database, { accessReviewed: true }, { now: () => NOW })
}

test('D1 list reads summaries only, detail selects one entry, and the existing client accepts frozen partial saves', async (context) => {
  const database = new SqliteDatabase()
  context.after(() => database.sqlite.close())
  const client = createBoardClient(async (input, init) => {
    const headers = new Headers(init?.headers)
    if (init?.method === 'POST') headers.set('Origin', ORIGIN)
    return serveCloudflareQuotationBoard(new Request(new URL(String(input), ORIGIN), { ...init, headers }), database, { accessReviewed: true }, { now: () => NOW })
  })
  assert.deepEqual(await client.listBoard(), { epoch: 'initial', revision: 0, categories: [], entries: [], trash: [] })
  const value = { ...command(), newCategoryName: 'Synthetic audio' }
  assert.equal(calculateQuotation(value.quotation).canExport, true)
  assert.equal(calculateQuotation(value.quotation).isComplete, false)
  const result = await client.saveBoardEntry(value)
  assert.equal(result.entry.quotation.exchangeRateMode, 'frozen')
  assert.equal(result.entry.quotation.id, value.quotation.id)
  database.executed.length = 0
  const list = await client.listBoard()
  assert.equal(list.entries[0]!.pending, true)
  assert.equal(list.categories.length, 1)
  assert.ok(database.executed.every((sql) => !sql.includes('entry_json')))
  database.executed.length = 0
  assert.deepEqual((await client.getBoardEntry(value.entryId)).entry, result.entry)
  assert.equal(database.executed.filter((sql) => sql.includes('entry_json')).length, 1)
  assert.ok(database.executed.find((sql) => sql.includes('entry_json'))!.endsWith('WHERE id = ?'))
  await assert.rejects(client.getBoardEntry('missing'), (error) => error instanceof BoardClientError && error.code === 'not-found')
})

test('real SQLite transactions merge unrelated saves and reject simultaneous replacement of one revision', async (context) => {
  const database = new SqliteDatabase()
  context.after(() => database.sqlite.close())
  const repository = createD1BoardRepository(database)
  const first = command('entry-a')
  const second = command('entry-b')
  const both = await Promise.all([repository.save(first, NOW), repository.save(second, NOW)])
  assert.equal(both.length, 2)
  assert.equal(database.count('quotation_board_entries'), 2)
  const replace = { ...first, mode: 'replace' as const, expectedRevision: 1 }
  const competing = await Promise.allSettled([
    repository.save({ ...replace, operationId: 'replace-a', name: 'Winner A' }, NOW),
    repository.save({ ...replace, operationId: 'replace-b', name: 'Winner B' }, NOW),
  ])
  assert.equal(competing.filter((item) => item.status === 'fulfilled').length, 1)
  const rejected = competing.find((item) => item.status === 'rejected') as PromiseRejectedResult
  assert.ok(rejected.reason instanceof D1BoardError && rejected.reason.code === 'conflict')
  assert.equal((await repository.detail(first.entryId)).entry.revision, 2)
  assert.equal(database.count('quotation_board_versions'), 1)
})

test('operation replays, altered requests, old revisions and ambiguous commits cannot duplicate a ficha', async (context) => {
  const database = new SqliteDatabase()
  context.after(() => database.sqlite.close())
  const value = command()
  database.interruptAfterCommit = true
  assert.equal((await save(database, value)).status, 200)
  assert.equal((await save(database, value)).status, 200)
  assert.equal(database.count('quotation_board_entries'), 1)
  assert.equal(database.count('quotation_board_versions'), 0)
  assert.equal((await save(database, { ...value, name: 'Altered retry' })).status, 409)
  const replace = { ...value, mode: 'replace' as const, expectedRevision: 1, operationId: 'replace' }
  assert.equal((await save(database, replace)).status, 200)
  assert.equal((await save(database, value)).status, 409)
  assert.equal((await save(database, { ...replace, operationId: 'stale' })).status, 409)
  assert.equal((await save(database, { ...command('entry-b'), operationId: 'replace' })).status, 409)
  assert.equal(database.count('quotation_board_entries'), 1)
})

test('normalized category creation is atomic and an SQL failure rolls back metadata, category and backup together', async (context) => {
  const database = new SqliteDatabase()
  context.after(() => database.sqlite.close())
  assert.equal((await save(database, { ...command(), newCategoryName: 'Synthetic Audio' })).status, 200)
  assert.equal((await save(database, { ...command('entry-b'), newCategoryName: ' synthetic   AUDIO ' })).status, 400)
  assert.equal(database.count('quotation_board_categories'), 1)
  const before = await createD1BoardRepository(database).list()
  database.sqlite.exec("CREATE TRIGGER fail_entry BEFORE INSERT ON quotation_board_entries BEGIN SELECT RAISE(ABORT, 'Synthetic failure'); END")
  const result = await save(database, { ...command(), mode: 'replace', expectedRevision: 1, operationId: 'failed-replace', newCategoryName: 'Another category' })
  assert.equal(result.status, 503)
  assert.deepEqual(await createD1BoardRepository(database).list(), before)
  assert.equal(database.count('quotation_board_categories'), 1)
  assert.equal(database.count('quotation_board_versions'), 0)
  assert.ok(!(await result.text()).includes('Synthetic failure'))
})

test('entry backups retain at most 50 versions globally with metadata sufficient to identify a prior snapshot', async (context) => {
  const database = new SqliteDatabase()
  context.after(() => database.sqlite.close())
  const repository = createD1BoardRepository(database)
  for (const id of ['entry-a', 'entry-b']) await repository.save(command(id), NOW)
  const revisions = new Map([['entry-a', 1], ['entry-b', 1]])
  for (let index = 0; index < 55; index++) {
    const id = index % 2 === 0 ? 'entry-a' : 'entry-b'
    const revision = revisions.get(id)!
    await repository.save({ ...command(id, `replace-${index}`), mode: 'replace', expectedRevision: revision, name: `Synthetic version ${index}` }, NOW)
    revisions.set(id, revision + 1)
  }
  assert.equal(database.count('quotation_board_versions'), 50)
  const backup = database.sqlite.prepare('SELECT board_epoch, entry_id, entry_revision, snapshot_json FROM quotation_board_versions ORDER BY version_id DESC LIMIT 1').get() as { board_epoch: string; entry_id: string; entry_revision: number; snapshot_json: string }
  assert.equal(backup.board_epoch, 'initial')
  assert.equal(JSON.parse(backup.snapshot_json).id, backup.entry_id)
  assert.equal(JSON.parse(backup.snapshot_json).revision, backup.entry_revision)
  assert.ok(new TextEncoder().encode(backup.snapshot_json).byteLength <= D1_BOARD_ENTRY_MAX_BYTES)
})

test('D1 capacity rejects oversized entries before a transaction and caps the aggregate active board', async (context) => {
  const database = new SqliteDatabase()
  context.after(() => database.sqlite.close())
  const large = command()
  large.quotation.rows = Array.from({ length: 110 }, () => ({ ...createRow(), concept: 'Synthetic large concept', detail: 'x'.repeat(2000) }))
  large.quotation.notes = 'x'.repeat(8000)
  while (new TextEncoder().encode(JSON.stringify(large)).byteLength < D1_BOARD_ENTRY_MAX_BYTES + 1024) {
    large.quotation.rows.push({ ...createRow(), concept: 'Synthetic large concept', detail: 'x'.repeat(2000) })
  }
  assert.ok(new TextEncoder().encode(JSON.stringify(large)).byteLength <= D1_BOARD_REQUEST_MAX_BYTES)
  assert.equal((await save(database, large)).status, 413)
  assert.equal(database.count('quotation_board_entries'), 0)
  const medium = command()
  medium.quotation.rows = Array.from({ length: 95 }, () => ({ ...createRow(), concept: 'Synthetic bounded concept', detail: 'x'.repeat(1800) }))
  let capacityReached = false
  for (let index = 0; index < 40; index++) {
    const result = await save(database, { ...medium, entryId: `entry-${index}`, operationId: `operation-${index}` })
    if (result.status === 413) { capacityReached = true; break }
    assert.equal(result.status, 200)
  }
  assert.equal(capacityReached, true)
  const meta = database.sqlite.prepare('SELECT entry_count, entry_bytes, category_bytes FROM quotation_board_meta').get() as { entry_count: number; entry_bytes: number; category_bytes: number }
  assert.equal(meta.entry_count, database.count('quotation_board_entries'))
  assert.ok(meta.entry_bytes + meta.category_bytes <= BOARD_MAX_BYTES)
})

test('D1 preserves the 100-entry and 100-category limits without partial creation', async (context) => {
  const database = new SqliteDatabase()
  context.after(() => database.sqlite.close())
  const repository = createD1BoardRepository(database)
  for (let index = 0; index < 100; index++) {
    await repository.save({ ...command(`entry-${index}`), newCategoryName: `Category ${index}` }, NOW)
  }
  assert.equal((await save(database, command('entry-over-limit'))).status, 413)
  assert.equal((await save(database, { ...command('entry-0', 'category-over-limit'), mode: 'replace', expectedRevision: 1, newCategoryName: 'Extra category' })).status, 413)
  assert.equal(database.count('quotation_board_entries'), 100)
  assert.equal(database.count('quotation_board_categories'), 100)
  assert.equal(database.count('quotation_board_versions'), 0)
})

test('private operator epoch invalidation rejects stale commands after restore without exposing a restore HTTP endpoint', async (context) => {
  const database = new SqliteDatabase()
  context.after(() => database.sqlite.close())
  await save(database, command())
  const epoch = crypto.randomUUID()
  assert.deepEqual(await invalidateD1BoardEpoch(database, 'initial', 1, epoch), { epoch, revision: 2 })
  assert.equal((await save(database, command('stale'))).status, 409)
  assert.equal((await save(database, { ...command('fresh'), epoch })).status, 200)
  await assert.rejects(invalidateD1BoardEpoch(database, 'initial', 1, crypto.randomUUID()), (error) => error instanceof D1BoardError && error.code === 'conflict')
})

test('internal handler still fails closed, requires same-origin JSON, bounds input and never repairs corrupt stored quotation data', async (context) => {
  const database = new SqliteDatabase()
  context.after(() => database.sqlite.close())
  const url = `${ORIGIN}/api/quotation-board`
  assert.equal((await serveCloudflareQuotationBoard(new Request(url), database, { accessReviewed: false })).status, 404)
  assert.equal((await serveCloudflareQuotationBoard(new Request(url, { method: 'DELETE' }), database, { accessReviewed: true })).status, 405)
  assert.equal((await serveCloudflareQuotationBoard(request(command(), { Origin: 'https://other.example' }), database, { accessReviewed: true })).status, 403)
  assert.equal((await serveCloudflareQuotationBoard(request(command(), { 'Sec-Fetch-Site': 'cross-site' }), database, { accessReviewed: true })).status, 403)
  assert.equal((await serveCloudflareQuotationBoard(request(command(), { 'Content-Type': 'text/plain' }), database, { accessReviewed: true })).status, 415)
  assert.equal((await serveCloudflareQuotationBoard(request({}, { 'Content-Length': String(D1_BOARD_REQUEST_MAX_BYTES + 1) }), database, { accessReviewed: true })).status, 413)
  assert.equal((await serveCloudflareQuotationBoard(new Request(`${url}?entryId=a&entryId=b`), database, { accessReviewed: true })).status, 400)
  const value = readBoardSaveCommand(command())
  await save(database, value)
  database.sqlite.exec("UPDATE quotation_board_entries SET entry_json = '{}' , json_bytes = 2 WHERE id = 'entry-a'")
  assert.equal((await serveCloudflareQuotationBoard(new Request(`${url}?entryId=entry-a`), database, { accessReviewed: true })).status, 503)
  assert.equal((await save(database, { ...value, mode: 'replace', expectedRevision: 1, operationId: 'repair-attempt' })).status, 503)
  assert.equal(database.sqlite.prepare('SELECT entry_json FROM quotation_board_entries').get()!.entry_json, '{}')
})

function mutation(type: 'delete' | 'restore', revision: number, entryId = 'entry-a', operationId = `${type}-${entryId}-${revision}`): BoardEntryMutationCommand {
  return { type, operationId, epoch: 'initial', entryId, expectedRevision: revision }
}

test('exportable partial quotes retain their pending summaries through deletion, restoration and replacement', async (context) => {
  const database = new SqliteDatabase()
  context.after(() => database.sqlite.close())
  const repository = createD1BoardRepository(database)
  const input = command()
  assert.equal(calculateQuotation(input.quotation).canExport, true)
  await repository.save(input, NOW)
  assert.equal((await repository.list(NOW)).entries[0]!.pending, true)
  const deleted = await repository.mutate(mutation('delete', 1), NOW)
  assert.equal(deleted.type, 'delete')
  if (deleted.type !== 'delete') throw new Error('Expected delete response')
  assert.equal(deleted.entry.pending, true)
  assert.equal((await repository.list(NOW)).trash![0]!.pending, true)
  await repository.mutate(mutation('restore', 2), NOW)
  assert.equal((await repository.list(NOW)).entries[0]!.pending, true)
  await repository.save({
    ...input, operationId: 'complete-restored', mode: 'replace', expectedRevision: 3,
    quotation: {
      ...input.quotation,
      rows: input.quotation.rows.map((row) => ({ ...row, unitPrice: '0', priceState: 'priced' })),
    },
  }, NOW)
  assert.equal((await repository.list(NOW)).entries[0]!.pending, false)
})

test('delete retains the exact private snapshot for 30 days and restore keeps identity, category and all quotation data', async (context) => {
  const database = new SqliteDatabase()
  context.after(() => database.sqlite.close())
  const repository = createD1BoardRepository(database)
  const input = { ...command(), newCategoryName: 'Synthetic category' }
  input.quotation.rows[0]!.unitPrice = '1,25'
  input.quotation.rows[0]!.currency = 'USD'
  input.quotation.rows[0]!.quantity = '2,5'
  input.quotation.rows[0]!.priceState = 'priced'
  input.quotation.discount = { percentage: '5,5', rowIds: [input.quotation.rows[0]!.id] }
  input.quotation.rowOrder = [input.quotation.rows[0]!.id]
  const saved = await repository.save(input, NOW)
  const originalJson = database.sqlite.prepare('SELECT entry_json FROM quotation_board_entries').get()!.entry_json
  const deleted = await repository.mutate(mutation('delete', 1), NOW)
  assert.equal(deleted.type, 'delete')
  assert.equal(deleted.entry.revision, 2)
  assert.equal(database.sqlite.prepare('SELECT entry_json FROM quotation_board_trash').get()!.entry_json, originalJson)
  assert.equal(database.count('quotation_board_entries'), 0)
  assert.equal(database.count('quotation_board_trash'), 1)
  assert.equal(database.count('quotation_board_deleted_ids'), 1)
  const listed = await repository.list(NOW)
  assert.equal(listed.entries.length, 0)
  assert.deepEqual(listed.trash, [deleted.entry])
  assert.equal(listed.trash![0]!.expiresAt, '2026-12-04T15:00:00.000Z')
  assert.equal('quotation' in listed.trash![0]!, false)
  await assert.rejects(repository.detail(input.entryId), (error) => error instanceof D1BoardError && error.code === 'not-found')
  assert.deepEqual(await repository.mutate(mutation('delete', 1), NOW), deleted)
  const restored = await repository.mutate(mutation('restore', 2), new Date(NOW.getTime() + 60000))
  assert.equal(restored.type, 'restore')
  if (restored.type !== 'restore') throw new Error('Expected restore response')
  assert.equal(restored.entry.id, saved.entry.id)
  assert.equal(restored.entry.categoryId, saved.entry.categoryId)
  assert.equal(restored.entry.name, saved.entry.name)
  assert.equal(restored.entry.revision, 3)
  assert.deepEqual(restored.entry.quotation, saved.entry.quotation)
  assert.deepEqual(await repository.mutate(mutation('restore', 2), NOW), restored)
  assert.equal(database.count('quotation_board_trash'), 0)
  const meta = database.sqlite.prepare('SELECT entry_count, entry_bytes FROM quotation_board_meta').get()!
  assert.equal(meta.entry_count, 1)
  assert.equal(meta.entry_bytes, database.sqlite.prepare('SELECT json_bytes FROM quotation_board_entries').get()!.json_bytes)
})

test('entry revisions, epochs and operation IDs prevent stale deletion, recreation and replacement across devices', async (context) => {
  const database = new SqliteDatabase()
  context.after(() => database.sqlite.close())
  const repository = createD1BoardRepository(database)
  const input = command()
  await repository.save(input, NOW)
  const attempts = await Promise.allSettled([
    repository.mutate(mutation('delete', 1), NOW),
    repository.save({ ...input, mode: 'replace', expectedRevision: 1, operationId: 'competing-replace', name: 'Competing edit' }, NOW),
  ])
  assert.equal(attempts.filter((item) => item.status === 'fulfilled').length, 1)
  if ((await repository.list(NOW)).entries.length > 0) await repository.mutate(mutation('delete', 2), NOW)
  const deleted = (await repository.list(NOW)).trash![0]!
  for (const action of [
    () => repository.save(input, NOW),
    () => repository.save({ ...input, operationId: 'recreate' }, NOW),
    () => repository.save({ ...input, mode: 'replace' as const, expectedRevision: 1, operationId: 'stale-replace' }, NOW),
    () => repository.save({ ...command('entry-b'), operationId: `delete-entry-a-${deleted.revision - 1}` }, NOW),
    () => repository.mutate({ ...mutation('restore', deleted.revision), epoch: crypto.randomUUID() }, NOW),
    () => repository.mutate(mutation('restore', deleted.revision - 1), NOW),
  ]) await assert.rejects(action(), (error) => error instanceof D1BoardError && error.code === 'conflict')
  await repository.mutate(mutation('restore', deleted.revision), NOW)
  await assert.rejects(repository.mutate(mutation('delete', deleted.revision - 1), NOW), (error) => error instanceof D1BoardError && error.code === 'conflict')
  await assert.rejects(repository.save({ ...input, mode: 'replace', expectedRevision: 1, operationId: 'old-after-restore' }, NOW), (error) => error instanceof D1BoardError && error.code === 'conflict')
  assert.equal((await repository.list(NOW)).entries[0]!.revision, deleted.revision + 1)
})

test('mutation retries resolve lost commit responses and transaction failures preserve both board and trash', async (context) => {
  const database = new SqliteDatabase()
  context.after(() => database.sqlite.close())
  const repository = createD1BoardRepository(database)
  await repository.save(command(), NOW)
  const before = await repository.list(NOW)
  database.sqlite.exec("CREATE TRIGGER fail_trash BEFORE INSERT ON quotation_board_trash BEGIN SELECT RAISE(ABORT, 'Synthetic failure'); END")
  await assert.rejects(repository.mutate(mutation('delete', 1), NOW), (error) => error instanceof D1BoardError && error.code === 'storage')
  assert.deepEqual(await repository.list(NOW), before)
  assert.equal(database.count('quotation_board_deleted_ids'), 0)
  database.sqlite.exec('DROP TRIGGER fail_trash')
  database.interruptAfterCommit = true
  const deleted = await repository.mutate(mutation('delete', 1), NOW)
  assert.deepEqual(await repository.mutate(mutation('delete', 1), NOW), deleted)
  const trashed = await repository.list(NOW)
  database.sqlite.exec("CREATE TRIGGER fail_restore BEFORE INSERT ON quotation_board_entries BEGIN SELECT RAISE(ABORT, 'Synthetic failure'); END")
  await assert.rejects(repository.mutate(mutation('restore', 2), NOW), (error) => error instanceof D1BoardError && error.code === 'storage')
  assert.deepEqual(await repository.list(NOW), trashed)
  database.sqlite.exec('DROP TRIGGER fail_restore')
  database.interruptAfterCommit = true
  const restored = await repository.mutate(mutation('restore', 2), NOW)
  assert.deepEqual(await repository.mutate(mutation('restore', 2), NOW), restored)
  assert.equal(database.count('quotation_board_entries'), 1)
  assert.equal(database.count('quotation_board_trash'), 0)
})

test('expired trash disappears from reads and explicit writes prune snapshots while retaining only deleted IDs', async (context) => {
  const database = new SqliteDatabase()
  context.after(() => database.sqlite.close())
  const repository = createD1BoardRepository(database)
  const original = command()
  await repository.save(original, NOW)
  await repository.mutate(mutation('delete', 1), NOW)
  const expiry = new Date(NOW.getTime() + 30 * 86400000)
  assert.equal((await repository.list(new Date(expiry.getTime() - 1))).trash!.length, 1)
  assert.deepEqual((await repository.list(expiry)).trash, [])
  assert.equal(database.count('quotation_board_trash'), 1)
  await assert.rejects(repository.mutate(mutation('restore', 2), expiry), (error) => error instanceof D1BoardError && error.code === 'conflict')
  await repository.save(command('cleanup'), expiry)
  assert.equal(database.count('quotation_board_trash'), 0)
  assert.equal(database.count('quotation_board_deleted_ids'), 1)
  await assert.rejects(repository.save(original, expiry), (error) => error instanceof D1BoardError && error.code === 'conflict')
})

test('trash and active capacity failures preserve recoverable entries without eviction', async (context) => {
  const database = new SqliteDatabase()
  context.after(() => database.sqlite.close())
  const repository = createD1BoardRepository(database)
  for (let index = 0; index < 100; index++) {
    const id = `trash-${index}`
    await repository.save(command(id), NOW)
    await repository.mutate(mutation('delete', 1, id), NOW)
  }
  await repository.save(command(), NOW)
  await assert.rejects(repository.mutate(mutation('delete', 1), NOW), (error) => error instanceof D1BoardError && error.code === 'capacity')
  assert.equal(database.count('quotation_board_trash'), 100)
  assert.equal(database.count('quotation_board_entries'), 1)
  for (let index = 1; index < 100; index++) await repository.save(command(`active-${index}`), NOW)
  await assert.rejects(repository.mutate(mutation('restore', 2, 'trash-0'), NOW), (error) => error instanceof D1BoardError && error.code === 'capacity')
  assert.equal(database.count('quotation_board_trash'), 100)
  assert.equal(database.count('quotation_board_entries'), 100)
})

test('trash byte capacity never evicts unexpired full snapshots and the HTTP API applies the same origin guard', async (context) => {
  const database = new SqliteDatabase()
  context.after(() => database.sqlite.close())
  const repository = createD1BoardRepository(database)
  const large = command()
  large.quotation.rows = Array.from({ length: 95 }, () => ({ ...createRow(), concept: 'Synthetic bounded concept', detail: 'x'.repeat(1800) }))
  let reached = false
  for (let index = 0; index < 40; index++) {
    const id = `large-${index}`
    await repository.save({ ...large, entryId: id, operationId: `save-${id}` }, NOW)
    try { await repository.mutate(mutation('delete', 1, id), NOW) }
    catch (error) {
      assert.ok(error instanceof D1BoardError && error.code === 'capacity')
      reached = true
      assert.equal((await repository.detail(id)).entry.id, id)
      break
    }
  }
  assert.equal(reached, true)
  const totals = database.sqlite.prepare('SELECT COUNT(*) AS count, SUM(json_bytes) AS bytes FROM quotation_board_trash').get()!
  assert.ok(Number(totals.count) < 100)
  assert.ok(Number(totals.bytes) <= BOARD_MAX_BYTES)
  const badOrigin = await serveCloudflareQuotationBoard(request(mutation('delete', 1, 'large-0'), { Origin: 'https://other.example' }), database, { accessReviewed: true })
  assert.equal(badOrigin.status, 403)
  const invalid = await serveCloudflareQuotationBoard(request({ ...mutation('delete', 1), quotation: {} }), database, { accessReviewed: true })
  assert.equal(invalid.status, 400)
})

test('same-origin HTTP delete and restore dispatch narrow commands and preserve private no-store responses', async (context) => {
  const database = new SqliteDatabase()
  context.after(() => database.sqlite.close())
  assert.equal((await save(database, command())).status, 200)
  const perform = (value: BoardEntryMutationCommand) => serveCloudflareQuotationBoard(request(value), database, { accessReviewed: true }, { now: () => NOW })
  const deleted = await perform(mutation('delete', 1))
  assert.equal(deleted.status, 200)
  assert.equal(deleted.headers.get('cache-control'), 'private, no-store')
  assert.equal((await deleted.json() as { type: string }).type, 'delete')
  const listed = await serveCloudflareQuotationBoard(new Request(`${ORIGIN}/api/quotation-board`), database, { accessReviewed: true }, { now: () => NOW })
  const list = await listed.json() as { entries: unknown[]; trash: unknown[] }
  assert.equal(list.entries.length, 0)
  assert.equal(list.trash.length, 1)
  const restored = await perform(mutation('restore', 2))
  assert.equal(restored.status, 200)
  assert.equal((await restored.json() as { type: string }).type, 'restore')
  assert.equal((await perform({ ...mutation('delete', 3), epoch: crypto.randomUUID() })).status, 409)
})

function emptyTrashCommand(expectedRevision: number, operationId = 'empty-trash'): BoardEmptyTrashCommand {
  return { type: 'empty-trash', operationId, epoch: 'initial', expectedRevision }
}

test('emptying trash removes every snapshot while preserving active entries, categories, history and deleted identity markers', async (context) => {
  const database = new SqliteDatabase()
  context.after(() => database.sqlite.close())
  const repository = createD1BoardRepository(database)
  const active = { ...command('active'), newCategoryName: 'Synthetic retained category' }
  await repository.save(active, NOW)
  await repository.save({ ...active, mode: 'replace', expectedRevision: 1, operationId: 'replace-active', newCategoryName: undefined, categoryId: (await repository.list(NOW)).categories[0]!.id }, NOW)
  for (const id of ['discard-a', 'discard-b']) {
    await repository.save(command(id), NOW)
    await repository.mutate(mutation('delete', 1, id), NOW)
  }
  const before = await repository.list(NOW)
  const retained = await repository.detail(active.entryId)
  const history = database.sqlite.prepare('SELECT * FROM quotation_board_versions ORDER BY version_id').all()
  const markers = database.sqlite.prepare('SELECT * FROM quotation_board_deleted_ids ORDER BY id').all()
  const totals = database.sqlite.prepare('SELECT entry_count, category_count, entry_bytes, category_bytes FROM quotation_board_meta').get()
  assert.equal(before.trash!.length, 2)
  const result = await repository.emptyTrash(emptyTrashCommand(before.revision))
  assert.deepEqual(result, { type: 'empty-trash', epoch: before.epoch, operationId: 'empty-trash', revision: before.revision + 1 })
  assert.deepEqual(await repository.list(NOW), { ...before, revision: before.revision + 1, trash: [] })
  assert.deepEqual(await repository.detail(active.entryId), retained)
  assert.equal(database.count('quotation_board_trash'), 0)
  assert.deepEqual(database.sqlite.prepare('SELECT * FROM quotation_board_versions ORDER BY version_id').all(), history)
  assert.deepEqual(database.sqlite.prepare('SELECT * FROM quotation_board_deleted_ids ORDER BY id').all(), markers)
  assert.deepEqual(database.sqlite.prepare('SELECT entry_count, category_count, entry_bytes, category_bytes FROM quotation_board_meta').get(), totals)
  await assert.rejects(repository.mutate(mutation('restore', 2, 'discard-a'), NOW), (error) => error instanceof D1BoardError && error.code === 'conflict')
  await assert.rejects(repository.save(command('discard-b'), NOW), (error) => error instanceof D1BoardError && error.code === 'conflict')
})

test('emptying trash rejects a changed board revision or epoch without deleting recoverable entries', async (context) => {
  const database = new SqliteDatabase()
  context.after(() => database.sqlite.close())
  const repository = createD1BoardRepository(database)
  await repository.save(command(), NOW)
  await repository.mutate(mutation('delete', 1), NOW)
  const before = await repository.list(NOW)
  for (const input of [
    emptyTrashCommand(before.revision - 1),
    { ...emptyTrashCommand(before.revision), epoch: crypto.randomUUID() },
  ]) await assert.rejects(repository.emptyTrash(input), (error) => error instanceof D1BoardError && error.code === 'conflict')
  assert.deepEqual(await repository.list(NOW), before)
  await repository.save(command('independent-save'), NOW)
  const changed = await repository.list(NOW)
  await assert.rejects(repository.emptyTrash(emptyTrashCommand(before.revision)), (error) => error instanceof D1BoardError && error.code === 'conflict')
  assert.deepEqual(await repository.list(NOW), changed)
})

test('a restoration or new deletion between confirmation and the empty-trash transaction causes a conflict without partial clearing', async (context) => {
  for (const action of ['restore', 'delete'] as const) {
    const database = new SqliteDatabase()
    context.after(() => database.sqlite.close())
    const repository = createD1BoardRepository(database)
    await repository.save(command('discard'), NOW)
    await repository.mutate(mutation('delete', 1, 'discard'), NOW)
    await repository.save(command('active'), NOW)
    const selected = await repository.list(NOW)
    database.beforeWrite = () => repository.mutate(action === 'restore' ? mutation('restore', 2, 'discard') : mutation('delete', 1, 'active'), NOW)
    await assert.rejects(repository.emptyTrash(emptyTrashCommand(selected.revision)), (error) => error instanceof D1BoardError && error.code === 'conflict')
    const after = await repository.list(NOW)
    assert.equal(after.revision, selected.revision + 1)
    assert.equal(after.trash!.length, action === 'restore' ? 0 : 2)
    assert.equal(after.entries.length, action === 'restore' ? 2 : 0)
    if (action === 'delete') assert.deepEqual(after.trash!.map((entry) => entry.id).sort(), ['active', 'discard'])
  }
})

test('empty-trash exact retries do not advance the revision twice and stale retries cannot purge later deletions', async (context) => {
  const database = new SqliteDatabase()
  context.after(() => database.sqlite.close())
  const repository = createD1BoardRepository(database)
  await repository.save(command(), NOW)
  await repository.mutate(mutation('delete', 1), NOW)
  const input = emptyTrashCommand((await repository.list(NOW)).revision)
  const results = await Promise.all([repository.emptyTrash(input), repository.emptyTrash(input)])
  assert.deepEqual(results[0], results[1])
  assert.deepEqual(await repository.emptyTrash(input), results[0])
  assert.equal((await repository.list(NOW)).revision, input.expectedRevision + 1)
  await assert.rejects(repository.emptyTrash({ ...input, expectedRevision: input.expectedRevision + 1 }), (error) => error instanceof D1BoardError && error.code === 'conflict')
  await assert.rejects(repository.emptyTrash({ ...input, operationId: 'altered-empty-retry' }), (error) => error instanceof D1BoardError && error.code === 'conflict')
  await repository.save(command('later'), NOW)
  await repository.mutate(mutation('delete', 1, 'later'), NOW)
  const later = await repository.list(NOW)
  await assert.rejects(repository.emptyTrash(input), (error) => error instanceof D1BoardError && error.code === 'conflict')
  assert.deepEqual(await repository.list(NOW), later)
  assert.equal(database.count('quotation_board_trash'), 1)
})

test('empty-trash SQL failure rolls back the board revision and a lost committed response resolves through the exact operation token', async (context) => {
  const database = new SqliteDatabase()
  context.after(() => database.sqlite.close())
  const repository = createD1BoardRepository(database)
  await repository.save(command(), NOW)
  await repository.mutate(mutation('delete', 1), NOW)
  const before = await repository.list(NOW)
  const input = emptyTrashCommand(before.revision)
  const metadata = database.sqlite.prepare('SELECT * FROM quotation_board_meta').get()
  database.sqlite.exec("CREATE TRIGGER fail_empty_trash BEFORE DELETE ON quotation_board_trash BEGIN SELECT RAISE(ABORT, 'Synthetic failure'); END")
  await assert.rejects(repository.emptyTrash(input), (error) => error instanceof D1BoardError && error.code === 'storage')
  assert.deepEqual(await repository.list(NOW), before)
  assert.deepEqual(database.sqlite.prepare('SELECT * FROM quotation_board_meta').get(), metadata)
  database.sqlite.exec('DROP TRIGGER fail_empty_trash')
  database.interruptAfterCommit = true
  const emptied = await repository.emptyTrash(input)
  assert.deepEqual(await repository.emptyTrash(input), emptied)
  assert.equal(database.count('quotation_board_trash'), 0)
  assert.equal((await repository.list(NOW)).revision, before.revision + 1)
})

test('empty-trash HTTP commands enforce same origin, narrow validation, review gates and safe revision bounds', async (context) => {
  const database = new SqliteDatabase()
  context.after(() => database.sqlite.close())
  const repository = createD1BoardRepository(database)
  await repository.save(command(), NOW)
  await repository.mutate(mutation('delete', 1), NOW)
  const before = await repository.list(NOW)
  const input = emptyTrashCommand(before.revision)
  const perform = (value: unknown, headers: Record<string, string> = {}) => serveCloudflareQuotationBoard(request(value, headers), database, { accessReviewed: true })
  assert.equal((await perform(input, { Origin: 'https://other.example' })).status, 403)
  assert.equal((await perform(input, { 'Sec-Fetch-Site': 'cross-site' })).status, 403)
  assert.equal((await serveCloudflareQuotationBoard(request(input), database, { accessReviewed: false })).status, 404)
  for (const changes of [{ expectedRevision: -1 }, { expectedRevision: 1.5 }, { expectedRevision: undefined }, { entryId: 'unrelated-entry' }, { quotation: {} }, { operationId: '' }]) {
    assert.equal((await perform({ ...input, ...changes })).status, 400)
  }
  assert.deepEqual(await repository.list(NOW), before)
  const response = await perform(input)
  assert.equal(response.status, 200)
  assert.equal(response.headers.get('cache-control'), 'private, no-store')
  assert.deepEqual(await response.json(), { type: 'empty-trash', epoch: input.epoch, operationId: input.operationId, revision: input.expectedRevision + 1 })
  assert.equal((await perform(input)).status, 200)
  assert.equal((await perform({ ...input, operationId: 'stale-operation' })).status, 409)
  database.sqlite.exec(`UPDATE quotation_board_meta SET revision = ${Number.MAX_SAFE_INTEGER}`)
  assert.equal((await perform(emptyTrashCommand(Number.MAX_SAFE_INTEGER))).status, 413)
})
