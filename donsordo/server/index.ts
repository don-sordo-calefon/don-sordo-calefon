// @ts-nocheck
import express from 'express'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createApi } from './api.js'
import { ensureSchema } from './db.js'

const app = express()
const root = path.dirname(fileURLToPath(import.meta.url))
const publicDir = path.resolve(root, '../dist')
app.use(createApi())
app.use(express.static(publicDir, { index: false, maxAge: '1h' }))
app.get(/.*/, (_req, res) => res.sendFile(path.join(publicDir, 'index.html')))

export default app
