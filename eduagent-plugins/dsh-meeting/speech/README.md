# 会议短句转写服务

本机单用户服务，不依赖 NextLine。它只接收已分段的 WAV，不自行录音，也不提供流式同传。默认不保存音频和转写，不记录请求内容。建议使用受支持的 Python 3.11+；启动、云端识别和合成测试只需要标准库。

## 启动（PowerShell）

在本目录下执行。按需要选一种或同时配置两个引擎。配置改变后重启服务。

```powershell
# 浏览器直接访问才需要；替换为实际可信页面的 location.origin，不带路径和尾斜杠
$env:MEETING_ORIGIN = 'http://127.0.0.1:6660'
# 可选：已有完整的本地模型时填写
$env:MEETING_MODEL_PATH = 'D:\Models\faster-whisper-small'
# 可选：使用豆包时通过安全方式注入 VOLC_API_KEY（PowerShell 7）
# $env:VOLC_API_KEY = Read-Host '火山语音 API Key' -MaskInput
python -B server.py
```

手动模式固定连 `http://127.0.0.1:8765`，只需填写随机生成的 `MEETING_TOKEN=` 后面的值。托管模式使用随机回环端口和原生 RPC，无需手填令牌。使用随包 Whisper 时，设置 `MEETING_WHISPER_DIR` 为包含可信 whisper-cli.exe、DLL 与 model.bin 的绝对目录，优先于 faster-whisper；每段音频与转写临时写入系统临时目录，正常结束时清理，异常退出可能残留。重启后随机值更新；不要截图、转发或记录终端输出。按 Ctrl+C 退出。用 `MEETING_PORT` 修改端口。若要自行管理令牌，启动前设置 `$env:MEETING_TOKEN = python -c "import secrets; print(secrets.token_urlsafe(32))"`，此时服务不会显示令牌；从同一安全来源向插件提供该值。只接受 32–128 位随机字母、数字、下划线、短横线，至少 10 种不同字符。不要使用口令、公开示例、云 API Key 或把密钥写入项目。

仅监听 IPv4 回环。**不要通过代理转发到公网或局域网**。无 `Origin` 的本机客户端可直接带令牌访问；默认拒绝带 Origin 的请求。`MEETING_ORIGIN` 只允许单一 HTTP(S) 来源的精确匹配，不支持 `*`、`null` 或 `file:`。浏览器仍可能要求本地网络权限。授权来源下的所有脚本都应可信。仅允许的来源可以不带令牌做预检。

## 引擎

- `local`：在独立虚拟环境中自行准备可用的 `faster-whisper`（如 `python -m pip install faster-whisper`）及已转换的 CTranslate2 多语言 Whisper 模型目录，使用本机磁盘绝对路径，至少包含 `config.json`、`model.bin` 和 `tokenizer.json` 以及该模型所需词表等。不要填模型名称、网络共享或 URL。首次调用才按 CPU/int8 加载并缓存，禁用 Hugging Face 在线下载；本地失败不转云。
- `cloud`：开通火山引擎豆包语音**录音文件识别极速版**，从[新版语音控制台](https://console.volcengine.com/speech/new/setting/apikeys?projectName=default)取得有对应权限的 `VOLC_API_KEY`，只在 Python 服务端配置。与本机 Bearer 令牌、方舟模型密钥不同。明确选择云端后，每段 PCM 重新封装为 WAV，经 HTTPS 发送至 `openspeech.bytedance.com`，可能计费。不要在未获参会者同意时上传。协议按[官方极速版参数](https://docs.volcengine.com/docs/doubao-voice/recording-file-recognition-lite-http)和[官方 Base64 示例](https://docs.volcengine.com/docs/doubao-voice/large-model-recording-file-lite-recognition-api)实现：`volc.bigasr.auc_turbo`，`audio.data`，`X-Api-Key`。`auto` 省略语种，适合中英文；`zh/en` 对应 `zh-CN/en-US`。云端套接字超时 20 秒，不跟随重定向，不自动重试。

## 接口和验证

两个引擎都未配置也可以先测连通性。在另一 PowerShell 窗口中输入服务的本机令牌（以下用 PowerShell 7）：

```powershell
$t = Read-Host '本机令牌' -MaskInput
$h = @{ Authorization = "Bearer $t" }
Invoke-RestMethod http://127.0.0.1:8765/health -Headers $h
$h['X-Engine'] = 'local'
$h['X-Language'] = 'zh'
Invoke-RestMethod http://127.0.0.1:8765/transcribe -Method Post -Headers $h -ContentType audio/wav -InFile .\sample.wav
```

- `GET /health` 返回 `{"ok":true,"local":false,"cloud":false}` 等；布尔值仅表示基本配置，不加载模型、不验证额度。
- `POST /transcribe`：必须带 `X-Engine: local|cloud`、`X-Language: auto|zh|en`，正文为单个二进制 `audio/wav`，标准 RIFF PCM16 小端、16 kHz、单声道、非空、最多 30 秒，总长最多 1,025,536 字节。返回 `{"text":"..."}`。
- `POST /assist`：独立可选模块，传 `application/json` 对象（UTF-8，最多 256 KiB），调用同目录 `assist.py` 的 `assist(payload)`，与语音引擎选择独立。仅本地识别不代表额外调用文字助手也离线。
- 所有业务接口必须携带 `Authorization: Bearer <本机令牌>`，POST 需准确 `Content-Length`，不接受压缩或分块。最多 8 条活动连接、3 个并发任务，本地推理串行，两种 POST 合计每分钟最多 90 次，读请求套接字空闲超时 8 秒。错误为 `{"error":"..."}`：401 令牌、403 来源或 Host、400/411/413/415 参数或正文、429 稍后重试、503 缺配置或依赖、502 引擎或助手失败。

运行 `python -B -m unittest -v test_server`：真实回环 HTTP + 内存合成 WAV，模拟模型、云端和助手，不需要真实账号或模型，不代表真实识别质量或外部服务已验收。
