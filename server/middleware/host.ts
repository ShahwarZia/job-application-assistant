// A website that you visit can let its own name point to your PC (DNS rebinding). Then
// your browser would let it read your letters. Its requests still carry its own name,
// so they stop here. The API can't see that, because it gets all requests from us.
const HOSTS = new Set(['127.0.0.1', 'localhost'])

export default defineEventHandler((event) => {
  const host = getRequestHeader(event, 'host')?.replace(/:\d+$/, '') ?? ''
  if (!HOSTS.has(host)) throw createError({ statusCode: 400, statusMessage: 'Invalid host' })
})
