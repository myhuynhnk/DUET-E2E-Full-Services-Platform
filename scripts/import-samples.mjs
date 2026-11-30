// Opt-in local sample import. Uses the same authenticated endpoints as the web application.
import { randomUUID } from 'node:crypto'
import { readFile } from 'node:fs/promises'

const base = process.argv[2] || 'http://localhost:8080'
const files = await Promise.all(['coffee.mp4', 'coffee2.mp4', 'coffee3.mp4', 'band.mp4', 'coffee.jpg'].map(name => readFile(new URL('./sample-media/' + name, import.meta.url))))
const run = randomUUID().slice(0, 8)
const shops = [
  { name: 'An Nhiên Coffee', owner: 'An Nhiên', product: 'Cà phê hạt rang vừa', caption: 'Một buổi sáng pha cà phê thơm', price: 125000 },
  { name: 'Mộc Coffee', owner: 'Minh Mộc', product: 'Cà phê rang mộc', caption: 'Một góc pha cà phê tại nhà', price: 145000 },
  { name: 'Tiệm Hạt Nâu', owner: 'Hà Nâu', product: 'Cà phê hạt nguyên chất', caption: 'Thưởng thức cà phê và âm nhạc', price: 135000 },
]
function client() {
  let cookie = '', config
  return async (path, data) => {
    const headers = new Headers()
    if (cookie) headers.set('Cookie', cookie)
    if (config) headers.set(config.csrfHeader, config.csrfToken)
    if (data && !(data instanceof FormData)) headers.set('Content-Type', 'application/json')
    const response = await fetch(base + path, { method: data ? 'POST' : 'GET', headers, body: data ? data instanceof FormData ? data : JSON.stringify(data) : undefined })
    const session = response.headers.getSetCookie().find(value => value.startsWith('JSESSIONID='))
    if (session) cookie = session.split(';')[0]
    if (!response.ok) throw new Error(`${path}: ${response.status} ${await response.text()}`)
    const result = await response.json()
    if (path === '/api/auth/config') config = result
    return result
  }
}
for (const [index, shop] of shops.entries()) {
  const api = client()
  await api('/api/auth/config')
  await api('/api/auth/register', { name: shop.owner, email: `sample-${run}-${index}@example.test`, password: 'sample-local-2026' })
  await api('/api/kiosks', { name: shop.name })
  const product = new FormData()
  product.set('name', shop.product); product.set('price', String(shop.price)); product.set('stock', '30')
  product.set('description', 'Cà phê hạt rang dùng để pha tại nhà. Sản phẩm mẫu phục vụ trải nghiệm Duet.')
  product.set('image', new Blob([files[4]], { type: 'image/jpeg' }), 'coffee.jpg')
  const { id } = await api('/api/products', product)
  for (let i = 0; i < 3; i++) {
    const media = new FormData()
    media.set('caption', `${shop.caption} · ${i + 1}`)
    media.set('video', new Blob([files[(index + i) % 4]], { type: 'video/mp4' }), 'clip.mp4')
    media.set('product', id)
    await api('/api/posts', media)
  }
  console.log(`Imported ${shop.name}: 1 product, 3 posts`)
}
