import { createHmac, timingSafeEqual } from 'node:crypto'

export type MercadoPagoPayment = {
  id: string | number
  status: string
  external_reference?: string | null
  transaction_amount?: number | string | null
  currency_id?: string | null
  transaction_details?: { external_resource_url?: string | null } | null
}

export function verifyMercadoPagoSignature(
  signature: string | undefined,
  requestId: string | undefined,
  dataId: string | undefined,
  secret: string,
) {
  if (!signature || !requestId || !dataId || !secret) return false
  const parts = new Map(signature.split(',').map((part) => {
    const separator = part.indexOf('=')
    return separator < 0 ? ['', ''] : [part.slice(0, separator).trim(), part.slice(separator + 1).trim()]
  }))
  const timestamp = parts.get('ts') || ''
  const receivedHex = parts.get('v1') || ''
  if (!/^\d{1,20}$/.test(timestamp) || !/^[a-f\d]{64}$/i.test(receivedHex)) return false

  const manifest = `id:${dataId.toLowerCase()};request-id:${requestId};ts:${timestamp};`
  const expected = createHmac('sha256', secret).update(manifest).digest()
  const received = Buffer.from(receivedHex, 'hex')
  return received.length === expected.length && timingSafeEqual(received, expected)
}

export function matchesMercadoPagoOrder(payment: MercadoPagoPayment, order: { id: string; amount: number }) {
  const amount = Number(payment.transaction_amount)
  return Boolean(String(payment.id || '').trim())
    && String(payment.external_reference || '') === order.id
    && payment.currency_id === 'CLP'
    && Number.isSafeInteger(amount)
    && amount === order.amount
}

export function internalMercadoPagoStatus(status: string) {
  if (status === 'approved') return 'authorized'
  if (status === 'refunded' || status === 'charged_back') return 'refunded'
  return 'pending'
}

export function trustedMercadoPagoLink(value: unknown) {
  if (typeof value !== 'string' || !value) return null
  try {
    const url = new URL(value)
    const host = url.hostname.toLowerCase()
    if (url.protocol !== 'https:' || !(host === 'mercadopago.cl' || host.endsWith('.mercadopago.cl') || host === 'mercadopago.com' || host.endsWith('.mercadopago.com'))) return null
    return url.toString()
  } catch { return null }
}
