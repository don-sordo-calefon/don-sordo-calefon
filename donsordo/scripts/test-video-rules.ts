import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtemp, rm } from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { expiresAtFrom, fallbackDeclaredVideoDuration, inspectSilentVideo, MIN_CLIENT_VIDEO_SECONDS, VIDEO_TTL_MS } from '../server/video-validation'

const dir = await mkdtemp(join(tmpdir(), 'dsc-video-rules-'))
try {
  const short = join(dir, '59-seconds.mp4')
  const minimum = join(dir, '60-seconds.mp4')
  const audio = join(dir, 'with-audio.mp4')
  const makeSilent = (seconds: number, output: string) => execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-f', 'lavfi', '-i', 'color=c=black:s=64x64:r=1', '-t', String(seconds), '-an', '-c:v', 'mpeg4', '-q:v', '8', '-y', output])
  makeSilent(59, short)
  makeSilent(60, minimum)
  execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-f', 'lavfi', '-i', 'color=c=black:s=64x64:r=1', '-f', 'lavfi', '-i', 'sine=frequency=440:sample_rate=8000', '-t', '60', '-c:v', 'mpeg4', '-q:v', '8', '-c:a', 'aac', '-shortest', '-y', audio])
  const shortDuration = Math.floor(await inspectSilentVideo(short))
  const minimumDuration = Math.floor(await inspectSilentVideo(minimum))
  assert.equal(shortDuration, 59)
  assert.ok(shortDuration < MIN_CLIENT_VIDEO_SECONDS, 'A 59-second client clip must fail the business rule')
  assert.ok(minimumDuration >= MIN_CLIENT_VIDEO_SECONDS, 'A 60-second client clip must pass the business rule')
  await assert.rejects(() => inspectSilentVideo(audio), /contiene audio/)
  const missingFfprobe = Object.assign(new Error('ffprobe no instalado'), { code: 'ENOENT' })
  assert.equal(fallbackDeclaredVideoDuration(missingFfprobe, 60), 60, 'Use declared seconds only when ffprobe is missing')
  assert.equal(fallbackDeclaredVideoDuration(missingFfprobe, 59), 59, 'The API must still reject a fallback below one minute')
  assert.equal(fallbackDeclaredVideoDuration(new Error('archivo corrupto'), 60), null, 'Do not fallback for inspection errors other than missing ffprobe')
  assert.equal(VIDEO_TTL_MS, 5 * 24 * 60 * 60 * 1000)
  const uploadedAt = 1_800_000_000_000
  assert.equal(expiresAtFrom(uploadedAt) - uploadedAt, VIDEO_TTL_MS)
  console.log('OK: mínimo 60s; audio detectado rechaza; ENOENT usa solo duración declarada; otros errores rechazan; TTL de cinco días.')
} finally {
  await rm(dir, { recursive: true, force: true })
}
