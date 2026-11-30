import { useEffect, useRef, useState } from 'react'
import Hls from 'hls.js/light'

export function Live() {
  const video = useRef<HTMLVideoElement>(null)
  const [message, setMessage] = useState('Đang kết nối…')
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    const element = video.current!
    const url = '/live/duet/index.m3u8'
    const ready = () => setMessage('')
    const offline = () => setMessage('Chưa nhận được livestream. Bật OBS rồi thử lại.')
    element.addEventListener('loadedmetadata', ready)
    element.addEventListener('error', offline)
    let hls: Hls | undefined
    if (element.canPlayType('application/vnd.apple.mpegurl')) {
      element.src = url
    } else if (Hls.isSupported()) {
      hls = new Hls()
      hls.on(Hls.Events.ERROR, (_event, data) => { if (data.fatal) offline() })
      hls.loadSource(url)
      hls.attachMedia(element)
    } else {
      setMessage('Trình duyệt này chưa hỗ trợ phát HLS.')
    }
    return () => {
      hls?.destroy()
      element.removeEventListener('loadedmetadata', ready)
      element.removeEventListener('error', offline)
      element.removeAttribute('src')
      element.load()
    }
  }, [attempt])

  return <section className="panel"><h2>Livestream</h2>
    <video ref={video} controls playsInline />
    <p role="status">{message}</p>
    <button onClick={() => { setMessage('Đang kết nối…'); setAttempt(attempt + 1) }}>Kết nối lại</button>
  </section>
}
