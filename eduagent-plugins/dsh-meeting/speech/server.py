"""Loopback ASR for EduAgent. No model downloads, no engine fallback."""
import base64
import http.client
import io
import json
import os
from pathlib import Path
import re
import secrets
import struct
import threading
import importlib.util
import time
import uuid
import wave
from collections import deque
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

MAX_WAV = 30 * 32000 + 65536
MAX_JSON = 256 * 1024
LANG = {'zh': 'zh-CN', 'en': 'en-US', 'auto': None}


def get_token():
    value = os.getenv('MEETING_TOKEN')
    if value is None:
        return secrets.token_urlsafe(32)
    if not re.fullmatch(r'[A-Za-z0-9_-]{32,128}', value) or len(set(value)) < 10:
        raise SystemExit('MEETING_TOKEN: use 32-128 random URL-safe characters')
    return value


def normalize(data):
    # Only forward PCM, never optional metadata/trailing chunks to the provider.
    if data[:4] != b'RIFF' or data[8:12] != b'WAVE' or int.from_bytes(data[4:8], 'little') != len(data)-8:
        raise ValueError
    pos = 12
    fmt = pcm = None
    while pos < len(data):
        kind, size = struct.unpack_from('<4sI', data, pos)
        pos += 8
        if pos + size > len(data):
            raise ValueError
        if kind == b'fmt ':
            if fmt is not None or size < 16:
                raise ValueError
            fmt = struct.unpack_from('<HHIIHH', data, pos)
        if kind == b'data':
            if pcm is not None or not 0 < size <= 30 * 32000 or size % 2:
                raise ValueError
            pcm = data[pos:pos+size]
        pos += size + size % 2
    if pos != len(data) or fmt != (1, 1, 16000, 32000, 2, 16) or pcm is None:
        raise ValueError
    buf = io.BytesIO()
    with wave.open(buf, 'wb') as out:
        out.setparams((1, 2, 16000, 0, 'NONE', ''))
        out.writeframes(pcm)
    return buf.getvalue()


def cloud(wav, language, key):
    audio = {'format': 'wav', 'data': base64.b64encode(wav).decode('ascii')}
    if LANG[language]:
        audio['language'] = LANG[language]
    body = {'user': {'uid': 'eduagent'}, 'audio': audio, 'request': {'model_name': 'bigmodel'}}
    headers = {'Content-Type': 'application/json', 'X-Api-Key': key,
               'X-Api-Resource-Id': 'volc.bigasr.auc_turbo',
               'X-Api-Request-Id': str(uuid.uuid4()), 'X-Api-Sequence': '-1'}
    conn = http.client.HTTPSConnection('openspeech.bytedance.com', timeout=20)
    try:
        conn.request('POST', '/api/v3/auc/bigmodel/recognize/flash', json.dumps(body), headers)
        response = conn.getresponse()
        if response.status != 200 or response.getheader('X-Api-Status-Code') != '20000000':
            raise RuntimeError
        raw = response.read(1048577)
        if len(raw) > 1048576:
            raise RuntimeError
        text = json.loads(raw)['result']['text']
        if not isinstance(text, str):
            raise RuntimeError
        return text.strip()
    finally:
        conn.close()


