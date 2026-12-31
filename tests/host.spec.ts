import { spawn } from 'node:child_process'
import { expect, test } from '@playwright/test'

test('another host name gets 400', async ({ request }) => {
  for (const path of ['/', '/api/setup']) {
    expect((await request.get(path)).status()).toBe(200)
    expect((await request.get(path, { headers: { Host: 'evil.example:3001' } })).status()).toBe(400)
  }
})

test('NUXT_EXTRA_HOST allows one more name, and only the whole one', async ({ request, isMobile }) => {
  test.skip(isMobile, 'the server is the same for a phone')
  const url = 'http://127.0.0.1:3002'
  // The demo has no such name, so this is a second server. Not with scripts/serve.mjs: without an
  // address of the API, that one takes the real letters, and the build itself takes the demo.
  const server = spawn('node', ['.output/server/index.mjs'], {
    env: { PATH: process.env.PATH, NITRO_HOST: '127.0.0.1', NITRO_PORT: '3002', NUXT_EXTRA_HOST: 'my-pc.example' }, stdio: 'ignore',
  })
  try {
    const answer = async (host: string) => (await request.get(`${url}/api/setup`, { headers: { Host: host } })).status()
    await expect.poll(() => answer('127.0.0.1').catch(() => 0)).toBe(200)
    for (const host of ['my-pc.example', 'my-pc.example:8443']) expect(await answer(host), host).toBe(200)
    for (const host of ['example', 'pc.example', 'a.my-pc.example', 'my-pc.example.evil.example']) expect(await answer(host), host).toBe(400)
  }
  finally { server.kill() }
})
