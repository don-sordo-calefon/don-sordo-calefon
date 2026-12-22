import { createApi } from '../server/api.js'

// Vercel invoca esta función para /api/*; la lógica única de rutas vive en server/api.ts.
export default createApi()
