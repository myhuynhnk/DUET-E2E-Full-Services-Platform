export type Account = { id: string; email: string | null; displayName: string }
export type Config = { csrfToken: string; csrfHeader: string; googleEnabled: boolean; zaloEnabled: boolean; facebookEnabled: boolean }
export type Post = { id: string; caption: string; author: string; videoKey: string; productId: string | null; createdAt: string; likeCount: number; commentCount: number }
export type InteractionState = { likeCount: number; commentCount: number; likedByMe: boolean; bookmarkedByMe: boolean }
export type PostComment = { id: string; author: string; body: string; createdAt: string }
export type CommentPage = { items: PostComment[]; nextBefore: string | null; nextBeforeId: string | null }
export type Feed = { items: Post[]; hasMore: boolean }
export type Product = { id: string; name: string; price: number; stock: number; imageKey: string | null; description: string; kioskName: string; ownerId: string }
export type Method = 'QR' | 'MOMO'
export type Order = { id: string; total: number; paymentMethod: Method; status: 'PENDING' | 'PAID' | 'CANCELLED' | 'EXPIRED' }
export type OrderDetail = { order: Order; items: { productName: string; unitPrice: number; quantity: number }[] }

export function vnd(amount: number) {
  return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(amount)
}

export class ApiError extends Error {
  constructor(public status: number, message: string) { super(message) }
}

export async function api<T>(path: string, data?: object, config?: Config, method?: string, extraHeaders?: Record<string, string>): Promise<T> {
  const headers = new Headers()
  const multipart = data instanceof FormData
  if (data !== undefined && !multipart) headers.set('Content-Type', 'application/json')
  if (config) headers.set(config.csrfHeader, config.csrfToken)
  for (const [name, value] of Object.entries(extraHeaders || {})) headers.set(name, value)
  const response = await fetch(path, {
    method: method || (data === undefined ? 'GET' : 'POST'),
    headers,
    body: data === undefined ? undefined : multipart ? data : JSON.stringify(data),
  })
  if (!response.ok) {
    const error = await response.json().catch(() => ({}))
    throw new ApiError(response.status, error.detail || error.message || 'Yêu cầu thất bại (' + response.status + ')')
  }
  if (response.status === 204 || path === '/logout') return undefined as T
  return response.json()
}
