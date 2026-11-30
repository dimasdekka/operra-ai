import { getEnv } from "../../shared/env"

export function officeLink(origin = location.origin): string {
  const url = new URL(getEnv("VITE_PUBLIC_APP_URL") || origin)
  if (!['https:', 'http:'].includes(url.protocol)) throw new Error('Alamat kantor harus berupa HTTP atau HTTPS.')
  url.pathname = '/app'
  url.search = ''
  url.hash = ''
  url.username = ''
  url.password = ''
  return url.href
}

export function localOnly(url: string): boolean {
  return ['localhost', '127.0.0.1', '[::1]'].includes(new URL(url).hostname)
}

export async function copyText(text: string): Promise<boolean> {
  try { await navigator.clipboard.writeText(text); return true } catch { return false }
}
