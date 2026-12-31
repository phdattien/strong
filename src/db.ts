import { openDB } from 'idb'
import type { Exercise, Gym, Session } from './types'

type Store = 'gyms' | 'exercises' | 'sessions'

const dbp = openDB('strong', 1, {
  upgrade(db) {
    for (const name of ['gyms', 'exercises', 'sessions']) db.createObjectStore(name, { keyPath: 'id' })
    db.createObjectStore('meta')
  },
})

export const all = async <T>(store: Store) => (await dbp).getAll(store) as Promise<T[]>
export const put = async (store: Store, value: Gym | Exercise | Session) => void (await (await dbp).put(store, value))
export const del = async (store: Store, id: string) => (await dbp).delete(store, id)

export const getMeta = async <T>(key: string) => (await dbp).get('meta', key) as Promise<T | undefined>
export async function setMeta(key: string, value: unknown) {
  const db = await dbp
  if (value === undefined) await db.delete('meta', key)
  else await db.put('meta', value, key)
}

export async function putMany(store: Store, values: (Gym | Exercise | Session)[]) {
  const tx = (await dbp).transaction(store, 'readwrite')
  await Promise.all([...values.map((v) => tx.store.put(v)), tx.done])
}

export async function replaceAll(data: { gyms: Gym[]; exercises: Exercise[]; sessions: Session[] }) {
  const db = await dbp
  const tx = db.transaction(['gyms', 'exercises', 'sessions'], 'readwrite')
  const ops: Promise<unknown>[] = []
  for (const store of ['gyms', 'exercises', 'sessions'] as const) {
    const os = tx.objectStore(store)
    ops.push(os.clear())
    for (const v of data[store]) ops.push(os.put(v))
  }
  await Promise.all([...ops, tx.done])
}
