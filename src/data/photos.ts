// Временные бесплатные фото с Unsplash. Свои можно положить в public/img и указать здесь '/img/имя.jpg'
const u = (id: string) => `https://images.unsplash.com/photo-${id}?fm=jpg&q=70&w=1400&auto=format&fit=crop`
export const photos = {
  hero: u('1742483359033-13315b247c74'),
  about: u('1763026227930-ec2c91d4e7f2'),
  pests: u('1610951720081-dd190b210ba9'),
}
export const bg = (url: string) => ({ backgroundImage: `linear-gradient(90deg,#0b2417d9,#0b241740),url(${url}),linear-gradient(135deg,#2c6b47,#0f3321)` })
