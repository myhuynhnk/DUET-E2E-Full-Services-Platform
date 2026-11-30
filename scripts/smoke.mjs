import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { readFile } from 'node:fs/promises'

const base = process.argv[2] ?? 'http://localhost:8080'
const video = await readFile(new URL('../backend/src/main/resources/sintel-trailer.mp4', import.meta.url))

function client() {
  let cookie = ''
  let config
  return async (path, data, expected = 200, extra = {}) => {
    const headers = new Headers(extra)
    if (cookie) headers.set('Cookie', cookie)
    if (config) headers.set(config.csrfHeader, config.csrfToken)
    const multipart = data instanceof FormData
    if (data && !multipart) headers.set('Content-Type', 'application/json')
    const response = await fetch(base + path, {
      method: data ? 'POST' : 'GET',
      headers,
      body: data ? (multipart ? data : JSON.stringify(data)) : undefined,
    })
    const session = response.headers.getSetCookie().find(value => value.startsWith('JSESSIONID='))
    if (session) cookie = session.split(';')[0]
    if (response.status !== expected) {
      assert.fail(path + ' → ' + response.status + ' ' + await response.text())
    }
    if (response.headers.get('content-type')?.includes('json')) {
      const json = await response.json()
      if (path === '/api/auth/config') config = json
      return json
    }
    return response
  }
}

const buyer = client()
const guest = client()
await buyer('/api/auth/config')
await buyer('/api/auth/me', undefined, 401)
const run = randomUUID()
await buyer('/api/auth/register', { name: 'Smoke owner', email: run + '@example.test', password: 'smoke-password' })
await buyer('/api/kiosks', { name: 'Smoke kiosk ' + run })
const product = new FormData()
product.set('name', 'Smoke product ' + run)
product.set('price', '25000')
product.set('stock', '2')
product.set('image', new Blob([Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/X2QAAAAASUVORK5CYII=',
  'base64'
)], { type: 'image/png' }), 'sample.png')
const { id: productId } = await buyer('/api/products', product)
const media = new FormData()
media.set('caption', 'Smoke video ' + run)
media.set('product', productId)
media.set('video', new Blob([video], { type: 'video/mp4' }), 'sample.mp4')
const { id: postId } = await buyer('/api/posts', media)
const feed = await buyer('/api/posts')
const post = feed.items.find(item => item.id === postId)
assert.equal(post.productId, productId)
const response = await buyer('/media/' + post.videoKey, undefined, 206, { Range: 'bytes=0-15' })
assert.equal((await response.arrayBuffer()).byteLength, 16)
const catalog = await buyer('/api/products')
const imageKey = catalog.find(item => item.id === productId).imageKey
assert.equal((await buyer('/media/' + imageKey)).headers.get('content-type'), 'image/png')

const request = { requestId: randomUUID(), paymentMethod: 'MOMO', lines: [{ productId, quantity: 2 }] }
const order = await buyer('/api/orders', request)
const replay = await buyer('/api/orders', request)
assert.deepEqual(order, replay)
assert.equal(order.total, 50000)
assert.equal(order.status, 'PENDING')
await buyer('/api/orders', { ...request, paymentMethod: 'QR' }, 409)
await buyer('/api/orders', { ...request, requestId: randomUUID() }, 409)
assert.equal((await buyer('/api/orders')).filter(item => item.id === order.id).length, 1)
const qr = await buyer('/api/orders/' + order.id + '/demo-qr')
assert.equal(qr.headers.get('content-type'), 'image/png')
assert.equal((await buyer('/api/orders/' + order.id + '/demo-confirm', {})).status, 'PAID')
await guest('/api/auth/config')
await guest('/api/auth/register', { name: 'Other', email: 'other-' + run + '@example.test', password: 'smoke-password' })
await guest('/api/orders/' + order.id, undefined, 404)
await buyer('/logout', {}, 204)
await buyer('/api/auth/me', undefined, 401)
console.log('PASS account, kiosk, media, feed, checkout, stock, demo payment and account isolation')
