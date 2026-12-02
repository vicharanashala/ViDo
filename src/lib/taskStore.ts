import { getAuthHeaders } from './apiHeaders';
import type { SampleTask } from '../data/sampleTasks';

// In-memory cache for offline/testing fallback
const memoryTaskCache = new Map<string, SampleTask[]>();

const getTasksStorageKey = (uid?: string): string =>
  `vido_tasks_${uid || 'anonymous'}`;

const readLocalTasks = (uid?: string): SampleTask[] | null => {
  try {
    const raw = localStorage.getItem(getTasksStorageKey(uid));
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as SampleTask[]) : null;
  } catch {
    return null;
  }
};

const writeLocalTasks = (uid: string | undefined, tasks: SampleTask[]): void => {
  if (uid) {
    memoryTaskCache.set(uid, tasks);
  }
  try {
    localStorage.setItem(getTasksStorageKey(uid), JSON.stringify(tasks));
  } catch {
    // ignore storage quota / unavailable errors
  }
};

const getCachedTasks = (uid?: string): SampleTask[] => {
  if (uid && memoryTaskCache.has(uid)) {
    return memoryTaskCache.get(uid)!;
  }
  return readLocalTasks(uid) ?? [];
};

export async function fetchUserTasks(uid?: string): Promise<SampleTask[]> {
  try {
    const headers = await getAuthHeaders(uid);
    const res = await fetch('/api/user/tasks', { headers });
    if (!res.ok) {
      throw new Error(`Failed to fetch tasks: ${res.statusText}`);
    }
    const data = await res.json();
    const tasks = Array.isArray(data) ? (data as SampleTask[]) : [];
    writeLocalTasks(uid, tasks);
    return tasks;
  } catch {
    return getCachedTasks(uid);
  }
}

export async function createUserTask(task: SampleTask, uid?: string): Promise<SampleTask> {
  try {
    const headers = await getAuthHeaders(uid);
    const res = await fetch('/api/user/tasks', {
      method: 'POST',
      headers,
      body: JSON.stringify(task),
    });
    if (!res.ok) {
      throw new Error(`Failed to create task: ${res.statusText}`);
    }
    const created = await res.json();
    const current = getCachedTasks(uid);
    writeLocalTasks(uid, [created, ...current.filter((t) => t.id !== created.id)]);
    return created;
  } catch {
    const current = getCachedTasks(uid);
    writeLocalTasks(uid, [task, ...current.filter((t) => t.id !== task.id)]);
    return task;
  }
}

export async function updateUserTask(
  taskId: string,
  updates: Partial<SampleTask>,
  uid?: string
): Promise<SampleTask> {
  try {
    const headers = await getAuthHeaders(uid);
    const res = await fetch(`/api/user/tasks/${taskId}`, {
      method: 'PATCH',
      headers,
      body: JSON.stringify(updates),
    });
    if (!res.ok) {
      throw new Error(`Failed to update task: ${res.statusText}`);
    }
    const updated = await res.json();
    const current = getCachedTasks(uid);
    writeLocalTasks(
      uid,
      current.map((t) => (t.id === taskId ? { ...t, ...updated } : t))
    );
    return updated;
  } catch {
    const current = getCachedTasks(uid);
    writeLocalTasks(
      uid,
      current.map((t) => (t.id === taskId ? { ...t, ...updates } : t))
    );
    return updates as SampleTask;
  }
}

export async function deleteUserTask(taskId: string, uid?: string): Promise<void> {
  try {
    const headers = await getAuthHeaders(uid);
    const res = await fetch(`/api/user/tasks/${taskId}`, {
      method: 'DELETE',
      headers,
    });
    if (!res.ok && res.status !== 404) {
      throw new Error(`Failed to delete task: ${res.statusText}`);
    }
  } catch {
    // offline / test
  }
  const current = getCachedTasks(uid);
  writeLocalTasks(
    uid,
    current.filter((t) => t.id !== taskId)
  );
}
