import { WorkerEntrypoint } from 'cloudflare:workers'
import worker, { type CloudflareWorkerEnv } from './worker.ts'
import { createD1BoardRepository } from '../src/server/cloudflare-board-store.ts'
import { agreedQuoteSnapshot } from './quote-snapshot.ts'

export class OTQuoteReader extends WorkerEntrypoint<CloudflareWorkerEnv> {
  async readAgreedQuote(id: string, revision: number) {
    if (!this.env.QUOTATION_BOARD_DB || this.env.QUOTATION_BOARD_MODE !== 'shared' ||
        this.env.QUOTATION_BOARD_ACCESS_REVIEWED !== 'true' ||
        !/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(id) ||
        !Number.isSafeInteger(revision) || revision < 1) return null
    try {
      const detail = await createD1BoardRepository(this.env.QUOTATION_BOARD_DB).detail(id)
      return detail.entry.revision === revision ? agreedQuoteSnapshot(detail) : null
    } catch { return null }
  }
}
export default worker
