import Category from './Category'
import { photos } from '../../data/photos'

export default function Disinfection() {
  return <Category index={0} title="Дезинфекция" text="Квартиры, офисы, заведения и транспорт." photo={photos.hero} />
}
