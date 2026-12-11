import assert from 'node:assert/strict'
import { createHmac } from 'node:crypto'
import { internalMercadoPagoStatus, matchesMercadoPagoOrder, trustedMercadoPagoLink, verifyMercadoPagoSignature } from '../server/mercadopago-rules'

const secret = 'secreto-de-prueba-local'
const dataId = '987654321'
const requestId = 'request-123'
const timestamp = '1704908010'
const manifest = `id:${dataId};request-id:${requestId};ts:${timestamp};`
const digest = createHmac('sha256', secret).update(manifest).digest('hex')
const signature = `ts=${timestamp},v1=${digest}`
assert.equal(verifyMercadoPagoSignature(signature, requestId, dataId, secret), true)
assert.equal(verifyMercadoPagoSignature(signature, 'otro-request', dataId, secret), false)
assert.equal(verifyMercadoPagoSignature(signature, requestId, '123', secret), false)
assert.equal(verifyMercadoPagoSignature(signature, requestId, dataId, ''), false)
assert.equal(verifyMercadoPagoSignature('malformada', requestId, dataId, secret), false)

const order = { id: 'order-uuid', amount: 45000 }
const payment = { id: 22, status: 'approved', external_reference: order.id, currency_id: 'CLP', transaction_amount: '45000' }
assert.equal(matchesMercadoPagoOrder(payment, order), true)
assert.equal(matchesMercadoPagoOrder({ ...payment, external_reference: 'otro' }, order), false)
assert.equal(matchesMercadoPagoOrder({ ...payment, transaction_amount: '45001' }, order), false)
assert.equal(matchesMercadoPagoOrder({ ...payment, currency_id: 'USD' }, order), false)
assert.equal(internalMercadoPagoStatus('approved'), 'authorized')
assert.equal(internalMercadoPagoStatus('in_process'), 'pending')
assert.equal(internalMercadoPagoStatus('rejected'), 'pending')
assert.equal(internalMercadoPagoStatus('charged_back'), 'refunded')
assert.equal(trustedMercadoPagoLink('https://www.mercadopago.cl/receipt/123'), 'https://www.mercadopago.cl/receipt/123')
assert.equal(trustedMercadoPagoLink('https://example.com/receipt/123'), null)
assert.equal(trustedMercadoPagoLink('javascript:alert(1)'), null)

console.log('Reglas Mercado Pago verificadas: HMAC, orden, CLP, estado y URL segura de voucher')
