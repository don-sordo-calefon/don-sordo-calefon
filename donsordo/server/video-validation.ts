import { execFile } from 'node:child_process'

export const VIDEO_TTL_MS = 5 * 24 * 60 * 60 * 1000
export const MIN_CLIENT_VIDEO_SECONDS = 60

export function expiresAtFrom(uploadedAt: number) {
  return uploadedAt + VIDEO_TTL_MS
}

export async function inspectSilentVideo(filePath: string) {
  const output = await new Promise<string>((resolve, reject) => {
    execFile('ffprobe', ['-v', 'error', '-show_entries', 'format=duration:stream=codec_type', '-of', 'json', filePath], { timeout: 20_000, maxBuffer: 1024 * 1024 }, (error, stdout) => {
      if (error) reject(error)
      else resolve(stdout)
    })
  })
  const metadata = JSON.parse(output) as { format?: { duration?: string }; streams?: Array<{ codec_type?: string }> }
  if ((metadata.streams || []).some((stream) => stream.codec_type === 'audio')) throw new Error('Este archivo contiene audio; selecciona o graba un video sin sonido.')
  const duration = Number(metadata.format?.duration)
  if (!Number.isFinite(duration) || duration <= 0) throw new Error('Duración de video no reconocida')
  return duration
}
