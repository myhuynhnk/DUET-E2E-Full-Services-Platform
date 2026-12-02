import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { api, ApiError, vnd, type Account, type CommentPage, type Config, type Feed, type InteractionState, type Method, type Order, type OrderDetail, type Post, type PostComment, type Product } from './api'
import { AuthForm, CreatorForms } from './Forms'
import { Icon } from './Icons'
import './style.css'

const Live = lazy(() => import('./Live').then(module => ({ default: module.Live })))

const navigation = ['Video', 'Live', 'Chá»£', 'ÄÄƒng bÃ i', 'Giá» hÃ ng', 'ÄÆ¡n hÃ ng'] as const
type Section = typeof navigation[number]
type CartItem = { productId: string; quantity: number; unitPrice: number }
function guestCart(): Record<string, number> {
  try { const saved = JSON.parse(localStorage.getItem('duet-guest-cart') || '{}'); return Object.fromEntries(Object.entries(saved).filter(([id, n]) => /^[0-9a-f-]{36}$/.test(id) && Number.isInteger(n) && Number(n) > 0 && Number(n) <= 99).map(([id,n]) => [id, Number(n)])) } catch { return {} }
}
function guestPrices(): Record<string, number> { try { return JSON.parse(localStorage.getItem('duet-guest-prices') || '{}') } catch { return {} } }

function FeedVideo({ src }: { src: string }) {
  const ref = useRef<HTMLVideoElement>(null)
  const [muted, setMuted] = useState(true)
  const [playError, setPlayError] = useState(false)
  useEffect(() => {
    const video = ref.current
    if (!video) return
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) void video.play().catch(() => setPlayError(true))
      else video.pause()
    }, { threshold: 0.65 })
    observer.observe(video)
    return () => observer.disconnect()
  }, [])
  return <><video ref={ref} src={src} controls playsInline muted={muted} preload="metadata" loop onVolumeChange={event => setMuted(event.currentTarget.muted)} onPlay={() => setPlayError(false)} />
    <button className="sound-toggle" aria-label={muted ? 'Báº­t Ã¢m thanh' : 'Táº¯t Ã¢m thanh'} onClick={() => { const video = ref.current; if (!video) return; video.muted = !video.muted; if (!video.muted && video.volume === 0) video.volume = 1; setMuted(video.muted); if (video.paused) void video.play().catch(() => setPlayError(true)) }}>{muted ? 'ðŸ”‡ Báº­t tiáº¿ng' : 'ðŸ”Š Táº¯t tiáº¿ng'}</button>
    {playError && <button className="play-retry" onClick={() => { void ref.current?.play().catch(() => setPlayError(true)) }}>â–¶ PhÃ¡t video</button>}</>
}

