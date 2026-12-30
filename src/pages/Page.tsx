import Navbar1 from '../components/Navbar1'
import Booking1 from '../components/Booking1'
import Services from '../components/Services'
import { photos, bg } from '../data/photos'
import { groups, cases, steps } from '../data/services'
import Footer1 from '../components/Footer1'

const perks = [['Гарантия на работу', 'Условия гарантии фиксируем до начала обработки.'], ['Выезд 24/7', 'Принимаем заявки в любое время суток.'], ['Обученные мастера', 'Работают в защите и со своим оборудованием.']]
const reasons = [['Подбираем средство под задачу', 'Учитываем тип вредителя, помещение, детей и животных.'], ['Приезжаем со своими средствами', 'Вам не нужно ничего покупать.'], ['Объясняем, что делать после', 'Когда проветрить, что мыть и когда возвращаться.'], ['Называем цену заранее', 'Стоимость согласуем до начала работы.']]
const faq = [['Как подготовиться к обработке?', 'Уберите продукты и посуду, освободите доступ к плинтусам. Мастер подскажет детали по телефону.'], ['Когда можно вернуться домой?', 'Зависит от средства и помещения. Точное время мастер назовёт перед работой.'], ['Нужно ли уезжать из дома?', 'Обычно на время обработки людей и животных просят выйти. Мастер заранее скажет, на сколько.'], ['Что делать с животными и аквариумом?', 'Предупредите о них при заявке: животных лучше вывести, а про аквариум мастер даст отдельные указания.'], ['Сколько стоит услуга?', 'Цена зависит от площади и вида вредителя. Оставьте заявку, и мы рассчитаем стоимость.']]
// Примеры: замените на настоящие отзывы клиентов
const reviews = ['Мастер приехал вовремя и всё подробно объяснил.', 'Понравилось, что цену назвали до начала работы.', 'Быстро оформили заявку и перезвонили.']

export default function PagePage() {
  return (
    <main id="main" tabIndex={-1} className="outline-none">
      <Navbar1 />
      <section className="photo text-white" style={bg(photos.hero)}>
        <div className="wrap pb-32 pt-16 md:pb-40 md:pt-24">
          <h1 className="max-w-2xl text-4xl leading-tight md:text-6xl">Защитим дом и бизнес от вредителей</h1>
          <p className="mt-5 max-w-md text-lg">Дезинфекция, дезинсекция и дератизация в Бишкеке.</p>
          <div className="mt-8 flex flex-wrap gap-3"><a href="#booking" className="btn">Вызвать мастера</a><a href="tel:+996700000000" className="btn btn-line !border-white">+996 700 000 000</a></div>
        </div>
      </section>
      <div className="wrap relative -mt-20"><div className="grid divide-y divide-[color:var(--line)] rounded-2xl bg-white text-center shadow-xl md:grid-cols-3 md:divide-x md:divide-y-0">
        {perks.map(([t, d]) => <div key={t} className="p-7"><h3 className="text-lg text-[color:var(--dark)]">{t}</h3><p className="mt-2 text-sm opacity-70">{d}</p></div>)}
      </div></div>
      <section id="about" className="sec grid items-center gap-10 md:grid-cols-2">
        <div className="photo h-80 rounded-3xl md:h-96" style={{ backgroundImage: `url(${photos.about}),linear-gradient(135deg,#2c6b47,#0f3321)` }} />
        <div><h2>Избавляем от вредителей и помогаем не допустить их снова</h2><p className="mt-5 opacity-70">Осматриваем помещение, находим очаги, проводим обработку и даём рекомендации по профилактике.</p><a href="#booking" className="btn mt-7">Заказать осмотр</a></div>
      </section>
      <section className="sec !pt-0"><h2 className="text-center">Когда мы можем помочь</h2>
        <ul className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{cases.slice(0, 3).map(c => <li key={c}><a href="#booking" className="card block h-full !p-4 font-semibold hover:border-[color:var(--accent)]">{c}</a></li>)}</ul>
        <details className="mt-3 text-center"><summary className="cursor-pointer font-semibold text-[color:var(--accent)]">Ещё ситуации</summary><ul className="mt-3 grid gap-3 text-left sm:grid-cols-3">{cases.slice(3).map(c => <li key={c}><a href="#booking" className="card block h-full !p-4 font-semibold">{c}</a></li>)}</ul></details>
      </section>
      <div className="bg-[var(--soft)]"><section id="services" className="sec">
        <h2 className="text-center">Наши услуги</h2>
        {groups.map(([title], i) => <Services key={title} index={i} limit={3} />)}
      </section></div>
      <section className="sec"><h2 className="text-center">Как мы работаем</h2>
        <ol className="mt-10 grid gap-5 md:grid-cols-4">{steps.map(([t, d], i) => <li key={t} className="card"><span className="text-3xl font-extrabold text-[color:var(--accent)]">{i + 1}</span><h3 className="mt-2">{t}</h3><p className="mt-2 text-sm opacity-70">{d}</p></li>)}</ol>
      </section>
      <section className="sec grid gap-10 md:grid-cols-2">
        <div className="photo min-h-[20rem] rounded-3xl" style={{ backgroundImage: `url(${photos.pests}),linear-gradient(135deg,#2c6b47,#0f3321)` }} />
        <div><h2>Почему выбирают нас</h2><div className="mt-6 grid gap-3">{reasons.map(([t, d], i) => <details key={t} name="why" open={i === 0} className="rounded-xl border border-[color:var(--line)] p-4 open:bg-[var(--accent)] open:text-white"><summary className="cursor-pointer font-bold">{t}</summary><p className="mt-2 text-sm">{d}</p></details>)}</div></div>
      </section>
      <div className="bg-[var(--soft)]"><section className="sec">
        <h2 className="text-center">Отзывы клиентов</h2>
        <div className="mt-10 grid gap-5 md:grid-cols-3">{reviews.map(text => <figure key={text} className="card"><blockquote>«{text}»</blockquote><figcaption className="mt-4 text-sm opacity-60">Пример отзыва</figcaption></figure>)}</div>
      </section></div>
      <Booking1 />
      <section id="faq" className="sec !max-w-3xl !pt-0"><h2 className="mb-8 text-center">Частые вопросы</h2><div className="grid gap-3">{faq.map(([q, a]) => <details key={q} className="card !p-4"><summary className="cursor-pointer font-bold">{q}</summary><p className="mt-3 text-sm opacity-70">{a}</p></details>)}</div></section>
      <Footer1 />
    </main>
  )
}
