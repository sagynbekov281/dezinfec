import Navbar1 from '../../components/Navbar1'
import Services from '../../components/Services'
import Booking1 from '../../components/Booking1'
import Footer1 from '../../components/Footer1'
import { bg } from '../../data/photos'

export default function Category({ index, title, text, photo }: { index: number; title: string; text: string; photo: string }) {
  return (
    <main id="main" tabIndex={-1} className="outline-none">
      <Navbar1 />
      <section className="photo text-white" style={bg(photo)}><div className="wrap py-14 md:py-24"><h1 className="text-4xl md:text-5xl">{title}</h1><p className="mt-4 max-w-md">{text}</p></div></section>
      <div className="bg-[var(--soft)]"><section className="wrap pb-16"><Services index={index} /></section></div>
      <Booking1 />
      <Footer1 />
    </main>
  )
}
