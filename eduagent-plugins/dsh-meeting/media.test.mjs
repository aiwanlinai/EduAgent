import test from 'node:test';
import assert from 'node:assert/strict';
import { startCapture, openOverlay } from './media.js';

function stub(t, key, value) {
  const previous = Object.getOwnPropertyDescriptor(globalThis, key);
  Object.defineProperty(globalThis, key, { configurable: true, value });
  t.after(() => previous ? Object.defineProperty(globalThis, key, previous) : delete globalThis[key]);
}

function setup(t) {
  class Track extends EventTarget {
    enabled = true;
    stops = 0;
    stop() { this.stops++; }
  }
  const mic = new Track(), video = new Track(), system = new Track();
  const nodes = [], connected = [], chunks = [], errors = [], levels = [];
  const devices = {
    async getDisplayMedia() {
      return { getTracks: () => [video, system], getAudioTracks: () => [system] };
    },
    async getUserMedia(opts) {
      assert.deepEqual(opts.audio.deviceId, { exact: 'input-1' });
      return { getTracks: () => [mic], getAudioTracks: () => [mic] };
    },
  };
  stub(t, 'navigator', { mediaDevices: devices });
  stub(t, 'MediaStream', class { constructor(tracks) { this.tracks = tracks; } });
  class Node {
    connect() {}
    disconnect() { this.disconnected = true; }
  }
  const ctx = {
    sampleRate: 16000, currentTime: 1,
    createMediaStreamSource(stream) { connected.push(...stream.tracks); return new Node(); },
    audioWorklet: { async addModule(url) {
      assert.match(url, /^blob:/);
      const source = await (await fetch(url)).text();
      assert.match(source, /registerProcessor/);
      this.url = url;
    } },
    async resume() {}, async close() { this.closed = true; },
  };
  stub(t, 'AudioContext', class { constructor({ sampleRate }) { assert.equal(sampleRate, 16000); return ctx; } });
  stub(t, 'AudioWorkletNode', class extends Node {
    constructor(context, name, opts) {
      super();
      assert.equal(opts.channelCount, 1);
      this.port = { close() { this.closed = true; } };
      nodes.push(this);
    }
    send(length, value, time = ctx.currentTime) {
      this.port.onmessage({ data: { samples: new Float32Array(length).fill(value), time } });
    }
  });
  const start = (opts = {}) => startCapture({ mic: true, system: true, deviceId: 'input-1',
    onChunk: c => chunks.push(c), onLevel: (who, r) => levels.push([who, r]), onError: e => errors.push(e), ...opts });
  return { start, nodes, ctx, devices, connected, mic, video, system, chunks, errors, levels };
}

test('isolates tracks, releases video, cuts at silence, emits little-endian PCM16 WAV', async t => {
  const f = setup(t);
  const capture = await f.start();
  await assert.rejects(fetch(f.ctx.audioWorklet.url)); // Blob URL released
  assert.equal(f.video.stops, 1);
  assert.deepEqual(f.connected, [f.system, f.mic]);
  const [other, me] = f.nodes;
  other.send(32000, 0);
  me.send(128, -2);
  me.send(192, 2);
  me.send(9600, 0);
  assert.equal(f.chunks.length, 1);
  const { who, wav, at } = f.chunks[0];
  assert.equal(who, 'me');
  assert.ok(Math.abs(at - Date.now()) < 2000);
  assert.ok(wav instanceof Uint8Array);
  assert.equal(wav.length, 44 + 9920 * 2);
  const view = new DataView(wav.buffer);
  for (const [i, tag] of [[0, 'RIFF'], [8, 'WAVEfmt '], [36, 'data']]) {
    assert.equal(Buffer.from(wav.subarray(i, i + tag.length)).toString(), tag);
  }
  for (const [i, n] of [[4, wav.length - 8], [16, 16], [24, 16000], [28, 32000], [40, wav.length - 44]]) assert.equal(view.getUint32(i, true), n);
  for (const [i, n] of [[20, 1], [22, 1], [32, 2], [34, 16], [44, -32768], [300, 32767]]) assert.equal(view.getInt16(i, true), n);
  assert.ok(f.levels.every(([, n]) => n >= 0 && n <= 1));
  capture.stop();
  capture.stop();
  assert.ok(f.nodes.every(n => n.disconnected && n.port.closed && !n.port.onmessage));
  assert.ok(f.ctx.closed);
  assert.deepEqual([f.video.stops, f.system.stops, f.mic.stops], [1, 1, 1]);
});

test('10 second limit, pause flush, drop stale audio on resume, flush partial on stop', async t => {
  const f = setup(t);
  const capture = await f.start({ mic: false });
  const [node] = f.nodes;
  node.send(160128, 0.4);
  assert.equal(f.chunks[0].wav.length, 320044);
  capture.pause();
  assert.equal(f.system.enabled, false);
  node.send(640, 0.5);
  f.ctx.currentTime = 5;
  capture.resume();
  node.send(640, 0.5, 4);
  node.send(100, 0.4);
  capture.stop();
  assert.deepEqual(f.chunks.map(c => [c.who, c.wav.length]), [['other', 320044], ['other', 300], ['other', 244]]);
});

test('no audio track and denied microphone clean up all previously granted resources', async t => {
  const f = setup(t);
  f.devices.getDisplayMedia = async () => ({ getTracks: () => [f.video], getAudioTracks: () => [] });
  await assert.rejects(f.start(), /共享音频/);
  assert.equal(f.video.stops, 1);
  assert.ok(f.ctx.closed);
  const g = setup(t);
  g.devices.getUserMedia = async () => { throw new Error('denied'); };
  await assert.rejects(g.start(), /denied/);
  assert.deepEqual(g.errors, ['denied']);
  assert.equal(g.system.stops, 1);
  assert.ok(g.ctx.closed);
});

test('ending display share stops both tracks and reports once', async t => {
  const f = setup(t);
  const capture = await f.start();
  f.system.dispatchEvent(new Event('ended'));
  f.mic.dispatchEvent(new Event('ended'));
  capture.stop();
  assert.equal(f.errors.length, 1);
  assert.equal(f.mic.stops, 1);
  assert.ok(f.ctx.closed);
});

test('legacy Web Audio fallback records without a worklet', async t => {
  const f = setup(t);
  delete f.ctx.audioWorklet;
  const node = { connect() {}, disconnect() {} };
  f.ctx.createScriptProcessor = () => node;
  const capture = await f.start({ system: false });
  node.onaudioprocess({ inputBuffer: { length: 1024, getChannelData: () => new Float32Array(1024).fill(0.25) } });
  capture.stop();
  assert.equal(f.chunks[0].wav.length, 2092);
  assert.equal(node.onaudioprocess, null);
});

for (const pip of [true, false]) test(`overlay treats captions as plain text and closes safely (PiP=${pip})`, async t => {
  const elements = {};
  const doc = { body: { append() {} }, createElement(tag) {
    return elements[tag] = { style: {}, append() {}, addEventListener() {}, setAttribute() {}, remove() { this.removed = true; } };
  } };
  const win = { document: doc, addEventListener() {}, close() { this.closed = true; } };
  stub(t, 'document', doc);
  stub(t, 'documentPictureInPicture', { async requestWindow() { if (pip) return win; throw new Error('unavailable'); } });
  const overlay = await openOverlay();
  overlay.update('<img src=x>');
  overlay.close();
  overlay.close();
  overlay.update('ignored');
  assert.equal(elements.div.textContent, '<img src=x>');
  assert.equal(elements.section.removed, true);
  assert.equal(!!win.closed, pip);
});
