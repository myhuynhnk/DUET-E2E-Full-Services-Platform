import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
const base = process.argv[2] || 'http://localhost:8080', suffix = randomUUID(), password = 'test-password'
function client() {
  let cookie = '', config
  return async (path, data, expected=200) => {
    const headers = new Headers(); if (cookie) headers.set('Cookie',cookie); if (config) headers.set(config.csrfHeader,config.csrfToken)
    if (data && !(data instanceof FormData)) headers.set('Content-Type','application/json')
    const res = await fetch(base+path,{method:data?'POST':'GET',headers,body:data ? data instanceof FormData ? data : JSON.stringify(data) : undefined})
    const session=res.headers.getSetCookie().find(x=>x.startsWith('JSESSIONID=')); if (session) cookie=session.split(';')[0]
    const result = res.status === 204 ? null : await res.json(); assert.equal(res.status,expected,JSON.stringify(result)); if(path==='/api/auth/config') config=result; return result
  }
}
const owner=client(), a=client(), secondBrowser=client(), b=client(), guest=client()
async function register(c,name) { await c('/api/auth/config'); await c('/api/auth/register',{name,email:`${name}-${suffix}@example.test`,password}) }
await register(owner,'cart-seller'); await owner('/api/kiosks',{name:'Cart test '+suffix})
const form=new FormData(); form.set('name','Cart product '+suffix); form.set('price','1234'); form.set('stock','5')
const product=(await owner('/api/products',form)).id
await register(a,'cart-a'); await register(b,'cart-b'); await guest('/api/auth/config'); await guest('/api/cart',undefined,401)
assert.equal((await a('/api/cart/item',{productId:product,quantity:2}))[0].quantity,2)
assert.deepEqual(await b('/api/cart'),[])
await secondBrowser('/api/auth/config'); await secondBrowser('/api/auth/login',{email:`cart-a-${suffix}@example.test`,password})
assert.equal((await secondBrowser('/api/cart'))[0].quantity,2)
await a('/api/cart/item',{productId:product,quantity:3}); assert.equal((await secondBrowser('/api/cart'))[0].quantity,3)
await secondBrowser('/api/cart/item',{productId:product,quantity:0}); assert.deepEqual(await a('/api/cart'),[])
await a('/api/cart/item',{productId:product,quantity:2})
await a('/api/orders',{requestId:randomUUID(),paymentMethod:'QR',lines:[{productId:product,quantity:2,expectedPrice:1234}]})
assert.deepEqual(await secondBrowser('/api/cart'),[]); assert.deepEqual(await b('/api/cart'),[])
console.log('PASS guest authorization, account isolation, two sessions, quantity, remove and checkout')