class SpeechServer(ThreadingHTTPServer):
    allow_reuse_address = False
    request_queue_size = 8

    def __init__(self, port):
        self.token = get_token()
        self.origin = os.getenv('MEETING_ORIGIN', '')
        if self.origin and not re.fullmatch(r'https?://[a-zA-Z0-9.-]+(:[0-9]{1,5})?', self.origin):
            raise SystemExit('MEETING_ORIGIN must be a single HTTP(S) origin without trailing slash')
        self.key = os.getenv('VOLC_API_KEY', '').strip()
        self.directory = Path(os.getenv('MEETING_MODEL_PATH', ''))
        self.cli = Path(os.getenv('MEETING_WHISPER_DIR', ''))
        self.model = None
        self.clients = threading.BoundedSemaphore(8)
        self.jobs = threading.BoundedSemaphore(3)
        self.local_lock = threading.Lock()
        self.lock = threading.Lock()
        self.requests = deque()
        super().__init__(('127.0.0.1', port), Handler)

    def process_request(self, request, client_address):
        if not self.clients.acquire(False):
            self.shutdown_request(request)
            return
        try:
            super().process_request(request, client_address)
        except Exception:
            self.clients.release()
            raise

    def process_request_thread(self, *args):
        try:
            super().process_request_thread(*args)
        finally:
            self.clients.release()

    def allowed(self):
        with self.lock:
            now = time.monotonic()
            while self.requests and self.requests[0] <= now - 60:
                self.requests.popleft()
            if len(self.requests) >= 90:
                return False
            self.requests.append(now)
            return True

    def local_configured(self):
        if self.cli.is_absolute():
            return all((self.cli / f).is_file() for f in ('whisper-cli.exe', 'model.bin'))
        return self.directory.is_absolute() and all((self.directory / f).is_file()
            for f in ('model.bin', 'config.json', 'tokenizer.json'))

    def local(self, wav, language):
        with self.local_lock:
            if self.cli.is_absolute():
                import tempfile, subprocess
                with tempfile.TemporaryDirectory(prefix='edu-meeting-') as tmp:
                    src = Path(tmp) / 'segment.wav'
                    src.write_bytes(wav)
                    with tempfile.TemporaryFile(dir=tmp) as output:
                        subprocess.run([str(self.cli / 'whisper-cli.exe'), '-m', str(self.cli / 'model.bin'),
                                        '-l', language, '-nt', '-f', src.name],
                                       stdin=subprocess.DEVNULL, stdout=output, stderr=subprocess.DEVNULL,
                                       env={k:v for k,v in os.environ.items() if k.upper() in ('SYSTEMROOT','TEMP','TMP','WINDIR','NUMBER_OF_PROCESSORS')},
                                       cwd=tmp, timeout=45, check=True, creationflags=getattr(subprocess,'CREATE_NO_WINDOW',0))
                        output.seek(0)
                        return output.read().decode('utf-8-sig').strip()
            if self.model is None:
                os.environ['HF_HUB_OFFLINE'] = '1'
                from faster_whisper import WhisperModel
                self.model = WhisperModel(str(self.directory), local_files_only=True,
                                          device='cpu', compute_type='int8')
            segments, _ = self.model.transcribe(io.BytesIO(wav), beam_size=1,
                language=None if language == 'auto' else language, condition_on_previous_text=False)
            return ''.join(s.text for s in segments).strip()


