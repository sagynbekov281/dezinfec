export default function MobileBar() {
  return (
    <div className="fixed inset-x-0 bottom-0 z-30 flex gap-3 border-t border-[color:var(--line)] bg-white p-3 md:inset-x-auto md:bottom-4 md:right-4 md:border-0 md:bg-transparent" style={{ paddingBottom: 'max(.75rem, env(safe-area-inset-bottom))' }}>
      <a href="tel:+996700000000" className="btn flex-1 text-center md:hidden">Позвонить</a>
      <a href="https://wa.me/996700000000" target="_blank" rel="noreferrer" className="btn flex-1 text-center">WhatsApp</a>
    </div>
  )
}
