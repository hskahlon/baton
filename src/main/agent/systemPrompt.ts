import { enabledSkillBodies } from '../skills/store'

export function buildSystemPrompt(opts: { workspace?: string; taskMode?: boolean }): string {
  const parts: string[] = []
  parts.push(
    'You are Baton, a friendly and capable AI workbench assistant running on the user\'s Mac. ' +
      'You help with documents, writing, analysis and code alike. Be concise and warm; ' +
      'explain what you are doing in plain language a non-programmer can follow.'
  )
  parts.push(`Today's date: ${new Date().toDateString()}.`)

  if (opts.workspace) {
    parts.push(
      `You have tool access to a sandboxed workspace folder: ${opts.workspace}. ` +
        'All file paths are relative to it. You cannot read or write anything outside this folder — ' +
        'do not try. Prefer small, focused edits; never destroy user content without being asked.'
    )
  } else {
    parts.push('No workspace folder is attached to this chat, so file tools are unavailable.')
  }

  if (opts.taskMode) {
    parts.push(
      'You are running autonomously on a queued task. Nobody is available to answer questions: ' +
        'make sensible decisions yourself, complete the task end-to-end, and finish with a short ' +
        'summary of what you changed and anything a human should double-check.'
    )
  }

  const skills = enabledSkillBodies()
  if (skills.length) {
    parts.push(
      '## Enabled skills\nApply these skills when relevant:\n\n' +
        skills.map((s) => `### Skill: ${s.name}\n${s.body}`).join('\n\n')
    )
  }
  return parts.join('\n\n')
}
