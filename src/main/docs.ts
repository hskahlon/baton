import fs from 'node:fs'
import path from 'node:path'

const OFFICE_EXTS = new Set(['.docx', '.pptx', '.xlsx', '.odt', '.odp', '.ods', '.pdf'])

/** Extract readable text from office documents / PDFs, or read as plain text. */
export async function extractDocumentText(filePath: string, maxChars = 60_000): Promise<string> {
  const ext = path.extname(filePath).toLowerCase()
  if (OFFICE_EXTS.has(ext)) {
    const { parseOffice } = await import('officeparser')
    const ast = await parseOffice(filePath)
    const text = (await ast.to('text')).value
    return truncate(String(text), maxChars)
  }
  const stat = fs.statSync(filePath)
  if (stat.size > 5_000_000) throw new Error('File too large to attach as text (>5MB)')
  return truncate(fs.readFileSync(filePath, 'utf8'), maxChars)
}

function truncate(s: string, max: number): string {
  return s.length > max ? s.slice(0, max) + `\n…[truncated, ${s.length} chars total]` : s
}
