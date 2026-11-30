import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { execFileSync } from 'node:child_process'

const base = process.argv[2] || 'http://localhost:8080'
function client() {
  let cookie = '', config
  return async (path, data, expected = 200) => {
    const headers = new Headers()
    if (cookie) headers.set('Cookie', cookie)
    if (config) headers.set(config.csrfHeader, config.csrfToken)
    if (data && !(data instanceof FormData)) headers.set('Content-Type','application/json')
    const res = await fetch(base + path, { method: data ? 'POST' : 'GET', headers, body: data ? data instanceof FormData ? data : JSON.stringify(data) : undefined })
    const session = res.headers.getSetCookie().find(value => value.startsWith('JSESSIONID=')); if (session) cookie = session.split(';')[0]
    const body = await res.json().catch(() => ({}))
    assert.equal(res.status, expected, `${path}: ${JSON.stringify(body)}`)
    if (path === '/api/auth/config') config = body
    return body
  }
}
const suffix = randomUUID()
async function user(name) { const c = client(); await c('/api/auth/config'); await c('/api/auth/register', { name, email: `${name}-${suffix}@example.test`, password: 'test-password' }); return c }
const seller = await user('seller'), a = await user('buyer-a'), b = await user('buyer-b')
await seller('/api/kiosks',{ name: 'Reservation regression ' + suffix })
const form = new FormData(); form.set('name','Last item ' + suffix); form.set('price','1000'); form.set('stock','1')
const product = (await seller('/api/products', form)).id
const request = () => ({ requestId: randomUUID(), paymentMethod:'QR', lines:[{productId:product,quantity:1,expectedPrice:1000}] })
const x = request(), y = request()
const results = await Promise.allSettled([a('/api/orders',x), b('/api/orders',y)])
assert.equal(results.filter(r => r.status === 'fulfilled').length, 1, 'exactly one buyer gets the last item')
const winner = results[0].status === 'fulfilled' ? a : b, winnerRequest = results[0].status === 'fulfilled' ? x : y
const order = results.find(r => r.status === 'fulfilled').value
assert.equal((await winner('/api/orders',winnerRequest)).id, order.id)
assert.equal((await winner('/api/orders/' + order.id + '/cancel',{})).status, 'CANCELLED')
assert.equal((await winner('/api/orders/' + order.id + '/cancel',{})).status, 'CANCELLED')
await winner('/api/orders/' + order.id + '/demo-confirm',{},409)
assert.equal((await seller('/api/products')).find(p => p.id === product).stock, 1)
const expiring = await a('/api/orders',request())
// Only the order created by this test is moved into the past; the normal scheduler performs expiry.
execFileSync('docker',['compose','exec','-T','db','psql','-U','duet','-d','duet','-c',`UPDATE orders SET expires_at=now()-interval '1 second' WHERE id='${expiring.id}'`], {stdio:'ignore'})
await a('/api/orders/' + expiring.id + '/demo-confirm',{},409)
let expired
for (let i=0; i<45; i++) { expired = (await a('/api/orders/' + expiring.id)).order; if (expired.status === 'EXPIRED') break; await new Promise(resolve => setTimeout(resolve,1000)) }
assert.equal(expired.status,'EXPIRED')
assert.equal((await a('/api/orders/' + expiring.id + '/cancel',{})).status,'EXPIRED')
assert.equal((await seller('/api/products')).find(p => p.id === product).stock, 1)
const paid = await b('/api/orders',request())
assert.equal((await b('/api/orders/' + paid.id + '/demo-confirm',{})).status,'PAID')
await b('/api/orders/' + paid.id + '/cancel',{},409)
console.log('PASS last item concurrency, idempotency, cancel, expiry, stock release and state guards')