class Handler(BaseHTTPRequestHandler):
    timeout = 8

    def log_message(self, *args):
        pass  # Do not log URLs, transcripts or credentials.

    def reply(self, status, obj):
        self.close_connection = True
        data = json.dumps(obj).encode() if obj is not None else b''
        self.send_response(status)
        if self.server.origin and self.headers.get_all('Origin') == [self.server.origin]:
            self.send_header('Access-Control-Allow-Origin', self.server.origin)
            self.send_header('Vary', 'Origin')
            if status == 204:
                self.send_header('Access-Control-Allow-Methods', 'POST, GET')
                self.send_header('Access-Control-Allow-Headers', 'Authorization, Content-Type, X-Engine, X-Language')
        self.send_header('Cache-Control', 'no-store')
        self.send_header('Connection', 'close')
        self.send_header('Content-Type', 'application/json; charset=utf-8')
        self.send_header('Content-Length', str(len(data)))
        self.end_headers()
        self.wfile.write(data)
        # Windows may reset a socket closed with unread body bytes. Only drain
        # a bounded, already incoming body after an early rejection.
        if status >= 400 and not getattr(self, 'body_read', False):
            length = self.headers.get('Content-Length', '')
            if re.fullmatch('[0-9]{1,10}', length) and 0 < int(length) <= MAX_WAV:
                self.connection.settimeout(0.1)
                try:
                    self.rfile.read(int(length))
                except OSError:
                    pass

    def fail(self, status, message):
        self.reply(status, {'error': message})

    def dispatch(self):
        s = self.server
        if self.headers.get_all('Host') != ['127.0.0.1:' + str(s.server_port)]:
            return self.fail(403, 'invalid host')
        if 'Origin' in self.headers and (not s.origin or self.headers.get_all('Origin') != [s.origin]):
            return self.fail(403, 'origin denied')
        if self.command == 'OPTIONS' and 'Origin' in self.headers:
            return self.reply(204, None)
        auth = self.headers.get_all('Authorization', [])
        if len(auth) != 1 or not secrets.compare_digest(auth[0].encode(), ('Bearer '+s.token).encode()):
            return self.fail(401, 'unauthorized')
        if self.command == 'GET' and self.path == '/health':
            configured = s.local_configured()
            missing = configured and not s.cli.is_absolute() and importlib.util.find_spec('faster_whisper') is None
            return self.reply(200, {'ok': True, 'local': configured and not missing,
                                    **({'missingRuntime': True} if missing else {}), 'cloud': bool(s.key)})
        if self.command != 'POST' or self.path not in ('/assist', '/transcribe'):
            return self.fail(404, 'not found')
        is_assist = self.path == '/assist'
        if any(len(self.headers.get_all(k, [])) > 1 for k in ('Content-Length','Content-Type','X-Engine','X-Language')) or 'Transfer-Encoding' in self.headers or 'Content-Encoding' in self.headers:
            return self.fail(400, 'invalid headers')
        if self.headers.get_content_type() != ('application/json' if is_assist else 'audio/wav'):
            return self.fail(415, 'invalid content type')
        length = self.headers.get('Content-Length', '')
        if not re.fullmatch('[0-9]{1,10}', length) or not int(length):
            return self.fail(411, 'positive Content-Length required')
        if int(length) > (MAX_JSON if is_assist else MAX_WAV):
            return self.fail(413, 'body too large')
        if not s.allowed() or not s.jobs.acquire(False):
            return self.fail(429, 'busy or rate limited')
        try:
            self.body_read = True
            body = self.rfile.read(int(length))
            if len(body) != int(length):
                return self.fail(400, 'incomplete body')
            if is_assist:
                return self.assist_request(body)
            engine, language = self.headers.get('X-Engine'), self.headers.get('X-Language')
            if engine not in ('local', 'cloud') or language not in LANG:
                return self.fail(400, 'invalid engine or language')
            try:
                wav = normalize(body)
            except (ValueError, struct.error):
                return self.fail(400, 'expected 16 kHz mono PCM16 WAV, max 30 s')
            if engine == 'local' and not s.local_configured():
                return self.fail(503, 'set MEETING_MODEL_PATH to a complete local model')
            if engine == 'cloud' and not s.key:
                return self.fail(503, 'set VOLC_API_KEY')
            try:
                text = s.local(wav, language) if engine == 'local' else cloud(wav, language, s.key)
            except ImportError:
                return self.fail(503, 'faster-whisper unavailable')
            except Exception:
                return self.fail(502, engine + ' transcription failed')
            return self.reply(200, {'text': text})
        finally:
            s.jobs.release()

    def assist_request(self, body):
        try:
            payload = json.loads(body.decode('utf-8'))
            if not isinstance(payload, dict):
                raise ValueError
            from assist import assist
            answer = assist(payload)
            if not isinstance(answer, dict):
                raise RuntimeError
        except (ValueError, RecursionError):
            return self.fail(400, 'invalid assist request')
        except Exception:
            return self.fail(502, 'assist unavailable')
        self.reply(200, answer)

    def handle_api(self):
        try:
            self.dispatch()
        except (ConnectionError, TimeoutError):
            self.close_connection = True
        except Exception:
            self.fail(500, 'internal error')

    do_GET = do_POST = do_OPTIONS = handle_api


if __name__ == '__main__':
    with SpeechServer(int(os.getenv('MEETING_PORT', '8765'))) as server:
        if os.getenv('MEETING_MANAGED') == '1':
            import sys
            sys.path.insert(0, str(Path(__file__).resolve().parent))
            def monitor_parent():
                sys.stdin.buffer.read(1)
                server.shutdown()
            threading.Thread(target=monitor_parent, daemon=True).start()
        print(f'http://127.0.0.1:{server.server_port}', flush=True)
        if 'MEETING_TOKEN' not in os.environ:
            print('MEETING_TOKEN=' + server.token, flush=True)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass
