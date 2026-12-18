import base64
import http.client
import io
import json
import os
from pathlib import Path
import sys
import threading
import unittest
from unittest.mock import patch, Mock
import wave

import server


def sample(rate=16000, channels=1, width=2, size=3200):
    buf = io.BytesIO()
    with wave.open(buf, 'wb') as f:
        f.setparams((channels, width, rate, 0, 'NONE', ''))
        f.writeframes(bytes(size))
    return buf.getvalue()


class API(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.origin = 'http://127.0.0.1:6660'
        with patch.dict(os.environ, {'MEETING_ORIGIN': cls.origin}, clear=True):
            cls.s = server.SpeechServer(0)
        cls.thread = threading.Thread(target=cls.s.serve_forever, daemon=True)
        cls.thread.start()

    @classmethod
    def tearDownClass(cls):
        cls.s.shutdown()
        cls.s.server_close()
        cls.thread.join()

    def call(self, code, body=sample(), path='/transcribe', method='POST', **extra):
        headers = {'Authorization': 'Bearer ' + self.s.token, 'X-Engine': 'local',
                   'X-Language': 'auto', 'Content-Type': 'audio/wav', **extra}
        conn = http.client.HTTPConnection(*self.s.server_address, timeout=3)
        try:
            conn.request(method, path, body, headers)
            r = conn.getresponse()
            data = r.read()
            self.assertEqual(code, r.status, data)
            self.assertEqual(r.getheader('Access-Control-Allow-Origin'),
                             self.origin if extra.get('Origin') == self.origin else None)
            if data:
                value = json.loads(data)
                if code >= 400:
                    self.assertIn('error', value)
                return value
        finally:
            conn.close()

    def test_auth(self):
        self.call(401, Authorization='')
        self.call(401, None, '/health', 'GET', Authorization='Bearer wrong')
        self.assertEqual(self.call(200, None, '/health', 'GET'), {'ok': True, 'cloud': False, 'local': False})
        with patch.dict(os.environ, {'MEETING_TOKEN': 'x'*32}), self.assertRaises(SystemExit):
            server.get_token()

    def test_origin(self):
        self.call(403, Origin=self.origin+'.evil')
        self.call(204, None, method='OPTIONS', Origin=self.origin, Authorization='')
        with patch.object(self.s, 'origin', ''):
            self.call(403, Origin='null')
        self.call(403, Host='example.org')

    def test_audio(self):
        for bad in (b'abc', sample()[:-2], sample(channels=2), sample(width=1), sample(rate=8000),
                    sample(size=0), sample(size=960002)):
            self.call(400, bad)
        self.call(413, b'', **{'Content-Length': str(server.MAX_WAV+1)})
        self.call(415, **{'Content-Type': 'audio/mp3'})
        self.call(400, **{'X-Engine': 'invalid'})
        self.call(400, **{'X-Language': 'invalid'})
        self.call(503)
        self.call(503, **{'X-Engine': 'cloud'})
        with patch.object(self.s, 'allowed', return_value=False):
            self.call(429)

    def test_local(self):
        module = Mock()
        model = module.WhisperModel.return_value
        model.transcribe.return_value = ([Mock(text='英文'), Mock(text=' test')], None)
        with patch.dict(sys.modules, {'faster_whisper': module}), patch.dict(os.environ), \
                patch.object(self.s, 'directory', Path.cwd()), patch.object(self.s, 'model', None), \
                patch.object(self.s, 'local_configured', return_value=True):
            self.assertEqual(self.call(200), {'text': '英文 test'})
            self.assertIsNone(model.transcribe.call_args.kwargs['language'])
            self.call(200, **{'X-Language': 'en'})
            self.assertEqual(model.transcribe.call_args.kwargs['language'], 'en')
            module.WhisperModel.assert_called_once_with(str(Path.cwd()), local_files_only=True,
                                                         device='cpu', compute_type='int8')

    def test_cloud(self):
        with patch.object(self.s, 'key', 'synthetic-secret'), patch('http.client.HTTPSConnection') as https:
            c = https.return_value
            r = c.getresponse.return_value
            r.status = 200
            r.getheader.return_value = '20000000'
            r.read.return_value = b'{"result":{"text":"ok"}}'
            self.assertEqual(self.call(200, **{'X-Engine':'cloud', 'X-Language':'zh'}), {'text':'ok'})
            method, url, raw, headers = c.request.call_args.args
            self.assertEqual((method,url), ('POST','/api/v3/auc/bigmodel/recognize/flash'))
            self.assertEqual(headers['X-Api-Resource-Id'], 'volc.bigasr.auc_turbo')
            audio = json.loads(raw)['audio']
            self.assertEqual(audio['language'], 'zh-CN')
            self.assertEqual(base64.b64decode(audio['data']), sample())
            r.getheader.return_value = '45000001'
            self.call(502, **{'X-Engine':'cloud'})
            c.request.side_effect = RuntimeError('synthetic-secret')
            self.assertNotIn('synthetic-secret', self.call(502, **{'X-Engine':'cloud'})['error'])

    def test_assist(self):
        headers = {'Content-Type': 'application/json; charset=utf-8'}
        self.call(413, b'', '/assist', **headers, **{'Content-Length': '262145'})
        self.call(400, b'[]', '/assist', **headers)
        mod = Mock()
        with patch.dict(sys.modules, {'assist': mod}):
            mod.assist.return_value = {'text':'answer'}
            self.assertEqual(self.call(200, b'{}', '/assist', **headers), {'text':'answer'})
            mod.assist.side_effect = RuntimeError('synthetic-secret')
            self.assertNotIn('synthetic-secret', self.call(502, b'{}', '/assist', **headers)['error'])


if __name__ == '__main__':
    unittest.main()
