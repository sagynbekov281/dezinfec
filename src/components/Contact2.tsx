import { useForm } from '../lib/useForm'

export default function Contact2() {
  const { onSubmit, status } = useForm('contact')
  return (
    <section className="sec grid md:grid-cols-2 gap-10"><div><h2 className="text-3xl font-semibold">Связаться с нами</h2><p className="mt-3 opacity-70">Ответим на вопросы и рассчитаем стоимость.</p><ul className="mt-6 grid gap-2 text-sm opacity-80"><li>info@example.kg</li><li>+996 700 000 000</li><li>Бишкек</li></ul></div><form onSubmit={onSubmit} className="grid gap-3"><input className="field" name="name" required placeholder="Ваше имя" aria-label="Name" /><input className="field" name="phone" type="tel" required placeholder="Телефон" aria-label="Телефон" /><textarea className="field h-28" name="message" required placeholder="Сообщение" aria-label="Message"></textarea><input className="hidden" name="_gotcha" /><button type="submit" disabled={status.state === 'sending'} className="btn">Отправить</button>{status.message ? <p role="status" className={status.state === 'error' ? 'mt-2 text-sm text-red-500' : 'mt-2 text-sm text-green-500'}>{status.message}</p> : null}</form></section>
  )
}
