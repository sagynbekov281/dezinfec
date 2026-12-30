import { groups } from '../data/services'

export const paths = ['/dezinfekciya', '/vrediteli']

export default function Services({ index, limit }: { index: number; limit?: number }) {
  const [title, list] = groups[index]
  return (
    <div className="mt-10">
      <h3 className="mb-4 text-xl">{title}</h3>
      <div className="grid gap-3 sm:grid-cols-2 sm:gap-5 lg:grid-cols-3">
        {list.slice(0, limit).map(([t, d]) => <a key={t} href="#booking" className="card group flex flex-col border-t-4 border-t-[color:var(--accent)] transition hover:-translate-y-1 hover:shadow-lg"><h4 className="text-lg font-bold">{t}</h4><p className="mt-2 flex-1 text-sm opacity-70">{d}</p><span className="mt-4 text-sm font-semibold text-[color:var(--accent)] group-hover:underline">Заказать</span></a>)}
      </div>
      {limit && list.length > limit && <div className="mt-6 text-center"><a href={paths[index]} className="btn btn-line w-full !text-[color:var(--accent)] sm:w-auto">Смотреть все услуги ({list.length})</a></div>}
    </div>
  )
}
