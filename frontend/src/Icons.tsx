import type { SVGProps } from 'react'

type Name = 'cart' | 'heart' | 'comment' | 'bookmark' | 'share'
const paths: Record<Name, React.ReactNode> = {
  cart: <><circle cx="9" cy="20" r="1"/><circle cx="19" cy="20" r="1"/><path d="M2 3h2l2.4 11.4a2 2 0 0 0 2 1.6h9.8a2 2 0 0 0 1.9-1.4L22 7H5"/></>,
  heart: <path d="M20.8 4.8a5.5 5.5 0 0 0-7.8 0L12 5.9l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.4a5.5 5.5 0 0 0 0-7.8Z"/>,
  comment: <path d="M21 11.5a8.5 8.5 0 0 1-8.5 8.5c-1.4 0-2.7-.3-3.8-.9L3 21l1.9-5.2a8.5 8.5 0 1 1 16.1-4.3Z"/>,
  bookmark: <path d="M6 3h12v18l-6-4-6 4V3Z"/>,
  share: <><path d="M14 4l7 7-7 7v-4c-6 0-9 2-11 6 0-8 4-12 11-12V4Z"/></>,
}
export function Icon({ name, ...props }: SVGProps<SVGSVGElement> & { name: Name }) {
  return <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>{paths[name]}</svg>
}
export function ProviderIcon({ name }: { name: string }) {
  if (name === 'Google') return <svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#4285f4" d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.4h6.5a5.6 5.6 0 0 1-2.4 3.7v2.9H20c2.3-2.1 3.5-5.1 3.5-8.7Z"/><path fill="#34a853" d="M12 24c3.2 0 5.9-1.1 8-3l-3.9-2.9c-1.1.7-2.5 1.2-4.1 1.2-3.1 0-5.7-2.1-6.6-4.9h-4v3A12 12 0 0 0 12 24Z"/><path fill="#fbbc05" d="M5.4 14.4a7.2 7.2 0 0 1 0-4.8v-3h-4a12 12 0 0 0 0 10.8l4-3Z"/><path fill="#ea4335" d="M12 4.7c1.7 0 3.3.6 4.5 1.8l3.4-3.4A11.5 11.5 0 0 0 12 0 12 12 0 0 0 1.4 6.6l4 3C6.3 6.8 8.9 4.7 12 4.7Z"/></svg>
  return <span className={'provider-logo '+name.toLowerCase()}>{name === 'Zalo' ? 'Zalo' : 'f'}</span>
}
