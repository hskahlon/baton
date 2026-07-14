import { app } from 'electron'
import fs from 'node:fs'
import path from 'node:path'
import type { SkillInfo } from '../../shared/types'
import { getSettings, updateSettings } from '../settings'

// Skills are plain markdown files with a tiny frontmatter block. Enabled
// skills are injected into the system prompt. Users can drop their own
// .md files into the skills folder.

export function skillsDir(): string {
  const d = path.join(app.getPath('userData'), 'skills')
  fs.mkdirSync(d, { recursive: true })
  return d
}

export function seedSkills(bundledDir: string): void {
  const d = skillsDir()
  if (fs.readdirSync(d).some((f) => f.endsWith('.md'))) return
  if (!fs.existsSync(bundledDir)) return
  for (const f of fs.readdirSync(bundledDir)) {
    if (f.endsWith('.md')) fs.copyFileSync(path.join(bundledDir, f), path.join(d, f))
  }
}

interface ParsedSkill {
  name: string
  description: string
  body: string
  file: string
}

function parseSkill(filePath: string): ParsedSkill {
  const raw = fs.readFileSync(filePath, 'utf8')
  const base = path.basename(filePath, '.md')
  const fm = raw.match(/^---\n([\s\S]*?)\n---\n?/)
  let name = base
  let description = ''
  let body = raw
  if (fm) {
    body = raw.slice(fm[0].length)
    for (const line of fm[1].split('\n')) {
      const m = line.match(/^(\w+):\s*(.*)$/)
      if (m?.[1] === 'name') name = m[2].trim()
      if (m?.[1] === 'description') description = m[2].trim()
    }
  }
  return { name, description, body: body.trim(), file: filePath }
}

export function listSkills(): SkillInfo[] {
  const enabledMap = getSettings().skillsEnabled
  return fs
    .readdirSync(skillsDir())
    .filter((f) => f.endsWith('.md'))
    .map((f) => {
      const s = parseSkill(path.join(skillsDir(), f))
      return {
        name: s.name,
        description: s.description,
        enabled: enabledMap[s.name] ?? true,
        file: s.file
      }
    })
    .sort((a, b) => a.name.localeCompare(b.name))
}

export function toggleSkill(name: string, enabled: boolean): SkillInfo[] {
  const map = { ...getSettings().skillsEnabled, [name]: enabled }
  updateSettings({ skillsEnabled: map })
  return listSkills()
}

export function enabledSkillBodies(): { name: string; body: string }[] {
  const enabledMap = getSettings().skillsEnabled
  return fs
    .readdirSync(skillsDir())
    .filter((f) => f.endsWith('.md'))
    .map((f) => parseSkill(path.join(skillsDir(), f)))
    .filter((s) => enabledMap[s.name] ?? true)
    .map((s) => ({ name: s.name, body: s.body }))
}
