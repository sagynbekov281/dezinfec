import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import App from './App'
import { site } from './data/site'

describe('site', () => {
  for (const page of site.pages) {
    it(`renders ${page.path}`, () => {
      window.history.pushState({}, '', page.path)
      const { container, unmount } = render(<App />)
      expect(container.querySelector('main')).not.toBeNull()
      unmount()
    })
  }

  it('shows the 404 page for unknown paths', () => {
    window.history.pushState({}, '', '/does-not-exist')
    const { container, unmount } = render(<App />)
    expect(container.textContent).toContain('404')
    unmount()
  })
})
