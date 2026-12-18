# 贡献指南（CONTRIBUTING）

感谢关注 EduAgent。欢迎贡献代码、插件、技能、文档和使用经验。

## 贡献方式

1. **提交 Issue**：Bug 报告、功能建议、文档问题请提交 [Issue](https://github.com/aiwanlinai/EduAgent/issues)，描述尽量附上复现步骤或场景。
2. **提交 Pull Request**：Fork 仓库 → 建分支 → 修改 → 提交 PR。PR 请说明改动动机与影响范围。
3. **插件与技能**：EduAgent 插件基于 DSH 插件体系开发，建议先阅读 [DSH 开发文档](https://github.com/deepseek-ai/deepseek-harness)，并给插件仓库加上 `dsh-plugin` topic 便于发现。

## 开发约定

- **场景优先**：贡献面向高校教学、科研、行政场景的能力时，请说明对应场景与使用者角色。
- **合规优先**：涉及数据访问、文件写入、外部调用的插件，须遵循 EduAgent 合规闭环设计（见 README「合规闭环」章节）：写操作需审批、调用留痕、答案带出处。
- **许可一致**：贡献代码采用与项目一致的 [MIT 许可证](LICENSING.md)；引入新依赖前请核对许可证兼容性（见 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)）。
- **文档同步**：新增或修改插件、技能时，同步更新 README 插件体系表与相关文档。

## 反馈渠道

- Issue：https://github.com/aiwanlinai/EduAgent/issues
- 商务与合作：19564113340（杭州万麟数潮信息技术有限公司）
- 产品官网：https://www.aiwanlin.com

## 行为准则

请以专业、尊重的方式参与社区讨论。对事不对人，欢迎不同背景的声音。