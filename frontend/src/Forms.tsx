import { useState, type FormEvent } from 'react'
import { api, type Account, type Config, type Product } from './api'
import { ProviderIcon } from './Icons'

type Props = { config: Config; onChange: () => Promise<void> }
type Submit = (data: FormData) => Promise<void | boolean>

function Form({ title, submit, children }: { title: string; submit: Submit; children: React.ReactNode }) {
  const [status, setStatus] = useState('')
  const [busy, setBusy] = useState(false)
  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    setBusy(true)
    setStatus('')
    try {
      const applied = await submit(new FormData(form))
      if (applied === false) return
      form.reset()
      setStatus('Đã lưu.')
    } catch (error) {
      setStatus(error instanceof Error ? error.message : 'Có lỗi xảy ra.')
    } finally {
      setBusy(false)
    }
  }

  return <form className="panel" onSubmit={send}><h2>{title}</h2>
    <fieldset disabled={busy}>{children}<button>{busy ? 'Đang gửi…' : 'Xác nhận'}</button></fieldset>
    <p role="status">{status}</p>
  </form>
}

export function AuthForm({ config, signedIn, onAuthStart, onAuthFailure }: { config: Config; signedIn: (account: Account, token?: number) => Promise<boolean> | boolean; onAuthStart?: () => number; onAuthFailure?: (token?: number) => boolean | void }) {
  const [register, setRegister] = useState(false)
  return <div className="auth-card"><div className="auth-intro"><div className="auth-logo">D<span>●</span></div><h1>{register ? 'Tạo tài khoản Duet' : 'Đăng nhập Duet'}</h1><p>Một tài khoản để khám phá video và mua sắm tại các Kiot.</p></div>
    <div className="social-logins">
      {[{ name: 'Zalo', enabled: config.zaloEnabled, href: '/api/auth/zalo/start', mark: 'Z' },
        { name: 'Google', enabled: config.googleEnabled, href: '/oauth2/authorization/google', mark: 'G' },
        { name: 'Facebook', enabled: config.facebookEnabled, href: '/oauth2/authorization/facebook', mark: 'f' }].map(provider =>
        provider.enabled ? <a key={provider.name} href={provider.href} onClick={() => { const path = location.pathname; if (/^\/video\/[0-9a-f-]{36}$/i.test(path)) sessionStorage.setItem('duet-auth-return', path) }}><ProviderIcon name={provider.name}/>Tiếp tục với {provider.name}</a> :
            <div className="social-disabled" key={provider.name}><ProviderIcon name={provider.name}/>Tiếp tục với {provider.name}<small>Chưa cấu hình</small></div>)}
    </div><div className="auth-divider"><span>hoặc dùng email</span></div>
    <Form title={register ? 'Tạo tài khoản' : 'Đăng nhập'} submit={async (data) => {
      const token = onAuthStart?.()
      try {
        const account = await api<Account>('/api/auth/' + (register ? 'register' : 'login'), Object.fromEntries(data), config)
        return signedIn(account, token)
      } catch (error) {
        if (onAuthFailure?.(token) === false) return false
        throw error
      }
    }}>
      {register && <label>Tên hiển thị<input name="name" maxLength={80} required /></label>}
      <label>Email<input name="email" type="email" maxLength={254} required /></label>
      <label>Mật khẩu<input name="password" type="password" minLength={register ? 8 : 1} maxLength={72} required /></label>
    </Form>
    <div className="auth-switch">
      <button onClick={() => setRegister(!register)}>{register ? 'Đã có tài khoản' : 'Tạo tài khoản mới'}</button>
    </div>
  </div>
}

export function CreatorForms({ config, onChange, products }: Props & { products: Product[] }) {
  return <div className="forms">
    <Form title="Đăng video" submit={async (data) => {
      if (!data.get('product')) data.delete('product')
      await api('/api/posts', data, config)
      await onChange()
    }}>
      <label>Mô tả<textarea name="caption" maxLength={500} required /></label>
      <label>Video MP4, tối đa 50 MB<input name="video" type="file" accept="video/mp4" required /></label>
      <label>Sản phẩm đính kèm<select name="product"><option value="">Chọn sản phẩm</option>
        {products.map(p => <option value={p.id} key={p.id}>{p.name}</option>)}
      </select></label>
    </Form>
    <Form title="Mở Kiot" submit={async (data) => {
      await api('/api/kiosks', Object.fromEntries(data), config)
      await onChange()
    }}><label>Tên Kiot<input name="name" maxLength={80} required /></label></Form>
    <Form title="Thêm sản phẩm" submit={async (data) => {
      if (!(data.get('image') as File | null)?.size) data.delete('image')
      await api('/api/products', data, config)
      await onChange()
    }}>
      <label>Tên sản phẩm<input name="name" maxLength={100} required /></label>
      <label>Mô tả<textarea name="description" maxLength={2000} /></label>
      <label>Giá (VND)<input name="price" type="number" min={1} max={100000000} required /></label>
      <label>Số lượng<input name="stock" type="number" min={0} max={1000000} required /></label>
      <label>Ảnh PNG hoặc JPEG<input name="image" type="file" accept="image/jpeg,image/png" /></label>
    </Form>
  </div>
}
