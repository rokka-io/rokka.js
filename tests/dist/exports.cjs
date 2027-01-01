// Checks how the built package can be loaded. Needs `npm run compile` first.
const assert = require('assert')
const { join } = require('path')
const { pathToFileURL } = require('url')

const dist = join(__dirname, '../../dist')

const assertClient = client =>
  assert.strictEqual(typeof client.sourceimages.list, 'function')

const main = async () => {
  const rokka = require(join(dist, 'index.js'))
  assertClient(rokka({ apiKey: 'key' }))
  assertClient(rokka.default({ apiKey: 'key' }))
  assertClient(new rokka.Rokka({ apiKey: 'key' }))
  // Babel and TypeScript use this to find the default export
  assert.strictEqual(rokka.__esModule, true)

  const esm = await import(pathToFileURL(join(dist, 'index.js')).href)
  assertClient(esm.default({ apiKey: 'key' }))
  assertClient(new esm.Rokka({ apiKey: 'key' }))

  const umd = require(join(dist, 'index.umd.min.js'))
  assertClient(umd({ apiKey: 'key' }))
  assertClient(new umd.Rokka({ apiKey: 'key' }))

  console.log('dist exports ok')
}

main().catch(error => {
  console.error(error)
  process.exit(1)
})
