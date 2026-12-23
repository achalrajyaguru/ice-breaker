import { createDemoApi } from './demo'
import { createHttpApi } from './http'

// No server configured (as on GitHub Pages) means demo mode.
const url = import.meta.env.VITE_API_URL as string | undefined
export const api = url ? createHttpApi(url) : createDemoApi()
