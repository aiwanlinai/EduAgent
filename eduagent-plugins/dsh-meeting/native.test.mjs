import assert from 'node:assert/strict'
import test from 'node:test'
import http from 'node:http'
import { once } from 'node:events'
import { mkdtemp, rm, readdir } from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { transcribe, externalAssist } from './native.js'

function wav(length = 320, meta = false) {
  const b = Buffer.alloc(44 + length + (meta ? 14 : 0))
  b.write('RIFF'); b.writeUInt32LE(b.length - 8, 4); b.write('WAVEfmt ', 8)
  b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22)
  b.writeUInt32LE(16000, 24); b.writeUInt32LE(32000, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34)
  b.write('data', 36); b.writeUInt32LE(length, 40); b.fill(23, 44, 44 + length)
  if (meta) { b.write('LIST', 44 + length); b.writeUInt32LE(6, 48 + length); b.write('secret', 52 + length) }
  return b
}
function env(t, settings) {
  for (const [name, value] of Object.entries(settings)) {
    const old = process.env[name]
    t.after(() => { if (old === undefined) delete process.env[name]; else process.env[name] = old })
    process.env[name] = value
  }
}
const audio = wav().toString('base64')

test('rejects invalid engines, languages, encodings, formats, chunk lengths and oversized audio before dispatch', async t => {
  const spy = t.mock.method(globalThis, 'fetch', () => { throw Error('unexpected call') })
  await assert.rejects(transcribe('other', 'auto', audio), /引擎/)
  await assert.rejects(transcribe('cloud', 'constructor', audio), /语言/)
  const cases = [audio + '#', '', wav(0), wav(1), wav(960002), wav(1025536)]
  for (const index of [0, 4, 8, 12, 16, 20, 22, 24, 28, 32, 34, 36, 40]) {
    const b = wav(); b[index] ^= 1; cases.push(b)
  }
  const duplicate = wav(320, true); duplicate.write('data', 364); cases.push(duplicate)
  const missingPad = wav(320, true); missingPad.writeUInt32LE(3, 368); cases.push(missingPad)
  for (const item of cases) await assert.rejects(transcribe('cloud', 'zh', item.toString('base64')), /PCM16/)
  await assert.rejects(transcribe('local', 'en', audio, { cli: './whisper', model: './model' }), /程序/)
  env(t, { VOLC_API_KEY: '' }); await assert.rejects(transcribe('cloud', 'en', audio), /VOLC_API_KEY/)
  assert.equal(spy.mock.callCount(), 0)
})

test('cloud sends sanitized PCM only, checks service status and never returns upstream errors', async t => {
  env(t, { VOLC_API_KEY: 'synthetic-secret' })
  const calls = []
  const response = code => new Response(JSON.stringify({ result: { text: '  内容 ' } }), { headers: { 'X-Api-Status-Code': code } })
  const spy = t.mock.method(globalThis, 'fetch', async (url, options) => { calls.push({ url, options }); return response('20000000') })
  for (const [lang, expected] of [['auto', undefined], ['zh', 'zh-CN'], ['en', 'en-US']]) {
    assert.equal(await transcribe('cloud', lang, wav(320, true).toString('base64')), '内容')
    const { url, options } = calls.at(-1)
    assert.equal(url, 'https://openspeech.bytedance.com/api/v3/auc/bigmodel/recognize/flash')
    assert.equal(options.redirect, 'error'); assert.equal(options.headers['X-Api-Key'], 'synthetic-secret')
    assert.equal(JSON.parse(options.body).audio.language, expected)
    assert.equal(JSON.parse(options.body).audio.data, audio)
  }
  spy.mock.mockImplementation(async () => response('500'))
  await assert.rejects(transcribe('cloud', 'auto', audio), /云端转写失败/)
  spy.mock.mockImplementation(async () => { throw Error('synthetic-secret') })
  await assert.rejects(transcribe('cloud', 'auto', audio), e => !String(e).includes('synthetic-secret'))
})

test('external text restricts endpoint/task/input and honors cancellation', async t => {
  env(t, { MEETING_CHAT_MODEL: 'test', MEETING_CHAT_URL: '', MEETING_CHAT_KEY: 'secret' })
  for (const url of ['http://example.org', 'https://user:pass@example.org', 'https://example.org?a=b', 'https://example.org/#fragment', 'file:///tmp']) {
    process.env.MEETING_CHAT_URL = url
    await assert.rejects(externalAssist('ask', 'hi'), /HTTPS/)
  }
  await assert.rejects(externalAssist('constructor', 'hi'), /文字任务/)
  await assert.rejects(externalAssist('ask', 'a'.repeat(60001)), /文字任务/)
  const signal = AbortSignal.abort('secret')
  await assert.rejects(externalAssist('ask', 'hi', signal), /取消/)
  await assert.rejects(transcribe('local', 'en', audio, { signal }), /取消/)
})

test('loopback handles text, blocks redirects and bounds chunked replies', async t => {
  const requests = []
  const server = http.createServer(async (req, res) => {
    let body = ''; for await (const chunk of req) body += chunk
    requests.push({ path: req.url, auth: req.headers.authorization, data: JSON.parse(body) })
    if (req.url === '/redirect') return res.writeHead(307, { location: '/leak' }).end()
    if (req.url === '/long') { res.write(' '.repeat(1048577)) }
    res.end(JSON.stringify({ choices: [{ message: { content: ' reply ' } }] }))
  })
  server.listen(0, '127.0.0.1'); await once(server, 'listening')
  t.after(() => { server.close(); server.closeAllConnections() })
  const base = `http://127.0.0.1:${server.address().port}`
  env(t, { MEETING_CHAT_MODEL: 'fixture', MEETING_CHAT_URL: base + '/chat', MEETING_CHAT_KEY: 'fake' })
  assert.equal(await externalAssist('minutes', 'test'), 'reply')
  assert.equal(requests[0].auth, 'Bearer fake'); assert.equal(requests[0].data.messages[1].content, 'test')
  for (const path of ['/redirect', '/long']) {
    process.env.MEETING_CHAT_URL = base + path
    await assert.rejects(externalAssist('zh', 'test'), /独立助手/)
  }
  assert.deepEqual(requests.map(x => x.path), ['/chat', '/redirect', '/long'])
})

test('local CLI failure cleans up private temporary WAV without leaking paths', async t => {
  const directory = await mkdtemp(join(tmpdir(), 'meeting-check-'))
  t.after(() => rm(directory, { recursive: true, force: true }))
  env(t, { TEMP: directory, TMP: directory, TMPDIR: directory })
  await assert.rejects(transcribe('local', 'zh', audio, { cli: process.execPath, model: process.execPath }), /本地转写失败/)
  assert.deepEqual(await readdir(directory), [])
})
