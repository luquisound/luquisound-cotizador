import type { QuotationDocumentType } from './model.ts'

export const QUOTATION_DOCUMENT_TYPES = [
  { value: 'audio', label: 'Presupuesto de audio' },
  { value: 'soundproofing', label: 'Presupuesto de insonorización' },
  { value: 'general', label: 'Presupuesto' },
] as const satisfies readonly { value: QuotationDocumentType; label: string }[]

export function readQuotationDocumentType(value: unknown): QuotationDocumentType | undefined {
  return value === 'audio' || value === 'soundproofing' || value === 'general' ? value : undefined
}

export function getQuotationDocumentLines(documentType?: QuotationDocumentType): readonly string[] {
  if (documentType === 'soundproofing') return ['PRESUPUESTO', 'DE INSONORIZACIÓN']
  if (documentType === 'general') return ['PRESUPUESTO']
  return ['PRESUPUESTO', 'DE AUDIO']
}
