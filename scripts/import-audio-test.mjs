import { readFile } from 'node:fs/promises'
import { randomUUID } from 'node:crypto'
const base = process.argv[2] || 'http://localhost:8080'
let cookie = '', config
async function call(path, data) {
  const headers = new Headers()
  if (cookie) headers.set('Cookie',cookie)
  if (config) headers.set(config.csrfHeader,config.csrfToken)
  if (data && !(data instanceof FormData)) headers.set('Content-Type','application/json')
  const response = await fetch(base + path, {method:data ? 'POST':'GET',headers,body:data ? data instanceof FormData ? data : JSON.stringify(data) : undefined})
  const session = response.headers.getSetCookie().find(value => value.startsWith('JSESSIONID=')); if (session) cookie = session.split(';')[0]
  if (!response.ok) throw new Error(path + ': ' + response.status + ' ' + await response.text())
  const value = await response.json(); if (path === '/api/auth/config') config = value; return value
}
await call('/api/auth/config')
await call('/api/auth/register',{name:'QA Audio',email:`audio-${randomUUID()}@example.test`,password:'test-password'})
const file = await readFile(process.argv[3] || new URL('../backend/src/main/resources/sintel-trailer.mp4',import.meta.url))
const post = new FormData(); post.set('caption','Kiểm thử audio: Sintel trailer © Blender Foundation | durian.blender.org · CC BY 3.0'); post.set('video',new Blob([file],{type:'video/mp4'}),'audio-test.mp4')
console.log('Audio test post:', (await call('/api/posts',post)).id)