function App() {
  const [section, go] = useState<Section>(() => new URLSearchParams(location.search).has('auth_error') ? 'ÄÄƒng bÃ i' : 'Video')
  const [config, setConfig] = useState<Config>()
  const [account, setAccount] = useState<Account>()
  const [identityReady, setIdentityReady] = useState(false)
  const [sessionError, setSessionError] = useState('')
  const [sessionVerified, setSessionVerified] = useState(true)
  const [feed, setFeed] = useState<Feed>({ items: [], hasMore: false })
  const [detailLoading, setDetailLoading] = useState(false)
  const [detailError, setDetailError] = useState('')
  const [interactions, setInteractions] = useState<Record<string, InteractionState>>({})
  const [comments, setComments] = useState<Record<string, PostComment[]>>({})
  const [commentCursors, setCommentCursors] = useState<Record<string, { after: string; afterId: string }>>({})
  const [commentDraft, setCommentDraft] = useState<Record<string, string>>({})
  const commentIntent = useRef<Record<string, { key: string; payload: string; accountId: string }>>({})
  const [commentsOpen, setCommentsOpen] = useState<Record<string, boolean>>({})
  const [catalog, setCatalog] = useState<Product[]>([])
  const [search, setSearch] = useState('')
  const [results, setResults] = useState<Product[] | null>(null)
  const [cart, setCart] = useState<Record<string, number>>({})
  const [cartPrices, setCartPrices] = useState<Record<string, number>>({})
  const [orders, setOrders] = useState<Order[]>([])
  const [detail, setDetail] = useState<OrderDetail>()
  const [method, setMethod] = useState<Method>(() => sessionStorage.getItem('duet-checkout-method') === 'MOMO' ? 'MOMO' : 'QR')
  const [message, setMessage] = useState(() => new URLSearchParams(location.search).has('auth_error') ? 'ÄÄƒng nháº­p qua nhÃ  cung cáº¥p khÃ´ng thÃ nh cÃ´ng hoáº·c Ä‘Ã£ bá»‹ há»§y. Vui lÃ²ng thá»­ láº¡i.' : '')
  const [busy, setBusy] = useState(false)
  const requestId = useRef<string>(sessionStorage.getItem('duet-checkout-id') || crypto.randomUUID())
  const refreshGeneration = useRef(0)
  const identityGeneration = useRef(0)
  const identityCheckInFlight = useRef(false)
  const probeToken = useRef(0)
  const authAttemptToken = useRef(0)
  const commentIntentAccount = useRef<string | undefined>(undefined)
  const accountRef = useRef<Account | undefined>(undefined)
  accountRef.current = account

  useEffect(() => {
    if (account?.id) {
      if (commentIntentAccount.current !== undefined && commentIntentAccount.current !== account.id) commentIntent.current = {}
      commentIntentAccount.current = account.id
    }
  }, [account?.id])

  useEffect(() => { if (identityReady && !account) { localStorage.setItem('duet-guest-cart', JSON.stringify(cart)); localStorage.setItem('duet-guest-prices', JSON.stringify(cartPrices)) } }, [cart, cartPrices, account, identityReady])
  function applyServerCart(items: CartItem[]) {
    setCart(Object.fromEntries(items.map(item => [item.productId,item.quantity])))
    setCartPrices(Object.fromEntries(items.map(item => [item.productId,item.unitPrice])))
  }
  function invalidateIdentity() {
    authAttemptToken.current++
    probeToken.current++
    identityCheckInFlight.current = false
    identityGeneration.current++
    refreshGeneration.current++
    setFeed({ items: [], hasMore: false }); setInteractions({}); setComments({}); setCommentCursors({})
    setDetailError(''); setDetailLoading(false); setSessionError(''); setSessionVerified(false)
    return identityGeneration.current
  }
  async function signedIn(user: Account, authToken?: number) {
    if (authToken === undefined || authToken !== authAttemptToken.current) return false
    probeToken.current++
    identityCheckInFlight.current = false
    const identity = ++identityGeneration.current
    refreshGeneration.current++
    setIdentityReady(false)
    setSessionError(''); setSessionVerified(false)
    setFeed({ items: [], hasMore: false }); setInteractions({}); setComments({}); setCommentCursors({})
    if (commentIntentAccount.current !== undefined && commentIntentAccount.current !== user.id) commentIntent.current = {}
    setAccount(user); setCart({}); setCartPrices({})
    const directPath = /^\/video\/[0-9a-f-]{36}$/i.test(location.pathname)
    try {
      const items = await api<CartItem[]>('/api/cart')
      if (identity !== identityGeneration.current || authToken !== authAttemptToken.current) return false
      applyServerCart(items)
      const refreshed = await refresh(false)
      if (!refreshed || identity !== identityGeneration.current || authToken !== authAttemptToken.current) return false
      setSessionVerified(true)
      setMessage('Giỏ khách được giữ riêng trên trình duyệt và không tự gộp vào tài khoản.')
      return true
    } catch (error) {
      if (identity === identityGeneration.current && authToken === authAttemptToken.current && directPath) setDetailError(error instanceof Error ? error.message : 'Không thể mở video.')
      if (identity !== identityGeneration.current || authToken !== authAttemptToken.current) return false
      throw error
    } finally {
      if (identity === identityGeneration.current && authToken === authAttemptToken.current) {
        if (directPath) go('Video')
        setIdentityReady(true)
      }
    }
  }
  async function refresh(loadInteractions = true) {
    const generation = ++refreshGeneration.current
    const identity = identityGeneration.current
    const directId = location.pathname.startsWith('/video/') ? location.pathname.slice('/video/'.length) : new URLSearchParams(location.search).get('video')
    setFeed({ items: [], hasMore: false }); setResults(null)
    setDetailError(''); setDetailLoading(Boolean(directId))
    try {
      const [nextFeed, nextCatalog, directPost] = await Promise.all([
        api<Feed>('/api/posts'),
        api<Product[]>('/api/products'),
        directId ? api<Post>('/api/posts/' + directId) : Promise.resolve<Post | undefined>(undefined),
      ])
      if (generation !== refreshGeneration.current || identity !== identityGeneration.current) return false
      setFeed(directPost ? { items: [directPost], hasMore: false } : nextFeed)
      setCatalog(nextCatalog)
      if (loadInteractions && account) {
        const states = await Promise.all((directPost ? [directPost] : nextFeed.items).map(async post => [post.id, await api<InteractionState>('/api/posts/' + post.id + '/interactions')] as const))
        if (generation === refreshGeneration.current && identity === identityGeneration.current) setInteractions(Object.fromEntries(states))
      }
      if (generation !== refreshGeneration.current || identity !== identityGeneration.current) return false
      return true
    } catch (error) {
      if (generation === refreshGeneration.current && identity === identityGeneration.current && directId) setDetailError(error instanceof Error ? error.message : 'Không thể mở video.')
      throw error
    } finally {
      if (generation === refreshGeneration.current && identity === identityGeneration.current) setDetailLoading(false)
    }
  }

  async function loadInteractions(postId: string) {
    if (!account) return
    const identity = identityGeneration.current
    const generation = refreshGeneration.current
    const state = await api<InteractionState>('/api/posts/' + postId + '/interactions')
    if (identity === identityGeneration.current && generation === refreshGeneration.current) setInteractions(previous => ({ ...previous, [postId]: state }))
  }

  async function toggleInteraction(postId: string, kind: 'like' | 'bookmark') {
    if (!account) { setMessage('HÃ£y Ä‘Äƒng nháº­p Ä‘á»ƒ tÆ°Æ¡ng tÃ¡c vá»›i video.'); go('ÄÄƒng bÃ i'); return }
    const current = interactions[postId]
    const identity = identityGeneration.current
    const generation = refreshGeneration.current
    if (identityCheckInFlight.current || !sessionVerified) { setMessage('Phiên đăng nhập chưa được xác minh, vui lòng thử lại.'); return }
    const enabled = kind === 'like' ? !current?.likedByMe : !current?.bookmarkedByMe
    const state = await api<InteractionState>('/api/posts/' + postId + '/' + kind, {}, config, enabled ? 'PUT' : 'DELETE', { 'X-Duet-Expected-Account-Id': account.id })
    if (identity === identityGeneration.current && generation === refreshGeneration.current) setInteractions(previous => ({ ...previous, [postId]: state }))
  }

  async function loadComments(postId: string, append = false) {
    const identity = identityGeneration.current
    const generation = refreshGeneration.current
    const query = new URLSearchParams({ limit: '20' })
    const cursor = append ? commentCursors[postId] : undefined
    if (cursor) { query.set('after', cursor.after); query.set('afterId', cursor.afterId) }
    const page = await api<CommentPage>('/api/posts/' + postId + '/comments?' + query.toString())
    if (identity !== identityGeneration.current || generation !== refreshGeneration.current) return
    setComments(previous => ({ ...previous, [postId]: append ? [...(previous[postId] || []), ...page.items] : page.items }))
    setCommentCursors(previous => {
      const next = { ...previous }
      if (page.nextAfter && page.nextAfterId) next[postId] = { after: page.nextAfter, afterId: page.nextAfterId }
      else delete next[postId]
      return next
    })
  }

  async function submitComment(postId: string) {
    if (!account) { setMessage('HÃ£y Ä‘Äƒng nháº­p Ä‘á»ƒ bÃ¬nh luáº­n.'); go('ÄÄƒng bÃ i'); return }
    const body = commentDraft[postId] || ''
    if (!body) return
    const previous = commentIntent.current[postId]
    const key = previous?.accountId === account.id && previous.payload === body ? previous.key : crypto.randomUUID()
    const identity = identityGeneration.current
    const generation = refreshGeneration.current
    if (identityCheckInFlight.current || !sessionVerified) { setMessage('Phiên đăng nhập chưa được xác minh, vui lòng thử lại.'); return }
    commentIntent.current[postId] = { key, payload: body, accountId: account.id }
    await api<PostComment>('/api/posts/' + postId + '/comments', { body }, config, 'POST', { 'X-Duet-Expected-Account-Id': account.id, 'Idempotency-Key': key })
    if (identity !== identityGeneration.current || generation !== refreshGeneration.current) return
    delete commentIntent.current[postId]
    setCommentDraft(previous => ({ ...previous, [postId]: '' }))
    await loadComments(postId)
    await loadInteractions(postId)
  }

  useEffect(() => {
    if (!account || !feed.items.length) return
    const identity = identityGeneration.current
    const generation = refreshGeneration.current
    void Promise.all(feed.items.map(async post => [post.id, await api<InteractionState>('/api/posts/' + post.id + '/interactions')] as const))
      .then(states => { if (identity === identityGeneration.current && generation === refreshGeneration.current) setInteractions(Object.fromEntries(states)) })
      .catch(() => undefined)
  }, [account, feed.items])

  useEffect(() => {
    const id = location.pathname.startsWith('/video/') ? location.pathname.slice('/video/'.length) : new URLSearchParams(location.search).get('video')
    if (id && feed.items.some(post => post.id === id)) document.getElementById('video-' + id)?.scrollIntoView({ block: 'start' })
  }, [feed.items])

  async function run(action: () => Promise<void>, isCurrent: () => boolean = () => true) {
    setMessage('')
    setBusy(true)
    let completed = true
    try { await action() }
    catch (error) { completed = false; if (isCurrent()) setMessage(error instanceof Error ? error.message : 'CÃ³ lá»—i xáº£y ra.') }
    finally { setBusy(false) }
    return completed && isCurrent()
  }

  useEffect(() => {
    const bootstrapIdentity = identityGeneration.current
    const authError = new URLSearchParams(location.search).has('auth_error')
    const pendingReturn = sessionStorage.getItem('duet-auth-return')
    sessionStorage.removeItem('duet-auth-return')
    if (pendingReturn && /^\/video\/[0-9a-f-]{36}$/i.test(pendingReturn)) history.replaceState(null, '', pendingReturn)
    if (authError) history.replaceState(null, '', location.pathname)
    void run(async () => {
      try {
        const nextConfig = await api<Config>('/api/auth/config')
        if (bootstrapIdentity !== identityGeneration.current) return
        setConfig(nextConfig)
        await Promise.all([
          refresh(),
          api<Account>('/api/auth/me').then(async user => {
            const items = await api<CartItem[]>('/api/cart')
            if (bootstrapIdentity !== identityGeneration.current) return
            setAccount(user); applyServerCart(items); await refresh(false)
          }).catch(error => {
            if (!(error instanceof ApiError && error.status === 401)) throw error
            if (bootstrapIdentity === identityGeneration.current) { setCart(guestCart()); setCartPrices(guestPrices()) }
          }),
        ])
        if (bootstrapIdentity === identityGeneration.current && authError) setMessage('Đăng nhập qua nhà cung cấp không thành công hoặc đã bị hủy. Vui lòng thử lại.')
      } finally {
        if (bootstrapIdentity === identityGeneration.current) setIdentityReady(true)
      }
    })
  }, [])

  useEffect(() => {
    let disposed = false
    async function verifySessionIdentity() {
      if (disposed || identityCheckInFlight.current) return
      const expectedId = accountRef.current?.id
      const probeIdentity = invalidateIdentity()
      const token = ++probeToken.current
      identityCheckInFlight.current = true
      setIdentityReady(false)
      setSessionError('')
      setSessionVerified(false)
      try {
        let current: Account | undefined
        try {
          current = await api<Account>('/api/auth/me')
        } catch (error) {
          if (disposed || probeIdentity !== identityGeneration.current) return
          if (!(error instanceof ApiError && error.status === 401)) {
            setAccount(undefined); setCart(guestCart()); setCartPrices(guestPrices())
            setSessionError('Không thể xác minh phiên đăng nhập. Vui lòng thử lại.')
            setIdentityReady(true)
            return
          }
          setAccount(undefined); setCart(guestCart()); setCartPrices(guestPrices())
        }
        if (disposed || probeIdentity !== identityGeneration.current) return
        if (current && current.id !== expectedId) {
          setAccount(current); setCart({}); setCartPrices({})
        }
        try {
          const refreshed = await refresh(false)
          if (!refreshed) return
        } catch (error) {
          if (!disposed && probeIdentity === identityGeneration.current) {
            setAccount(undefined); setCart(guestCart()); setCartPrices(guestPrices())
            setSessionError(error instanceof Error ? error.message : 'Không thể tải lại dữ liệu phiên.')
            setIdentityReady(true)
          }
          return
        }
        if (!disposed && probeIdentity === identityGeneration.current) {
          setSessionVerified(true)
          setIdentityReady(true)
        }
      } finally {
        if (token === probeToken.current) identityCheckInFlight.current = false
      }
    }
    const onVisibility = () => { if (document.visibilityState === 'visible') void verifySessionIdentity() }
    window.addEventListener('focus', verifySessionIdentity)
    document.addEventListener('visibilitychange', onVisibility)
    return () => { disposed = true; window.removeEventListener('focus', verifySessionIdentity); document.removeEventListener('visibilitychange', onVisibility) }
  }, [])
  async function changeCart(product: Product, quantity: number) {
    const next = { ...cart }
    if (quantity <= 0) delete next[product.id]
    else next[product.id] = Math.min(quantity, product.stock, 99)
    requestId.current = crypto.randomUUID()
    sessionStorage.setItem('duet-checkout-id', requestId.current)
    sessionStorage.removeItem('duet-checkout-attempted')
    if (account) applyServerCart(await api<CartItem[]>('/api/cart/item', { productId: product.id, quantity: Math.max(0, next[product.id] || 0), acceptCurrentPrice: false }, config))
    else { setCart(next); setCartPrices(previous => { const prices = { ...previous }; if (quantity <= 0) delete prices[product.id]; else if (!cart[product.id]) prices[product.id] = product.price; return prices }) }
  }

  async function enter(next: Section) {
    go(next)
    if (next === 'ÄÆ¡n hÃ ng' && account) setOrders(await api<Order[]>('/api/orders'))
  }

  async function checkout() {
    if (!config || !account) return
    if (!sessionStorage.getItem('duet-checkout-attempted')) {
      const current = await api<Product[]>('/api/products')
      setCatalog(current)
      const changes = Object.entries(cart).filter(([id, quantity]) => { const p = current.find(item => item.id === id); return !p || p.stock < quantity || cartPrices[id] !== p.price })
      if (changes.length) {
        if (account) for (const [id, quantity] of changes) { const p = current.find(item => item.id === id); if (p && p.stock >= quantity) await api('/api/cart/item', { productId:id, quantity, acceptCurrentPrice:true }, config) }
        setCartPrices(previous => { const prices = { ...previous }; for (const [id] of changes) { const p = current.find(item => item.id === id); if (p) prices[id] = p.price } return prices })
        throw new Error('GiÃ¡ hoáº·c tá»“n kho Ä‘Ã£ thay Ä‘á»•i. Vui lÃ²ng kiá»ƒm tra vÃ  Ä‘iá»u chá»‰nh giá» hÃ ng trÆ°á»›c khi Ä‘áº·t láº¡i.')
      }
    }
    const lines = Object.entries(cart).map(([productId, quantity]) => ({ productId, quantity, expectedPrice: cartPrices[productId] }))
    sessionStorage.setItem('duet-checkout-id', requestId.current)
    sessionStorage.setItem('duet-checkout-attempted', '1')
    let order: Order
    try { order = await api<Order>('/api/orders', { requestId: requestId.current, paymentMethod: method, lines }, config) }
    catch (error) {
      if (error instanceof ApiError && error.status === 409) sessionStorage.removeItem('duet-checkout-attempted')
      throw error
    }
    setCart({})
    setCartPrices({})
    requestId.current = crypto.randomUUID()
    sessionStorage.removeItem('duet-checkout-id')
    sessionStorage.removeItem('duet-checkout-attempted')
    go('ÄÆ¡n hÃ ng')
    setDetail(await api<OrderDetail>('/api/orders/' + order.id))
    setOrders(await api<Order[]>('/api/orders'))
    await refresh()
  }

  const protectedSection = section === 'ÄÄƒng bÃ i' || section === 'ÄÆ¡n hÃ ng'
  if (sessionError) return <main className="page-main"><p className="error" role="alert">{sessionError}</p><button onClick={() => window.dispatchEvent(new Event('focus'))}>Retry session verification</button></main>
  if (!identityReady) return <main className="page-main">Äang táº£i tÃ i khoáº£n vÃ  giá» hÃ ngâ€¦</main>
  return <>
    <header className="topbar"><button className="brand" onClick={() => go('Video')}>DUET<span>â—</span></button><span className="tagline">Má»—i Kiot lÃ  má»™t showroom Â· Duet káº¿t ná»‘i</span><div className="top-actions"><button onClick={() => go('Live')}>â—‰ LIVE</button><button onClick={() => go('Giá» hÃ ng')} aria-label="Giá» hÃ ng"><Icon name="cart"/> {Object.values(cart).reduce((sum, quantity) => sum + quantity, 0)}</button>
    {account ? <div className="actions"><span>{account.displayName}</span>
      <button disabled={busy} onClick={() => void run(async () => {
        authAttemptToken.current++
        probeToken.current++
        identityCheckInFlight.current = false
        const identity = ++identityGeneration.current
        refreshGeneration.current++
        setFeed({ items: [], hasMore: false }); setInteractions({}); setComments({}); setCommentCursors({}); commentIntent.current = {}; commentIntentAccount.current = undefined
        setIdentityReady(false); setSessionVerified(false)
        try {
        await api('/logout', {}, config)
        if (identity !== identityGeneration.current) return
        setAccount(undefined); setCart(guestCart()); setCartPrices(guestPrices()); setOrders([]); setDetail(undefined); go('Video')
        sessionStorage.removeItem('duet-checkout-id'); sessionStorage.removeItem('duet-checkout-attempted'); requestId.current = crypto.randomUUID()
        setConfig(await api<Config>('/api/auth/config'))
        const refreshed = await refresh(false)
        if (refreshed && identity === identityGeneration.current) setSessionVerified(true)
        } finally { if (identity === identityGeneration.current) setIdentityReady(true) }
      })}>ÄÄƒng xuáº¥t</button></div>
      : <button onClick={() => go('ÄÄƒng bÃ i')}>ÄÄƒng nháº­p</button>}</div>
    </header>
    <nav className="side-nav" aria-label="Äiá»u hÆ°á»›ng chÃ­nh">{navigation.map((item, i) => <button className={item === section ? 'active' : ''} key={item} onClick={() => void run(() => enter(item))}><span className={item === 'ÄÄƒng bÃ i' ? 'create-icon' : ''}>{item === 'Giá» hÃ ng' ? <Icon name="cart"/> : ['âŒ‚', 'â—‰', 'â–¦', 'ï¼‹', '', 'â˜·'][i]}</span><small>{['Trang chá»§', 'Live', 'Kiot', 'Táº¡o', 'Giá» hÃ ng', 'ÄÆ¡n hÃ ng'][i]}</small></button>)}<button onClick={() => go('ÄÄƒng bÃ i')}><span>â™™</span><small>{account ? 'TÃ i khoáº£n' : 'TÃ´i'}</small></button></nav>
    <main className={section === 'Video' ? 'home-main' : 'page-main'}>{section !== 'Video' && section !== 'Chá»£' && <h1>{section}</h1>}{message && <p className="error" role="alert">{message}</p>}
      {protectedSection && !account && config && <AuthForm config={config} onAuthStart={() => { invalidateIdentity(); return authAttemptToken.current }} onAuthFailure={token => { if (token === authAttemptToken.current) { setSessionError('Đăng nhập không thành công; phiên vẫn bị khóa cho tới khi xác minh lại.'); return true } return false }} signedIn={async (user, token) => {
        let applied = false
        const completed = await run(async () => {
          applied = await signedIn(user, token)
          if (!applied || token === undefined || token !== authAttemptToken.current) return
          sessionStorage.removeItem('duet-checkout-id'); sessionStorage.removeItem('duet-checkout-attempted'); requestId.current = crypto.randomUUID()
          if (section === navigation[5]) {
            const identity = identityGeneration.current
            const nextOrders = await api<Order[]>('/api/orders')
            if (identity === identityGeneration.current && token === authAttemptToken.current) setOrders(nextOrders)
          }
        }, () => token !== undefined && token === authAttemptToken.current)
        return applied && completed && token !== undefined && token === authAttemptToken.current
      }} />}
      {section === 'Video' && <>
        <div className="feed-top"><button onClick={() => go('Live')}>â—‰ LIVE</button><div><button disabled title="ChÆ°a há»— trá»£">Äang theo dÃµi</button><button className="selected">Äá» xuáº¥t</button></div><button onClick={() => go('Chá»£')}>âŒ•</button></div>{detailLoading && <p role="status">Đang mở video…</p>}{detailError && <p className="error" role="alert">{detailError}</p>}<div className="feed">{feed.items.map(post => {
          const product = catalog.find(p => p.id === post.productId)
          const interaction = interactions[post.id] || { likeCount: post.likeCount, commentCount: post.commentCount, likedByMe: false, bookmarkedByMe: false }
          return <article className="feed-card" id={'video-' + post.id} key={post.id}>
            <FeedVideo src={'/media/' + post.videoKey} />
            <div className="video-caption"><strong>@{post.author}</strong><p>{post.caption}</p><span>â™« Ã‚m thanh gá»‘c Â· {post.author}</span>
            {product && <button disabled={!product.stock || busy} onClick={() => void run(async () => {
              await changeCart(product, (cart[product.id] || 0) + 1); go('Giá» hÃ ng')
            })}>🛍 {product.name} · {vnd(product.price)}</button>}</div><div className="video-actions"><div className="avatar">{post.author.charAt(0)}</div><button aria-pressed={interaction.likedByMe} onClick={() => void run(() => toggleInteraction(post.id, 'like'))}><Icon name="heart"/><small>{interaction.likeCount} Like</small></button><button onClick={() => void run(async () => { const open = !commentsOpen[post.id]; setCommentsOpen(previous => ({ ...previous, [post.id]: open })); if (open && !comments[post.id]) await loadComments(post.id) })}><Icon name="comment"/><small>{interaction.commentCount} Comment</small></button><button aria-pressed={interaction.bookmarkedByMe} onClick={() => void run(() => toggleInteraction(post.id, 'bookmark'))}><Icon name="bookmark"/><small>{interaction.bookmarkedByMe ? 'Đã lưu' : 'Lưu'}</small></button><button onClick={() => void run(async () => { const link = location.origin + '/video/' + post.id; await navigator.clipboard.writeText(link); setMessage('Đã sao chép liên kết video.') })}><Icon name="share"/><small>Chia sẻ</small></button></div>{commentsOpen[post.id] && <div className="comments-panel"><div className="comments-list">{(comments[post.id] || []).map(comment => <p key={comment.id}><strong>@{comment.author}</strong> {comment.body}</p>)}{comments[post.id]?.length === 0 && <small>Chưa có bình luận.</small>}</div>{commentCursors[post.id] && <button disabled={busy} onClick={() => void run(() => loadComments(post.id, true))}>Load more comments</button>}{account ? <form onSubmit={event => { event.preventDefault(); void run(() => submitComment(post.id)) }}><input value={commentDraft[post.id] || ''} placeholder="Viết bình luận…" onChange={event => setCommentDraft(previous => ({ ...previous, [post.id]: event.target.value }))} /><button disabled={busy || !(commentDraft[post.id] || '')}>Gửi</button></form> : <button onClick={() => go(navigation[3])}>Đăng nhập để bình luận</button>}</div>} </article>
        })}</div>
        {feed.hasMore && <button disabled={busy} onClick={() => void run(async () => {
          const last = feed.items.at(-1)!
          const identity = identityGeneration.current
          const generation = refreshGeneration.current
          const query = new URLSearchParams({ before: last.createdAt, beforeId: last.id })
          const next = await api<Feed>('/api/posts?' + query)
          if (identity === identityGeneration.current && generation === refreshGeneration.current) setFeed(previous => ({ hasMore: next.hasMore, items: [...previous.items, ...next.items] }))
        })}>Xem thÃªm</button>}
      </>}
      {section === 'Live' && <Suspense fallback={<p>Äang má»Ÿ trÃ¬nh phÃ¡tâ€¦</p>}><Live /></Suspense>}
      {section === 'Chá»£' && <><div className="market-title"><h1>Kiot Duet</h1><button onClick={() => go('ÄÄƒng bÃ i')}>Má»Ÿ Kiot â†’</button></div><button className="market-banner" onClick={() => go('ÄÄƒng bÃ i')}>â–¦ <span>KhÃ¡m phÃ¡ Kiot, káº¿t ná»‘i ngÆ°á»i bÃ¡n vÃ  sáº£n pháº©m</span> <b>â€º</b></button>
      <form className="market-search" onSubmit={event => { event.preventDefault(); void run(async () => {
        setResults(await api<Product[]>('/api/products?' + new URLSearchParams({ q: search.trim() })))
      }) }}><div><span>âŒ•</span><input aria-label="TÃ¬m kiáº¿m sáº£n pháº©m" value={search} maxLength={100} onChange={event => setSearch(event.target.value)} placeholder="TÃ¬m kiáº¿m sáº£n pháº©m, Kiot..." /><button disabled={busy}>TÃ¬m</button></div></form>
      <div className="category-strip"><span className="chosen">Táº¥t cáº£</span><span>ðŸœ Thá»±c pháº©m & Ä‘áº·c sáº£n</span><span>ðŸ‘• Thá»i trang</span><span>âœ¿ Má»¹ pháº©m</span><span>âŒ‚ Äá»“ gia dá»¥ng</span><span>â™§ NÃ´ng sáº£n</span></div>
      <div className="market-section-title"><h2>Kiot má»›i</h2><button onClick={() => go('ÄÄƒng bÃ i')}>Má»Ÿ Kiot â†’</button></div><div className="kiosk-strip">{Array.from(new Set(catalog.map(p => p.kioskName))).map(name => <div className="kiosk-item" key={name}><div>{name.charAt(0)}</div><span>{name}</span></div>)}</div>
      <div className="market-section-title"><h2>Video ná»•i báº­t</h2><button onClick={() => go('Video')}>Xem táº¥t cáº£ â†’</button></div><div className="video-strip">{feed.items.slice(0,6).map(post => <button key={post.id} onClick={() => go('Video')}><video src={'/media/' + post.videoKey} preload="metadata" muted /><span>â–¶ @{post.author}</span></button>)}</div>
      <div className="market-summary">{new Set(catalog.map(p => p.kioskName)).size} Kiot Â· {catalog.length} sáº£n pháº©m <button onClick={() => go('ÄÄƒng bÃ i')}>Táº¡o Kiot â†’</button></div><h2>Táº¥t cáº£ sáº£n pháº©m</h2><div className="grid">{(results ?? catalog).map(p => <article className="product-card" key={p.id}>
        {p.imageKey ? <img className="product-image" src={'/media/' + p.imageKey} alt={p.name} /> : <div className="product-placeholder">â–§</div>}
        <div className="product-info"><h2>{p.name}</h2><strong>{vnd(p.price)}</strong><p>{p.kioskName}</p>{p.description && <details><summary>Chi tiáº¿t sáº£n pháº©m</summary><p>{p.description}</p></details>}
        <button disabled={busy || !p.stock || (cart[p.id] || 0) >= Math.min(99, p.stock)}
          onClick={() => void run(async () => changeCart(p, (cart[p.id] || 0) + 1))}>ï¼‹ ThÃªm vÃ o giá»</button></div>
      </article>)}</div>{(results ?? catalog).length === 0 && <p>KhÃ´ng tÃ¬m tháº¥y sáº£n pháº©m phÃ¹ há»£p.</p>}</>}
      {section === 'ÄÄƒng bÃ i' && account && config && <CreatorForms config={config} onChange={async () => { await refresh() }}
        products={catalog.filter(p => p.ownerId === account.id)} />}
      {section === 'Giá» hÃ ng' && <section className="panel">
        {Object.keys(cart).length === 0 && <p>Giá» Ä‘ang trá»‘ng.</p>}
        {Object.entries(cart).filter(([id]) => !catalog.some(p => p.id === id)).map(([id]) => <div className="order-row" key={id}>Sáº£n pháº©m khÃ´ng cÃ²n trong danh má»¥c <button disabled={busy} onClick={() => void run(async () => { if (account) applyServerCart(await api<CartItem[]>('/api/cart/item', {productId:id,quantity:0,acceptCurrentPrice:false},config)); else { setCart(previous => { const next = { ...previous }; delete next[id]; return next }); setCartPrices(previous => { const next = { ...previous }; delete next[id]; return next }) } requestId.current = crypto.randomUUID(); sessionStorage.setItem('duet-checkout-id', requestId.current); sessionStorage.removeItem('duet-checkout-attempted') })}>XÃ³a</button></div>)}
        {catalog.filter(p => cart[p.id]).map(p => <div className="order-row" key={p.id}>
          <span>{p.name} Â· {vnd(p.price)} {cart[p.id] > p.stock && `(chá»‰ cÃ²n ${p.stock})`}</span>
          <button disabled={busy} onClick={() => void run(async () => changeCart(p, cart[p.id] - 1))} aria-label={'Giáº£m ' + p.name}>âˆ’</button>
          <strong>{cart[p.id]}</strong>
          <button disabled={busy || cart[p.id] >= Math.min(99, p.stock)} onClick={() => void run(async () => changeCart(p, cart[p.id] + 1))}
            aria-label={'TÄƒng ' + p.name}>+</button>
        </div>)}
        <p>Táº¡m tÃ­nh: {vnd(catalog.reduce((sum, p) => sum + p.price * (cart[p.id] || 0), 0))}</p>
        <label>Thanh toÃ¡n thá»­<select disabled={busy} value={method} onChange={event => {
          requestId.current = crypto.randomUUID(); sessionStorage.setItem('duet-checkout-id', requestId.current); sessionStorage.removeItem('duet-checkout-attempted'); sessionStorage.setItem('duet-checkout-method', event.target.value); setMethod(event.target.value as Method)
        }}><option value="QR">QR demo</option><option value="MOMO">MoMo demo</option></select></label>
        {account ? <button disabled={busy || !Object.keys(cart).length} onClick={() => void run(checkout)}>Äáº·t Ä‘Æ¡n</button> : <button onClick={() => go('ÄÄƒng bÃ i')}>ÄÄƒng nháº­p Ä‘á»ƒ Ä‘áº·t Ä‘Æ¡n</button>}
      </section>}
      {section === 'ÄÆ¡n hÃ ng' && account && <section className="panel">
        {!orders.length && <p>ChÆ°a cÃ³ Ä‘Æ¡n hÃ ng.</p>}
        {orders.map(order => <p key={order.id}><button disabled={busy} onClick={() => void run(async () => {
          setDetail(await api<OrderDetail>('/api/orders/' + order.id))
        })}>{order.id.slice(0, 8)} Â· {vnd(order.total)} Â· {order.status}</button></p>)}
        {detail && <div className="receipt"><h2>ÄÆ¡n {detail.order.id.slice(0,8)}</h2>
          <p>{detail.order.paymentMethod} Â· {vnd(detail.order.total)} Â· {detail.order.status}</p>
          <ul>{detail.items.map((item, i) => <li key={i}>{item.productName} Â· {item.quantity} Ã— {vnd(item.unitPrice)}</li>)}</ul>
          {detail.order.status === 'PENDING' && <>
            <img src={'/api/orders/' + detail.order.id + '/demo-qr'} alt="QR mÃ´ phá»ng, khÃ´ng chuyá»ƒn tiá»n" />
            <p>QR mÃ´ phá»ng Â· khÃ´ng chuyá»ƒn tiá»n</p>
            <button disabled={busy} onClick={() => void run(async () => {
              const order = await api<Order>('/api/orders/' + detail.order.id + '/demo-confirm', {}, config)
              setDetail({ ...detail, order })
              setOrders(orders.map(previous => order.id === previous.id ? order : previous))
            })}>MÃ´ phá»ng Ä‘Ã£ thanh toÃ¡n</button>
            <button disabled={busy} onClick={() => void run(async () => {
              const order = await api<Order>('/api/orders/' + detail.order.id + '/cancel', {}, config)
              setDetail({ ...detail, order }); setOrders(orders.map(previous => order.id === previous.id ? order : previous)); await refresh()
            })}>Há»§y Ä‘Æ¡n</button>
          </>}
        </div>}
      </section>}
    </main>
  </>
}

createRoot(document.getElementById('root')!).render(<App />)
