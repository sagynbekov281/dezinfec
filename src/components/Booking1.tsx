import { useForm } from '../lib/useForm'
import { groups } from '../data/services'

export default function Booking1() {
  const { onSubmit, status } = useForm('booking')
  return (
    <section id="booking" className="sec !max-w-3xl">
      <h2 className="text-center">Заявка на выезд</h2>
      <p className="mb-8 mt-3 text-center opacity-70">Выберите услугу и удобное время.</p>
      <form onSubmit={onSubmit} className="grid gap-3 sm:grid-cols-2">
        <select className="field sm:col-span-2" name="service" aria-label="Услуга">{groups.flatMap(g => g[1]).map(([s]) => <option key={s}>{s}</option>)}</select>
        <input className="field" name="date" type="date" required aria-label="Дата" />
        <input className="field" name="time" type="time" required aria-label="Время" />
        <input className="field" name="name" required placeholder="Ваше имя" aria-label="Имя" />
        <input className="field" name="phone" type="tel" required placeholder="Телефон" aria-label="Телефон" />
        <input className="field sm:col-span-2" name="address" placeholder="Адрес" aria-label="Адрес" />
        <input className="hidden" name="_gotcha" />
        <button type="submit" disabled={status.state === 'sending'} className="btn sm:col-span-2">Отправить заявку</button>
        {status.message && <p role="status" className={status.state === 'error' ? 'text-red-600' : 'text-green-700'}>{status.message}</p>}
      </form>
    </section>
  )
}
