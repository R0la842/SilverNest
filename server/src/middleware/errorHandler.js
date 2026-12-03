export function notFound(req, res) {
  res.status(404).json({ message: 'Route not found', errors: [] })
}

export function errorHandler(err, req, res, next) {
  if (res.headersSent) return next(err)

  const status = err.status || 500
  if (status >= 500) console.error(err)

  let message = status >= 500 ? 'Something went wrong' : err.message
  if (err.type === 'entity.parse.failed') message = 'Invalid JSON'

  res.status(status).json({ message, errors: err.errors || [] })
}