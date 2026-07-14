import { app } from 'electron'
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import type { Task } from '../../shared/types'
import { broadcast } from '../events'

function tasksFile(): string {
  return path.join(app.getPath('userData'), 'tasks.json')
}

export function listTasks(): Task[] {
  try {
    return JSON.parse(fs.readFileSync(tasksFile(), 'utf8')) as Task[]
  } catch {
    return []
  }
}

export function saveTasks(tasks: Task[]): void {
  fs.mkdirSync(path.dirname(tasksFile()), { recursive: true })
  fs.writeFileSync(tasksFile(), JSON.stringify(tasks, null, 2))
  broadcast({ type: 'tasks-updated', tasks })
}

export function addTask(title: string, description: string, workspace: string, modelId?: string): Task[] {
  const tasks = listTasks()
  tasks.push({
    id: crypto.randomBytes(4).toString('hex'),
    title,
    description,
    workspace,
    modelId,
    status: 'queued',
    createdAt: Date.now(),
    log: []
  })
  saveTasks(tasks)
  return tasks
}

export function deleteTask(id: string): Task[] {
  const tasks = listTasks().filter((t) => t.id !== id)
  saveTasks(tasks)
  return tasks
}

export function updateTask(id: string, patch: Partial<Task>): Task | undefined {
  const tasks = listTasks()
  const task = tasks.find((t) => t.id === id)
  if (task) {
    Object.assign(task, patch)
    saveTasks(tasks)
  }
  return task
}

export function appendTaskLog(id: string, line: string): void {
  const tasks = listTasks()
  const task = tasks.find((t) => t.id === id)
  if (task) {
    task.log.push(`[${new Date().toLocaleTimeString()}] ${line}`)
    if (task.log.length > 200) task.log.splice(0, task.log.length - 200)
    saveTasks(tasks)
  }
  broadcast({ type: 'task-log', taskId: id, line })
}
