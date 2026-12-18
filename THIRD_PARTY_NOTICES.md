# 第三方组件声明（THIRD_PARTY_NOTICES）

EduAgent 项目依赖的第三方组件保留各自许可证。本文件登记各组件的许可证、来源与用途，发布前随依赖清单更新。

## 组件清单

### DeepSeek Harness (DSH)

- 许可证：MIT（npm 包 `license` 字段核实）
- 版本：EduAgent 钉定 0.2.3-alpha.3；上游 latest 为 0.3.0-rc.1
- 来源：https://github.com/deepseek-ai/deepseek-harness
- 用途：Agent 运行时与插件体系底座（"everything-is-a-plugin" 架构）
- 修改说明：无（以依赖方式引入，未修改上游源码）
- 备注：DSH 为 developer preview 阶段，上游明示可能存在兼容性破坏变更；其第三方依赖许可证见上游仓库 THIRD_PARTY_NOTICES.md

## 登记格式

后续新增组件按以下格式登记：

```
### 组件名称
- 许可证：【许可证类型】
- 来源：【仓库地址或下载来源】
- 用途：【在本项目中的用途】
- 修改说明：【是否修改及修改内容，未修改则写"无"】
```

## 发布前核对清单

- [x] 核对 DSH 上游 LICENSE 原文并确认依赖方式合规
- [x] 核对各插件依赖的第三方包许可证（npm 依赖树）
- [x] 确认无 GPL/AGPL 等传染性许可证组件进入发行包
- [x] 品牌素材（logo）使用授权确认