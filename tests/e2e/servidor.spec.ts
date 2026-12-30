import { expect, test } from '@playwright/test'

test.skip(({ viewport }) => viewport?.width !== 1440, 'No depende del tamaño')

test('la API de verdad rechaza a quien no tiene sesión', async ({ request }) => {
  for (const ruta of ['/api/inicio', '/api/admin/cuentas']) {
    const r = await request.get(ruta, { headers: { Authorization: 'Bearer a.b.c' } })
    expect(r.status(), ruta).toBe(401)
    expect(r.headers()['cache-control']).toBe('no-store')
  }
  expect((await request.get('/api/otra-cosa')).status()).toBe(401)
})
test('las páginas llevan las cabeceras de seguridad', async ({ request }) => {
  const h = (await request.get('/')).headers()
  expect(h['content-security-policy']).toContain("default-src 'none'")
  expect(h['content-security-policy']).not.toContain('unsafe')
  expect(h['strict-transport-security']).toContain('max-age')
  expect(h['x-content-type-options']).toBe('nosniff')
})
