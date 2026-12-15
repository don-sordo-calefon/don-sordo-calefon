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

// En Vercel (serverless) NO se usa app.listen.
// Solo exportamos la app para que Vercel la ejecute.
export default app
