export type FinancialSplit = {
  ratePercent: number
  commissionRateBps: number
  developerCommission: number
  reserveRatePercent?: number
  reserveRateBps?: number
  reserveAmount?: number
  technicianNet: number
  ownerNet: number
}

export function parseCommissionPercent(value: string | undefined) {
  const raw = value?.trim() || '10'
  if (!/^\d{1,3}(?:\.\d{1,2})?$/.test(raw)) throw new Error('COMISION_PORCENTAJE debe ser un porcentaje entre 0 y 100 con hasta dos decimales')
  const rate = Number(raw)
  if (!Number.isFinite(rate) || rate < 0 || rate > 100) throw new Error('COMISION_PORCENTAJE debe estar entre 0 y 100')
  return { ratePercent: rate, commissionRateBps: Math.round(rate * 100) }
}

export function parseReservePercent(value: string | undefined) {
  const raw = value?.trim() || '0'
  if (!/^\d{1,3}(?:\.\d{1,2})?$/.test(raw)) throw new Error('RESERVA_PORCENTAJE debe ser un porcentaje entre 0 y 100 con hasta dos decimales')
  const rate = Number(raw)
  if (!Number.isFinite(rate) || rate < 0 || rate > 100) throw new Error('RESERVA_PORCENTAJE debe estar entre 0 y 100')
  return { ratePercent: rate, rateBps: Math.round(rate * 100) }
}

export function splitApprovedAmount(amount: number, ratePercent: number, reservePercent = 0): FinancialSplit {
  if (!Number.isSafeInteger(amount) || amount < 0 || !Number.isFinite(ratePercent) || ratePercent < 0 || ratePercent > 100 || !Number.isFinite(reservePercent) || reservePercent < 0 || reservePercent > 100 || ratePercent + reservePercent > 100) {
    throw new Error('Monto o porcentaje de distribución inválido')
  }
  const commissionRateBps = Math.round(ratePercent * 100)
  const reserveRateBps = Math.round(reservePercent * 100)
  const developerCommission = Math.floor((amount * commissionRateBps) / 10_000)
  const reserveAmount = Math.floor((amount * reserveRateBps) / 10_000)
  const technicianNet = amount - developerCommission - reserveAmount
  return {
    ratePercent: commissionRateBps / 100,
    commissionRateBps,
    developerCommission,
    ...(arguments.length >= 3 ? { reserveRatePercent: reserveRateBps / 100, reserveRateBps, reserveAmount } : {}),
    technicianNet,
    ownerNet: technicianNet,
  }
}
