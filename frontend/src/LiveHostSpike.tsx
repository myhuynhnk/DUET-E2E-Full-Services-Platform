import { useEffect, useRef, useState } from 'react'
import type { Account, Config } from './api'

type Props = { account: Account; config: Config }
type LiveSession = { sessionId: string; state: string; whipEndpoint: string }
class LiveApiError extends Error { constructor(public status: number, message: string) { super(message) } }

function sessionPath(value: string, sessionId: string, synthetic: boolean) {
  const parsed = new URL(value, window.location.origin)
  if (parsed.origin !== window.location.origin || parsed.search || parsed.hash) throw new Error('LIVE endpoint must be same-origin without query or fragment.')
  const base = '/api/live/sessions/' + encodeURIComponent(sessionId)
  const valid = synthetic ? new RegExp('^' + base.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '/whip/[^/]+$').test(parsed.pathname) : parsed.pathname === base + '/whip'
  if (!valid) throw new Error('LIVE endpoint does not match the current session.')
  return parsed.pathname
}

export function LiveHostSpike({ account, config }: Props) {
  const video = useRef<HTMLVideoElement>(null)
  const stream = useRef<MediaStream | undefined>(undefined)
  const peer = useRef<RTCPeerConnection | undefined>(undefined)
  const session = useRef<LiveSession | undefined>(undefined)
  const syntheticLocation = useRef<string | undefined>(undefined)
  const createRequestId = useRef<string>(sessionStorage.getItem('duet-live-create-id') || crypto.randomUUID())
  const startInFlight = useRef(false)
  const endInFlight = useRef(false)
  const heartbeatTimer = useRef<number | undefined>(undefined)
  const disposed = useRef(false)
  const [status, setStatus] = useState('Camera/microphone is off.')
  const [error, setError] = useState('')
  const [starting, setStarting] = useState(false)
  const [ending, setEnding] = useState(false)
  const [unknownSession, setUnknownSession] = useState(false)

  function stopCapture() {
    stream.current?.getTracks().forEach(track => track.stop())
    stream.current = undefined
    peer.current?.close()
    peer.current = undefined
    if (heartbeatTimer.current !== undefined) window.clearInterval(heartbeatTimer.current)
    heartbeatTimer.current = undefined
    if (video.current) video.current.srcObject = null
  }

  async function request(path: string, method: string, body?: object | string, contentType?: string, extraHeaders: Record<string, string> = {}) {
    const headers = new Headers({ [config.csrfHeader]: config.csrfToken })
    Object.entries(extraHeaders).forEach(([key, value]) => headers.set(key, value))
    if (contentType) headers.set('Content-Type', contentType)
    else if (body !== undefined) headers.set('Content-Type', 'application/json')
    const response = await fetch(path, { method, headers, redirect: 'error', body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body) })
    if (!response.ok) throw new LiveApiError(response.status, 'LIVE session API unavailable (' + response.status + ').')
    return response
  }

  async function waitForIce(pc: RTCPeerConnection) {
    if (pc.iceGatheringState === 'complete') return
    await new Promise<void>((resolve, reject) => {
      const done = () => { if (pc.iceGatheringState === 'complete') { pc.removeEventListener('icegatheringstatechange', done); resolve() } }
      pc.addEventListener('icegatheringstatechange', done)
      window.setTimeout(() => { pc.removeEventListener('icegatheringstatechange', done); reject(new Error('ICE gathering timeout; WHIP offer was not sent.')) }, 3000)
    })
  }

  async function cleanupServer(currentSession: LiveSession | undefined, location: string | undefined, canContinue = () => true) {
    if (!currentSession) return false
    if (!canContinue()) return false
    if (location) {
      try { await request(sessionPath(location, currentSession.sessionId, true), 'DELETE') } catch (cause) {
        if (!(cause instanceof LiveApiError && (cause.status === 404 || cause.status === 410))) { /* continue to server end */ }
      }
    }
    if (!canContinue()) return false
    try { await request('/api/live/sessions/' + encodeURIComponent(currentSession.sessionId) + '/end', 'POST', {}) } catch (cause) {
      if (!(cause instanceof LiveApiError && (cause.status === 404 || cause.status === 410))) { /* still verify status */ }
    }
    if (!canContinue()) return false
    try {
      const response = await request('/api/live/sessions/' + encodeURIComponent(currentSession.sessionId), 'GET')
      const result = await response.json() as { state?: string }
      return result.state === 'ENDED'
    } catch {
      return false
    }
  }

  async function startCapture() {
    if (startInFlight.current || endInFlight.current) return
    startInFlight.current = true
    setStarting(true)
    setError('')
    if (!navigator.mediaDevices?.getUserMedia) { setError('Browser does not support camera/microphone.'); startInFlight.current = false; setStarting(false); return }
    let next: MediaStream | undefined
    let createAttempted = false
    try {
      next = await navigator.mediaDevices.getUserMedia({ video: true, audio: true })
      if (disposed.current) { next.getTracks().forEach(track => track.stop()); return }
      const active = next
      stream.current = active
      if (video.current) {
        video.current.srcObject = active
        await video.current.play().catch(() => undefined)
        if (disposed.current) { active.getTracks().forEach(track => track.stop()); return }
      }
      createAttempted = true
      sessionStorage.setItem('duet-live-create-id', createRequestId.current)
      const sessionResponse = await request('/api/live/sessions', 'POST', {}, undefined, { 'Idempotency-Key': createRequestId.current })
      if (disposed.current) { active.getTracks().forEach(track => track.stop()); return }
      const created = await sessionResponse.json() as LiveSession
      if (disposed.current) { active.getTracks().forEach(track => track.stop()); return }
      if (!created.sessionId || !created.whipEndpoint) throw new Error('LIVE session response is incomplete.')
      sessionPath(created.whipEndpoint, created.sessionId, false)
      session.current = created
      setUnknownSession(false)
      const connection = new RTCPeerConnection()
      peer.current = connection
      active.getTracks().forEach(track => connection.addTrack(track, active))
      const offer = await connection.createOffer()
      if (disposed.current) { active.getTracks().forEach(track => track.stop()); return }
      await connection.setLocalDescription(offer)
      if (disposed.current) { active.getTracks().forEach(track => track.stop()); return }
      await waitForIce(connection)
      if (disposed.current) { active.getTracks().forEach(track => track.stop()); return }
      const whipResponse = await request(sessionPath(created.whipEndpoint, created.sessionId, false), 'POST', connection.localDescription?.sdp || '', 'application/sdp')
      if (disposed.current) { active.getTracks().forEach(track => track.stop()); return }
      const answer = await whipResponse.text()
      if (disposed.current) { active.getTracks().forEach(track => track.stop()); return }
      const location = whipResponse.headers.get('Location')
      if (!location) throw new Error('WHIP response missing synthetic Location.')
      syntheticLocation.current = sessionPath(location, created.sessionId, true)
      await connection.setRemoteDescription({ type: 'answer', sdp: answer })
      if (disposed.current) { active.getTracks().forEach(track => track.stop()); return }
      heartbeatTimer.current = window.setInterval(() => { if (session.current) void request('/api/live/sessions/' + session.current.sessionId + '/heartbeat', 'POST', {}).catch(() => undefined) }, 30000)
      setStatus('WHIP setup requested; WebRTC negotiated codec: NOT VERIFIED.')
    } catch (cause) {
      if (disposed.current) { next?.getTracks().forEach(track => track.stop()); return }
      const originalError = cause instanceof Error ? cause.message : 'Camera/microphone setup failed.'
      const knownSession = session.current
      const cleaned = await cleanupServer(knownSession, syntheticLocation.current, () => !disposed.current)
      if (disposed.current) { stopCapture(); return }
      stopCapture()
      if (knownSession && cleaned) { session.current = undefined; syntheticLocation.current = undefined }
      if (createAttempted && !knownSession) setUnknownSession(true)
      setError(originalError)
      setStatus(createAttempted && !knownSession ? 'Session outcome UNKNOWN; server reconciliation is required.' : knownSession && !cleaned ? 'Setup failed; server cleanup pending. Retry end.' : 'Preview did not start.')
    } finally {
      startInFlight.current = false
      if (!disposed.current) setStarting(false)
    }
  }

  async function endSession() {
    if (endInFlight.current || startInFlight.current) return
    endInFlight.current = true
    setEnding(true)
    setError('')
    const cleaned = await cleanupServer(session.current, syntheticLocation.current)
    stopCapture()
    if (!cleaned) {
      setError('Server cleanup is incomplete; the session reference is retained for retry.')
      setStatus('ENDING/ERROR: local publisher stopped; server end is unconfirmed.')
    } else {
      session.current = undefined
      syntheticLocation.current = undefined
      createRequestId.current = crypto.randomUUID()
      sessionStorage.removeItem('duet-live-create-id')
      setUnknownSession(false)
      setStatus('Host session ended after GET confirmed ENDED.')
    }
    endInFlight.current = false
    setEnding(false)
  }

  useEffect(() => {
    disposed.current = false
    return () => { disposed.current = true; stopCapture() }
  }, [])

  return <section className="panel" aria-label="LIVE host spike">
    <h2>LIVE host spike</h2>
    <p>Host: @{account.displayName}. Dev-only source spike; session API and gateway are proposed/unverified.</p>
    <video ref={video} autoPlay muted playsInline controls />
    <p role="status">{status}</p>
    <small>WebRTC negotiated codec: NOT VERIFIED.</small>
    {error && <p className="error" role="alert">{error}</p>}
    {unknownSession ? <button disabled={starting || ending} onClick={() => void startCapture()}>{starting ? 'Reconciling…' : 'Retry session reconciliation'}</button> : !stream.current && !session.current ? <button disabled={starting || ending} onClick={() => void startCapture()}>{starting ? 'Starting…' : 'Start camera/microphone'}</button> : <button disabled={starting || ending} onClick={() => void endSession()}>{ending ? 'Ending…' : 'End host session / retry cleanup'}</button>}
  </section>
}
