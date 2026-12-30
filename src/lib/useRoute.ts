import { useEffect, useState } from 'react'

const read = () => typeof location === 'undefined' ? '/' : location.pathname.replace(/\/+$/, '') || '/'
const listeners = new Set<() => void>()

export function navigate(to: string) {
  history.pushState({}, '', to)
  window.scrollTo(0, 0)
  listeners.forEach(listener => listener())
}

// Clean URLs (/about) without a router library: internal links use pushState
export function useRoute(initial?: string) {
  const [path, setPath] = useState(() => initial ?? read())
  useEffect(() => {
    const update = () => setPath(read())
    const onClick = (event: MouseEvent) => {
      const link = (event.target as HTMLElement).closest('a')
      if (!link || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || link.target === '_blank') return
      const href = link.getAttribute('href')
      if (!href || !href.startsWith('/') || href.startsWith('//') || href.includes('#')) return
      event.preventDefault()
      navigate(href)
    }
    listeners.add(update)
    window.addEventListener('popstate', update)
    document.addEventListener('click', onClick)
    return () => {
      listeners.delete(update)
      window.removeEventListener('popstate', update)
      document.removeEventListener('click', onClick)
    }
  }, [])
  return path
}
