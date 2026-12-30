import Category from './Category'
import { photos } from '../../data/photos'

export default function Pests() {
  return <Category index={1} title="Насекомые и грызуны" text="Тараканы, клопы, клещи, грызуны и другие вредители." photo={photos.pests} />
}
