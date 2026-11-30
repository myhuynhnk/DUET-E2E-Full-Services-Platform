import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { api, ApiError, vnd, type Account, type Config, type Feed, type Method, type Order, type OrderDetail, type Product } from './api'
import { AuthForm, CreatorForms } from './Forms'
import { Icon } from './Icons'
import './style.css'

const Live = lazy(() => import('./Live').then(module => ({ default: module.Live })))

const navigation = ['Video', 'Live', 'Chợ', 'Đăng bài', 'Giỏ hàng', 'Đơn hàng'] as const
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
    <button className="sound-toggle" aria-label={muted ? 'Bật âm thanh' : 'Tắt âm thanh'} onClick={() => { const video = ref.current; if (!video) return; video.muted = !video.muted; if (!video.muted && video.volume === 0) video.volume = 1; setMuted(video.muted); if (video.paused) void video.play().catch(() => setPlayError(true)) }}>{muted ? '🔇 Bật tiếng' : '🔊 Tắt tiếng'}</button>
    {playError && <button className="play-retry" onClick={() => { void ref.current?.play().catch(() => setPlayError(true)) }}>▶ Phát video</button>}</>
}

function App() {
  const [section, go] = useState<Section>(() => new URLSearchParams(location.search).has('auth_error') ? 'Đăng bài' : 'Video')
  const [config, setConfig] = useState<Config>()
  const [account, setAccount] = useState<Account>()
  const [identityReady, setIdentityReady] = useState(false)
  const [feed, setFeed] = useState<Feed>({ items: [], hasMore: false })
  const [catalog, setCatalog] = useState<Product[]>([])
  const [search, setSearch] = useState('')
  const [results, setResults] = useState<Product[] | null>(null)
  const [cart, setCart] = useState<Record<string, number>>({})
  const [cartPrices, setCartPrices] = useState<Record<string, number>>({})
  const [orders, setOrders] = useState<Order[]>([])
  const [detail, setDetail] = useState<OrderDetail>()
  const [method, setMethod] = useState<Method>(() => sessionStorage.getItem('duet-checkout-method') === 'MOMO' ? 'MOMO' : 'QR')
  const [message, setMessage] = useState(() => new URLSearchParams(location.search).has('auth_error') ? 'Đăng nhập qua nhà cung cấp không thành công hoặc đã bị hủy. Vui lòng thử lại.' : '')
  const [busy, setBusy] = useState(false)
  const requestId = useRef<string>(sessionStorage.getItem('duet-checkout-id') || crypto.randomUUID())

  useEffect(() => { if (identityReady && !account) { localStorage.setItem('duet-guest-cart', JSON.stringify(cart)); localStorage.setItem('duet-guest-prices', JSON.stringify(cartPrices)) } }, [cart, cartPrices, account, identityReady])
  function applyServerCart(items: CartItem[]) {
    setCart(Object.fromEntries(items.map(item => [item.productId,item.quantity])))
    setCartPrices(Object.fromEntries(items.map(item => [item.productId,item.unitPrice])))
  }
  async function signedIn(user: Account) {
    setIdentityReady(false)
    setAccount(user); setCart({}); setCartPrices({})
    try { const items = await api<CartItem[]>('/api/cart'); applyServerCart(items); setMessage('Giỏ khách được giữ riêng trên trình duyệt và không tự gộp vào tài khoản.') }
    finally { setIdentityReady(true) }
  }

  async function refresh() {
    const [nextFeed, nextCatalog] = await Promise.all([api<Feed>('/api/posts'), api<Product[]>('/api/products')])
    setFeed(nextFeed)
    setCatalog(nextCatalog)
    setResults(null)
  }

  async function run(action: () => Promise<void>) {
    setMessage('')
    setBusy(true)
    try { await action() }
    catch (error) { setMessage(error instanceof Error ? error.message : 'Có lỗi xảy ra.') }
    finally { setBusy(false) }
  }

  useEffect(() => {
    const authError = new URLSearchParams(location.search).has('auth_error')
    if (authError) history.replaceState(null, '', location.pathname)
    void run(async () => {
      try {
      setConfig(await api<Config>('/api/auth/config'))
      await Promise.all([
        refresh(),
        api<Account>('/api/auth/me').then(async user => { const items = await api<CartItem[]>('/api/cart'); setAccount(user); applyServerCart(items) }).catch(error => {
          if (!(error instanceof ApiError && error.status === 401)) throw error
          setCart(guestCart()); setCartPrices(guestPrices())
        }).finally(() => setIdentityReady(true)),
      ])
      if (authError) setMessage('Đăng nhập qua nhà cung cấp không thành công hoặc đã bị hủy. Vui lòng thử lại.')
      } finally { setIdentityReady(true) }
    })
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
    if (next === 'Đơn hàng' && account) setOrders(await api<Order[]>('/api/orders'))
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
        throw new Error('Giá hoặc tồn kho đã thay đổi. Vui lòng kiểm tra và điều chỉnh giỏ hàng trước khi đặt lại.')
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
    go('Đơn hàng')
    setDetail(await api<OrderDetail>('/api/orders/' + order.id))
    setOrders(await api<Order[]>('/api/orders'))
    await refresh()
  }

  const protectedSection = section === 'Đăng bài' || section === 'Đơn hàng'
  const cartQuantity = Object.values(cart).reduce((sum, quantity) => sum + quantity, 0)
  if (!identityReady) return <main className="page-main">Đang tải tài khoản và giỏ hàng…</main>
  return <>
    <header className="topbar"><button className="brand" onClick={() => go('Video')}>DUET<span>●</span></button><span className="tagline">Mỗi Kiot là một showroom · Duet kết nối</span><div className="top-actions"><button onClick={() => go('Live')}>◉ LIVE</button><button onClick={() => go('Giỏ hàng')} aria-label={`Giỏ hàng${cartQuantity ? `, ${cartQuantity} đơn vị` : ''}`}><Icon name="cart"/> {cartQuantity}</button>
    {account ? <div className="actions"><span>{account.displayName}</span>
      <button disabled={busy} onClick={() => void run(async () => {
        setIdentityReady(false)
        try {
        await api('/logout', {}, config)
        setAccount(undefined); setCart(guestCart()); setCartPrices(guestPrices()); setOrders([]); setDetail(undefined); go('Video')
        sessionStorage.removeItem('duet-checkout-id'); sessionStorage.removeItem('duet-checkout-attempted'); requestId.current = crypto.randomUUID()
        setConfig(await api<Config>('/api/auth/config'))
        } finally { setIdentityReady(true) }
      })}>Đăng xuất</button></div>
      : <button onClick={() => go('Đăng bài')}>Đăng nhập</button>}</div>
    </header>
    <nav className="side-nav" aria-label="Điều hướng chính">{navigation.map((item, i) => <button className={item === section ? 'active' : ''} key={item} onClick={() => void run(() => enter(item))}><span className={`${item === 'Đăng bài' ? 'create-icon ' : ''}${item === 'Giỏ hàng' ? 'cart-nav-icon' : ''}`}>{item === 'Giỏ hàng' ? <><Icon name="cart"/>{cartQuantity > 0 && <b className="cart-badge" aria-label={`${cartQuantity} đơn vị trong giỏ`}>{cartQuantity}</b>}</> : ['⌂', '◉', '▦', '＋', '', '☷'][i]}</span><small>{['Trang chủ', 'Live', 'Kiot', 'Tạo', 'Giỏ hàng', 'Đơn hàng'][i]}</small></button>)}<button onClick={() => go('Đăng bài')}><span>♙</span><small>{account ? 'Tài khoản' : 'Tôi'}</small></button></nav>
    <main className={section === 'Video' ? 'home-main' : 'page-main'}>{section !== 'Video' && section !== 'Chợ' && <h1>{section}</h1>}{message && <p className="error" role="alert">{message}</p>}
      {protectedSection && !account && config && <AuthForm config={config} signedIn={user => void run(async () => {
        await signedIn(user)
        sessionStorage.removeItem('duet-checkout-id'); sessionStorage.removeItem('duet-checkout-attempted'); requestId.current = crypto.randomUUID()
        if (section === 'Đơn hàng') setOrders(await api<Order[]>('/api/orders'))
      })} />}
      {section === 'Video' && <>
        <div className="feed-top"><button onClick={() => go('Live')}>◉ LIVE</button><div><button disabled title="Chưa hỗ trợ">Đang theo dõi</button><button className="selected">Đề xuất</button></div><button onClick={() => go('Chợ')}>⌕</button></div><div className="feed">{feed.items.map(post => {
          const product = catalog.find(p => p.id === post.productId)
          return <article className="feed-card" key={post.id}>
            <FeedVideo src={'/media/' + post.videoKey} />
            <div className="video-caption"><strong>@{post.author}</strong><p>{post.caption}</p><span>♫ Âm thanh gốc · {post.author}</span>
            {product && <button disabled={!product.stock || busy} onClick={() => void run(async () => {
              await changeCart(product, (cart[product.id] || 0) + 1); go('Giỏ hàng')
            })}>🛍 {product.name} · {vnd(product.price)}</button>}</div><div className="video-actions"><div className="avatar">{post.author.charAt(0)}</div><button disabled title="Chưa hỗ trợ"><Icon name="heart"/><small>Thích</small></button><button disabled title="Chưa hỗ trợ"><Icon name="comment"/><small>Bình luận</small></button><button disabled title="Chưa hỗ trợ"><Icon name="bookmark"/><small>Lưu</small></button><button onClick={() => void run(async () => { await navigator.clipboard.writeText(location.href); setMessage('Đã sao chép liên kết trang.') })}><Icon name="share"/><small>Chia sẻ</small></button></div>
          </article>
        })}</div>
        {feed.hasMore && <button disabled={busy} onClick={() => void run(async () => {
          const last = feed.items.at(-1)!
          const query = new URLSearchParams({ before: last.createdAt, beforeId: last.id })
          const next = await api<Feed>('/api/posts?' + query)
          setFeed({ hasMore: next.hasMore, items: [...feed.items, ...next.items] })
        })}>Xem thêm</button>}
      </>}
      {section === 'Live' && <Suspense fallback={<p>Đang mở trình phát…</p>}><Live /></Suspense>}
      {section === 'Chợ' && <><div className="market-title"><h1>Kiot Duet</h1><button onClick={() => go('Đăng bài')}>Mở Kiot →</button></div><button className="market-banner" onClick={() => go('Đăng bài')}>▦ <span>Khám phá Kiot, kết nối người bán và sản phẩm</span> <b>›</b></button>
      <form className="market-search" onSubmit={event => { event.preventDefault(); void run(async () => {
        setResults(await api<Product[]>('/api/products?' + new URLSearchParams({ q: search.trim() })))
      }) }}><div><span>⌕</span><input aria-label="Tìm kiếm sản phẩm" value={search} maxLength={100} onChange={event => setSearch(event.target.value)} placeholder="Tìm kiếm sản phẩm, Kiot..." /><button disabled={busy}>Tìm</button></div></form>
      <div className="category-strip"><span className="chosen">Tất cả</span><span>🍜 Thực phẩm & đặc sản</span><span>👕 Thời trang</span><span>✿ Mỹ phẩm</span><span>⌂ Đồ gia dụng</span><span>♧ Nông sản</span></div>
      <div className="market-section-title"><h2>Kiot mới</h2><button onClick={() => go('Đăng bài')}>Mở Kiot →</button></div><div className="kiosk-strip">{Array.from(new Set(catalog.map(p => p.kioskName))).map(name => <div className="kiosk-item" key={name}><div>{name.charAt(0)}</div><span>{name}</span></div>)}</div>
      <div className="market-section-title"><h2>Video nổi bật</h2><button onClick={() => go('Video')}>Xem tất cả →</button></div><div className="video-strip">{feed.items.slice(0,6).map(post => <button key={post.id} onClick={() => go('Video')}><video src={'/media/' + post.videoKey} preload="metadata" muted /><span>▶ @{post.author}</span></button>)}</div>
      <div className="market-summary">{new Set(catalog.map(p => p.kioskName)).size} Kiot · {catalog.length} sản phẩm <button onClick={() => go('Đăng bài')}>Tạo Kiot →</button></div><h2>Tất cả sản phẩm</h2><div className="grid">{(results ?? catalog).map(p => <article className="product-card" key={p.id}>
        {p.imageKey ? <img className="product-image" src={'/media/' + p.imageKey} alt={p.name} /> : <div className="product-placeholder">▧</div>}
        <div className="product-info"><h2>{p.name}</h2><strong>{vnd(p.price)}</strong><p>{p.kioskName}</p>{p.description && <details><summary>Chi tiết sản phẩm</summary><p>{p.description}</p></details>}
        <button disabled={busy || !p.stock || (cart[p.id] || 0) >= Math.min(99, p.stock)}
          onClick={() => void run(async () => changeCart(p, (cart[p.id] || 0) + 1))}>＋ Thêm vào giỏ</button></div>
      </article>)}</div>{(results ?? catalog).length === 0 && <p>Không tìm thấy sản phẩm phù hợp.</p>}</>}
      {section === 'Đăng bài' && account && config && <CreatorForms config={config} onChange={refresh}
        products={catalog.filter(p => p.ownerId === account.id)} />}
      {section === 'Giỏ hàng' && <section className="panel">
        {Object.keys(cart).length === 0 && <p>Giỏ đang trống.</p>}
        {Object.entries(cart).filter(([id]) => !catalog.some(p => p.id === id)).map(([id]) => <div className="order-row" key={id}>Sản phẩm không còn trong danh mục <button disabled={busy} onClick={() => void run(async () => { if (account) applyServerCart(await api<CartItem[]>('/api/cart/item', {productId:id,quantity:0,acceptCurrentPrice:false},config)); else { setCart(previous => { const next = { ...previous }; delete next[id]; return next }); setCartPrices(previous => { const next = { ...previous }; delete next[id]; return next }) } requestId.current = crypto.randomUUID(); sessionStorage.setItem('duet-checkout-id', requestId.current); sessionStorage.removeItem('duet-checkout-attempted') })}>Xóa</button></div>)}
        {catalog.filter(p => cart[p.id]).map(p => <div className="order-row" key={p.id}>
          <span>{p.name} · {vnd(p.price)} {cart[p.id] > p.stock && `(chỉ còn ${p.stock})`}</span>
          <button disabled={busy} onClick={() => void run(async () => changeCart(p, cart[p.id] - 1))} aria-label={'Giảm ' + p.name}>−</button>
          <strong>{cart[p.id]}</strong>
          <button disabled={busy || cart[p.id] >= Math.min(99, p.stock)} onClick={() => void run(async () => changeCart(p, cart[p.id] + 1))}
            aria-label={'Tăng ' + p.name}>+</button>
        </div>)}
        <p>Tạm tính: {vnd(catalog.reduce((sum, p) => sum + p.price * (cart[p.id] || 0), 0))}</p>
        <label>Thanh toán thử<select disabled={busy} value={method} onChange={event => {
          requestId.current = crypto.randomUUID(); sessionStorage.setItem('duet-checkout-id', requestId.current); sessionStorage.removeItem('duet-checkout-attempted'); sessionStorage.setItem('duet-checkout-method', event.target.value); setMethod(event.target.value as Method)
        }}><option value="QR">QR demo</option><option value="MOMO">MoMo demo</option></select></label>
        {account ? <button disabled={busy || !Object.keys(cart).length} onClick={() => void run(checkout)}>Đặt đơn</button> : <button onClick={() => go('Đăng bài')}>Đăng nhập để đặt đơn</button>}
      </section>}
      {section === 'Đơn hàng' && account && <section className="panel">
        {!orders.length && <p>Chưa có đơn hàng.</p>}
        {orders.map(order => <p key={order.id}><button disabled={busy} onClick={() => void run(async () => {
          setDetail(await api<OrderDetail>('/api/orders/' + order.id))
        })}>{order.id.slice(0, 8)} · {vnd(order.total)} · {order.status}</button></p>)}
        {detail && <div className="receipt"><h2>Đơn {detail.order.id.slice(0,8)}</h2>
          <p>{detail.order.paymentMethod} · {vnd(detail.order.total)} · {detail.order.status}</p>
          <ul>{detail.items.map((item, i) => <li key={i}>{item.productName} · {item.quantity} × {vnd(item.unitPrice)}</li>)}</ul>
          {detail.order.status === 'PENDING' && <>
            <img src={'/api/orders/' + detail.order.id + '/demo-qr'} alt="QR mô phỏng, không chuyển tiền" />
            <p>QR mô phỏng · không chuyển tiền</p>
            <button disabled={busy} onClick={() => void run(async () => {
              const order = await api<Order>('/api/orders/' + detail.order.id + '/demo-confirm', {}, config)
              setDetail({ ...detail, order })
              setOrders(orders.map(previous => order.id === previous.id ? order : previous))
            })}>Mô phỏng đã thanh toán</button>
            <button disabled={busy} onClick={() => void run(async () => {
              const order = await api<Order>('/api/orders/' + detail.order.id + '/cancel', {}, config)
              setDetail({ ...detail, order }); setOrders(orders.map(previous => order.id === previous.id ? order : previous)); await refresh()
            })}>Hủy đơn</button>
          </>}
        </div>}
      </section>}
    </main>
  </>
}

createRoot(document.getElementById('root')!).render(<App />)
