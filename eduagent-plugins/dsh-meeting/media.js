// Browser ESM, also suitable for bundling into a single client module.
const RATE = 16000;
const FRAME = RATE / 50; // 20 ms
const LIMIT = RATE * 10;
const PROCESSOR = 'eduagent-meeting-pcm-v1';

const workletSource = `
  registerProcessor('${PROCESSOR}', class extends AudioWorkletProcessor {
    process(inputs) {
      const mono = inputs[0]?.[0];
      if (mono) {
        const samples = mono.slice();
        this.port.postMessage({ samples, time: currentTime }, [samples.buffer]);
      }
      return true; // Leave the output silent; never monitor the microphone.
    }
  });`;

function encodeWav(samples) {
  const bytes = new Uint8Array(44 + samples.length * 2);
  const view = new DataView(bytes.buffer);
  const tag = (offset, text) => {
    for (let i = 0; i < text.length; i++) bytes[offset + i] = text.charCodeAt(i);
  };
  tag(0, 'RIFF');
  view.setUint32(4, bytes.length - 8, true);
  tag(8, 'WAVEfmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, RATE, true);
  view.setUint32(28, RATE * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  tag(36, 'data');
  view.setUint32(40, bytes.length - 44, true);
  for (let i = 0; i < samples.length; i++) {
    const value = Math.min(1, Math.max(-1, samples[i]));
    view.setInt16(44 + i * 2, Math.round(value * (value < 0 ? 32768 : 32767)), true);
  }
  return bytes;
}

function segmenter(who, onChunk, onLevel) {
  const pcm = new Float32Array(LIMIT);
  let count = 0, quiet = 0, voiced = false, at = 0;
  function flush() {
    const size = count;
    const emit = voiced || (size && pcm.subarray(0, size).some(x => Math.abs(x) >= 0.012));
    count = quiet = 0;
    voiced = false;
    if (emit) onChunk({ who, wav: encodeWav(pcm.subarray(0, size)), at });
  }
  function push(samples, startMs) {
    for (let i = 0; i < samples.length; i++) {
      if (!count) at = Math.round(startMs + i * 1000 / RATE);
      pcm[count++] = samples[i];
      if (count % FRAME) continue;
      let sum = 0;
      for (let j = count - FRAME; j < count; j++) sum += pcm[j] ** 2;
      const rms = Math.sqrt(sum / FRAME);
      if (rms >= 0.012) {
        voiced = true;
        quiet = 0;
      } else if (!voiced) {
        count = 0; // Do not send silence-only chunks.
      } else {
        quiet += FRAME;
      }
      if (count === LIMIT || quiet >= RATE * 0.6) flush();
      onLevel(who, Math.min(1, rms * 4));
    }
  }
  return { push, flush };
}

// Invoke directly from a user's Start click. `at` is the first sample's epoch ms.
export async function startCapture({ mic, system, deviceId, onChunk, onError = () => {}, onLevel = () => {} }) {
  let context, paused = false, stopped = false, acceptFrom = 0;
  const channels = [];
  const devices = globalThis.navigator?.mediaDevices;
  const message = error => error?.message || String(error);
  const cleanup = fn => { try { fn(); } catch { /* continue releasing other resources */ } };
  function stop() {
    if (stopped) return;
    stopped = true;
    globalThis.removeEventListener?.('pagehide', stop);
    for (const ch of channels) {
      ch.track.removeEventListener('ended', ch.ended);
      cleanup(() => ch.track.stop());
      cleanup(() => ch.source?.disconnect());
      if (ch.node?.port) {
        ch.node.port.onmessage = null;
        ch.node.port.close();
        ch.node.onprocessorerror = null;
      } else if (ch.node) ch.node.onaudioprocess = null;
      cleanup(() => ch.node?.disconnect());
    }
    if (context) cleanup(() => context.close().catch(() => {}));
    for (const ch of channels) {
      try { ch.parts.flush(); } catch (e) { onError(message(e)); }
      onLevel(ch.who, 0);
    }
  }
  function fail(reason) {
    if (stopped) return;
    stop();
    onError(reason);
  }
  function add(stream, who) {
    const track = stream.getAudioTracks()[0];
    // Chromium requires video:true for the share picker. Discard video before
    // any graph is constructed; never access pixels or retain the display stream.
    for (const t of stream.getTracks()) if (t !== track || stopped) t.stop();
    if (stopped) throw new Error('采集已结束');
    if (!track) throw new Error(who === 'other' ? '未收到系统音频，请在共享窗口勾选共享音频。' : '未收到麦克风音频。');
    const ended = () => fail(who === 'other' ? '系统音频共享已结束' : '麦克风已断开');
    channels.push({ who, track, ended, parts: segmenter(who, onChunk, onLevel) });
    track.addEventListener('ended', ended);
    if (track.readyState === 'ended') throw new Error('音频设备已断开');
  }
  try {
    if (!mic && !system) throw new Error('请至少选择一种音频来源。');
    if (typeof onChunk !== 'function') throw new Error('缺少音频片段处理函数。');
    if (!devices || (system && !devices.getDisplayMedia) || (mic && !devices.getUserMedia)) {
      throw new Error('当前环境不支持所选音频采集，请检查浏览器权限与安全上下文。');
    }
    context = new AudioContext({ sampleRate: RATE }); // Web Audio resamples both sources.
    if (context.sampleRate !== RATE) throw new Error('音频环境不支持 16 kHz 采样。');
    globalThis.addEventListener?.('pagehide', stop);
    // The share picker needs transient user activation, before any await.
    if (system) add(await devices.getDisplayMedia({ video: true, audio: true, systemAudio: 'include' }), 'other');
    if (mic) add(await devices.getUserMedia({ video: false, audio: {
      ...(deviceId ? { deviceId: { exact: deviceId } } : {}),
      echoCancellation: true, noiseSuppression: true, channelCount: 1,
    } }), 'me');
    let worklet = false;
    if (context.audioWorklet && typeof AudioWorkletNode === 'function') {
      try {
        const url = URL.createObjectURL(new Blob([workletSource], { type: 'text/javascript' }));
        try { await context.audioWorklet.addModule(url); }
        finally { URL.revokeObjectURL(url); }
        worklet = true;
      } catch (e) {
        // Some desktop loaders disallow worklet module URLs.
        if (!context.createScriptProcessor) throw e;
      }
    }
    if (stopped) throw new Error('采集已结束');
    for (const ch of channels) {
      ch.source = context.createMediaStreamSource(new MediaStream([ch.track]));
      const consume = (samples, time) => {
        if (paused || stopped || time < acceptFrom) return;
        try { ch.parts.push(samples, Date.now() + (time - context.currentTime) * 1000); }
        catch (e) { fail(message(e)); }
      };
      if (worklet) {
        ch.node = new AudioWorkletNode(context, PROCESSOR, { channelCount: 1, channelCountMode: 'explicit' });
        ch.node.port.onmessage = ({ data }) => consume(data.samples, data.time);
        ch.node.onprocessorerror = () => fail('音频处理器异常');
      } else {
        ch.node = context.createScriptProcessor(1024, 1, 1);
        ch.node.onaudioprocess = ({ inputBuffer }) => consume(inputBuffer.getChannelData(0), context.currentTime - inputBuffer.length / RATE);
      }
      ch.source.connect(ch.node);
      ch.node.connect(context.destination);
    }
    await context.resume();
    if (stopped) throw new Error('采集已结束');
  } catch (error) {
    fail(message(error));
    throw error;
  }
  return {
    pause() {
      if (stopped || paused) return;
      paused = true;
      for (const ch of channels) ch.track.enabled = false;
      for (const ch of channels) {
        ch.parts.flush();
        onLevel(ch.who, 0);
      }
    },
    resume() {
      if (stopped || !paused) return;
      acceptFrom = context.currentTime;
      for (const ch of channels) ch.track.enabled = true;
      paused = false;
    },
    stop,
  };
}

export async function openOverlay() {
  let pip;
  try { pip = await globalThis.documentPictureInPicture?.requestWindow({ width: 500, height: 180 }); }
  catch { /* No popup, remote URL, or extra permission: fall back inside this page. */ }
  const doc = pip?.document ?? document;
  const panel = doc.createElement('section');
  panel.style.cssText = 'position:fixed;z-index:2147483647;background:#142138;color:white;padding:16px;border-radius:12px;overflow:auto;font:18px/1.5 system-ui;overflow-wrap:anywhere;white-space:pre-wrap;' +
    (pip ? 'inset:0' : 'bottom:24px;right:24px;width:min(440px,75vw);max-height:35vh');
  let size=18,mode=0,lines=[];
  const tools=doc.createElement('nav'),hint=doc.createElement('aside'),caption=doc.createElement('div');
  tools.style.cssText='display:flex;gap:6px;position:sticky;top:0;background:#142138;padding:0 0 8px';
  hint.style.cssText='color:#89e6cb;margin-bottom:6px;font-weight:600';
  caption.setAttribute('aria-live','polite');
  function paint(){
    caption.textContent=typeof lines==='string'?lines:lines.map(l=>mode===1?l.text:mode===2?l.translation||l.text:[l.text,l.translation].filter(Boolean).join('\n')).join('\n');
    caption.style.fontSize=hint.style.fontSize=size+'px';
  }
  function control(label,fn){
    const el=doc.createElement('button');el.textContent=label;
    el.style.cssText='border:1px solid #ffffff45;border-radius:6px;padding:3px 8px;font:13px system-ui;cursor:pointer;color:white;background:#253955';
    el.addEventListener('click',fn);tools.append(el);return el;
  }
  const display=control('双语',()=>{mode=(mode+1)%3;display.textContent=['双语','原文','译文优先'][mode];paint()});
  control('A−',()=>{size=Math.max(14,size-2);paint()});
  control('A+',()=>{size=Math.min(36,size+2);paint()});
  control('清除提词',()=>{hint.textContent=''});
  control('关闭字幕',close);
  panel.append(tools,hint,caption);
  doc.body.append(panel);
  let closed = false;
  function close() {
    if (closed) return;
    closed = true;
    globalThis.removeEventListener?.('pagehide', close);
    panel.remove();
    if (pip && !pip.closed) pip.close();
  }

  globalThis.addEventListener?.('pagehide', close);
  pip?.addEventListener('pagehide', () => { pip = null; close(); }, { once: true });
  return {
    update(text) {
      if (closed) return;
      lines=Array.isArray(text)?text:String(text??'');paint();
      panel.scrollTop = panel.scrollHeight;
    },
    hint(text){if(!closed)hint.textContent=String(text)},
    close,
  };
}
