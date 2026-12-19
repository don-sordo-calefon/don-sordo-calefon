import express from 'express'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createApi } from './api'
import { ensureSchema } from './db'

const app = express()
const root = path.dirname(fileURLToPath(import.meta.url))
const publicDir = path.resolve(root, '../dist')
app.use(createApi())
app.use(express.static(publicDir, { index: false, maxAge: '1h' }))
app.get(/.*/, (_req, res) => res.sendFile(path.join(publicDir, 'index.html')))

const port = Number(process.env.PORT || 3000)
void ensureSchema().then(() => {
  app.listen(port, '0.0.0.0', () => console.log(`DonSordoCalefon server listening on ${port}`))
}).catch((error) => {
  console.error('Supabase Postgres connection failed:', error instanceof Error ? error.message : 'unknown error')
  process.exit(1)
})
