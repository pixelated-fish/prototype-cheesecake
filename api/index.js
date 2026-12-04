import app from '../server/index.js'

export default function handler(req, res) {
  const url = new URL(req.url, 'http://localhost')
  const route = url.searchParams.get('__path') || ''
  url.searchParams.delete('__path')
  req.url = `/api/${route}${url.search}`
  return app(req, res)
}
