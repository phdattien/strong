import { signal } from '@preact/signals'

const parse = () => {
  const [name = '', id] = location.hash.replace(/^#\/?/, '').split('/')
  return { name, id: id ? decodeURIComponent(id) : undefined }
}

export const route = signal(parse())
window.addEventListener('hashchange', () => {
  route.value = parse()
  window.scrollTo(0, 0)
})

export const go = (path: string) => {
  location.hash = path
}
