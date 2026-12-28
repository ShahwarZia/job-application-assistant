// Starts the finished build only for this PC. Without a host it would listen in the whole
// network. Nitro, the server of Nuxt, reads NITRO_HOST before HOST, so both are set.
process.env.HOST = process.env.NITRO_HOST = '127.0.0.1'
// Your own API. The demo has set its address already, from .env.demo.
process.env.NUXT_API_URL ??= 'http://127.0.0.1:8000'
await import('../.output/server/index.mjs')
