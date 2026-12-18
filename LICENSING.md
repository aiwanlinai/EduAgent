# 许可声明（LICENSING）

## 上游项目

EduAgent 基于 [DeepSeek Harness（DSH）](https://github.com/deepseek-ai/deepseek-harness) 构建，复用其 Agent 运行时与插件体系。

- DSH 上游许可证：**MIT**（npm 包 `license` 字段与仓库 LICENSE 文件一致，均为 MIT）
- EduAgent 当前钉定 DSH 版本：**0.2.3-alpha.3**（与发行包内置版本一致）。DSH `latest` 通道为 0.3.0-rc.1，上游处于 developer preview 阶段，明示可能存在兼容性破坏变更；升级前请核对上游 Release 说明并在测试环境验证。
- 使用 DSH 需遵守其 MIT 许可证条款，具体义务见 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)。

## 万麟原创贡献

EduAgent 项目原创贡献（插件、技能、教育场景组合、发行配置、文档等）采用 **MIT 许可证**，全文如下：

```
MIT License

Copyright (c) 2026 杭州万麟数潮信息技术有限公司

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

## 第三方组件

项目依赖的第三方组件保留各自许可证，完整清单与核对状态见 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)。
