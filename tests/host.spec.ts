import { expect, test } from '@playwright/test'

test('another host name gets 400', async ({ request }) => {
  for (const path of ['/', '/api/setup']) {
    expect((await request.get(path)).status()).toBe(200)
    expect((await request.get(path, { headers: { Host: 'evil.example:3001' } })).status()).toBe(400)
  }
})
