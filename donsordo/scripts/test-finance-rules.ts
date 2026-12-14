import assert from 'node:assert/strict'
import { parseCommissionPercent, splitApprovedAmount } from '../server/finance-rules'

assert.deepEqual(parseCommissionPercent(undefined), { ratePercent: 10, commissionRateBps: 1000 })
assert.deepEqual(parseCommissionPercent('12.5'), { ratePercent: 12.5, commissionRateBps: 1250 })
assert.deepEqual(splitApprovedAmount(45_000, 10), { ratePercent: 10, commissionRateBps: 1000, developerCommission: 4_500, ownerNet: 40_500 })
assert.deepEqual(splitApprovedAmount(99, 10), { ratePercent: 10, commissionRateBps: 1000, developerCommission: 9, ownerNet: 90 })
assert.deepEqual(splitApprovedAmount(1_000, 0), { ratePercent: 0, commissionRateBps: 0, developerCommission: 0, ownerNet: 1_000 })
assert.throws(() => parseCommissionPercent('101'))
assert.throws(() => parseCommissionPercent('-1'))
assert.throws(() => parseCommissionPercent('10.123'))

console.log('Reglas financieras verificadas: tasa, redondeo CLP y saldo neto')
