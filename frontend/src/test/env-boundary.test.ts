import { describe, expect, it } from 'vitest'
import configSource from '../../vite.config.ts?raw'

const sources = import.meta.glob('../**/*.{ts,tsx,css}', {
  query: '?raw',
  import: 'default',
  eager: true,
})

function isProductSource(file: string): boolean {
  return !file.includes('.test.') && !file.endsWith('/setup.ts')
}

describe('client environment boundary', () => {
  it('does not reference a bundled token or API base URL from src', () => {
    const files = Object.entries(sources).filter(([file]) =>
      isProductSource(file),
    )
    expect(files.length).toBeGreaterThan(0)

    for (const [file, text] of files) {
      expect(typeof text, file).toBe('string')
      expect(text, file).not.toMatch(/VITE_/)
      expect(text, file).not.toMatch(/import\.meta\.env/)
      expect(text, file).not.toMatch(/API_TOKEN/)
      expect(text, file).not.toMatch(/API_PROXY_TARGET/)
    }
  })

  it('calls relative /api paths from the client', () => {
    const client = Object.entries(sources).find(([file]) =>
      file.endsWith('/api/client.ts'),
    )?.[1]
    expect(client).toContain("const API_ROOT = '/api'")
    expect(client).not.toMatch(/https?:\/\//)
  })

  it('keeps the proxy token in the dev server config', () => {
    expect(configSource).toContain("loadEnv(mode, process.cwd(), '')")
    expect(configSource).toContain('API_TOKEN')
    expect(configSource).toContain('API_PROXY_TARGET')
    expect(configSource).toContain('Authorization')
    expect(configSource).not.toMatch(/VITE_/)
  })
})
