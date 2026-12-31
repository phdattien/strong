import { openDB } from 'idb'
import type { Exercise, Gym, Session } from './types'

const STORES = ['gyms', 'exercises', 'sessions'] as const
type Store = (typeof STORES)[number]

const dbp = openDB('strong', 1, {
  upgrade(db) {
    for (const name of STORES) db.createObjectStore(name, { keyPath: 'id' })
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

export async function replaceAll(data: { gyms: Gym[]; exercises: Exercise[]; sessions: Session[] }) {
  const tx = (await dbp).transaction(STORES, 'readwrite')
  const ops = STORES.flatMap((store) => {
    const os = tx.objectStore(store)
    return [os.clear(), ...data[store].map((v) => os.put(v))]
  })
  await Promise.all([...ops, tx.done])
}
