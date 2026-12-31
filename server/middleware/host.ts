// A website that you visit can let its own name point to your PC (DNS rebinding). Then
// your browser would let it read your letters. Its requests still carry its own name,
// so they stop here. The API can't see that, because it gets all requests from us.
const HOSTS = ['127.0.0.1', 'localhost']

export default defineEventHandler((event) => {
  const host = getRequestHeader(event, 'host')?.replace(/:\d+$/, '') ?? ''
  // A private network like Tailscale passes requests on with the name of your PC in it. So
  // NUXT_EXTRA_HOST allows one more name, and only the whole one: anybody can get a longer one.
  const { extraHost } = useRuntimeConfig(event)
  if (!HOSTS.includes(host) && (!extraHost || host !== extraHost)) throw createError({ statusCode: 400, statusMessage: 'Invalid host' })
})
