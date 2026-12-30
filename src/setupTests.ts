// jsdom has no IntersectionObserver or scrollTo; the site and Framer Motion use them
class FakeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
}
globalThis.IntersectionObserver = FakeObserver as unknown as typeof IntersectionObserver
if (typeof window !== 'undefined') window.scrollTo = () => {}
