import { useRef, useState } from 'react'
import { groups } from '../data/services'

export const paths = ['/dezinfekciya', '/vrediteli']

export default function Services({ index, limit }: { index: number; limit?: number }) {
  const [title, list] = groups[index]
  const dialog = useRef<HTMLDialogElement>(null)
  const [service, setService] = useState('')
  const order = (name: string) => { setService(name); dialog.current?.showModal() }
  const toForm = () => {
    dialog.current?.close()
    const select = document.querySelector<HTMLSelectElement>('select[name=service]')
    if (select) select.value = service
  }
  return (
    <div className="mt-10">
      <h3 className="mb-4 text-xl">{title}</h3>
      <div className="grid gap-3 sm:grid-cols-2 sm:gap-5 lg:grid-cols-3">
        {list.slice(0, limit).map(([t, d]) => <button type="button" key={t} onClick={() => order(t)} className="card group flex flex-col border-t-4 border-t-[color:var(--accent)] text-left transition hover:-translate-y-1 hover:shadow-lg"><h4 className="text-lg font-bold">{t}</h4><p className="mt-2 flex-1 text-sm opacity-70">{d}</p><span className="mt-4 text-sm font-semibold text-[color:var(--accent)] group-hover:underline">Заказать</span></button>)}
      </div>
      {limit && list.length > limit && <div className="mt-6 text-center"><a href={paths[index]} className="btn btn-line w-full !text-[color:var(--accent)] sm:w-auto">Смотреть все услуги ({list.length})</a></div>}
      <dialog ref={dialog} className="w-[min(22rem,calc(100%-2rem))] rounded-2xl p-6 text-center backdrop:bg-black/60">
        <p className="mb-5 text-lg font-bold">{service}</p>
        <div className="grid gap-3">
          <a href={`https://wa.me/996700000000?text=${encodeURIComponent('Здравствуйте! Хочу заказать: ' + service)}`} target="_blank" rel="noreferrer" className="btn">Написать в WhatsApp</a>
          <a href="#booking" onClick={toForm} className="btn btn-line !text-[color:var(--accent)]">Заполнить заявку</a>
          <button type="button" onClick={() => dialog.current?.close()} className="py-1 text-sm opacity-60">Закрыть</button>
        </div>
      </dialog>
    </div>
  )
}