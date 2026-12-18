<p align="center">
  <img src="assets/logo-mark.png" width="72" height="72" alt="EduAgent logo">
</p>

<h1 align="center">EduAgent</h1>

<p align="center"><strong>An institute-level AI knowledge space and agent platform built on DeepSeek Harness.</strong><br><sub>Knowledge retention · Agent collaboration · On-premises deployment</sub></p>

<div align="center">

[![License: MIT](https://img.shields.io/badge/license-MIT-3DA66B?style=flat-square)](LICENSING.md) [![DSH: 0.2.3-alpha.3](https://img.shields.io/badge/DSH-0.2.3--alpha.3-4169e1?style=flat-square)](https://github.com/deepseek-ai/deepseek-harness) [![Deploy: On-premises](https://img.shields.io/badge/deploy-on--premises-9f2636?style=flat-square)](#installation--usage) [![Status: Preview](https://img.shields.io/badge/status-v0.1.0--preview-orange?style=flat-square)](ROADMAP.md)

[简体中文](README.md) | **English**

[Product website](https://www.aiwanlin.com) · [Quick start](#installation--usage) · [Compliance](#compliance) · [Roadmap](ROADMAP.md) · [Contributing](CONTRIBUTING.md)

</div>

EduAgent is an AI knowledge space and agent platform for university schools and faculties, built by Hangzhou Wanlin Shuchao Information Technology Co., Ltd. on [DeepSeek Harness (DSH)](https://github.com/deepseek-ai/deepseek-harness). It brings institute-level knowledge retention, agent collaboration, and compute scheduling together into one closed loop on campus: knowledge is stored, found, and usable; agents get work done, leave an audit trail, and cite their sources.

**Fully supports on-premises deployment on campus servers — teaching data and knowledge bases never leave the campus network.** Normal model and tool calls still send the content needed for each task to the selected service; see [Data & Privacy](#data--privacy) for details.

## Architecture

EduAgent uses a three-layer architecture that answers three questions — store, use, and govern:

| Layer | Name | What it solves |
| --- | --- | --- |
| Layer 1 | Institute-level AI knowledge space | Retention and citation-grounded Q&A: drawings, design notes, coursework, and capstone projects go into one repository; answers come with sources |
| Layer 2 | Teaching / research / administrative agents | Scenario agents on top of the knowledge space: lesson prep, research, grade comparison, policy Q&A |
| Layer 3 | Compute scheduling API gateway | Unified model access and metering: multi-upstream load balancing, per-user per-model quotas; available as a standalone purchase |

The three layers can be built together or added layer by layer. If the university already runs a unified compute scheduling platform, the faculty knowledge space can integrate with it directly, avoiding duplicate investment.

## From DSH to an Education Distribution

DSH provides the agent runtime and plugin system (an "everything-is-a-plugin" architecture); EduAgent reuses upstream sessions, tools, browser, and file capabilities, and maintains common compositions for education scenarios. Schools and institutions connect their own models, business services, and branding through configuration and plugins, and integrate with Wanlin Shuchao's existing product lines (EasyClass, AI Knowledge Space, AI Interview Training Platform, etc.).

## Core Capabilities

Eight capabilities form a complete loop:

| Capability | Description |
| --- | --- |
| Local workspace | Pick a folder and let the AI read materials, edit documents, and run scripts directly; pick up where you left off |
| Creation Studio | Reports, spreadsheets, presentations, mind maps, quizzes, flashcards, audio/video — preview before download |
| Lesson prep & learning | Generate courseware, quizzes, and flashcards from course materials; answer questions against the school knowledge base |
| Research | Search DBLP and arXiv for papers with BibTeX and full text; claims are annotated with sources and items to verify |
| Office & scheduling | Compare spreadsheets and produce diff reports; connect campus calendars to see teaching weeks; ICS import/export and subscription |
| Models & accounts | Personal APIs and institution models via campus SSO in parallel, authorized by organization |
| Extensions | Selection annotation, side chat, local memory, mail assistant, decision scoring, connecting external agents |
| Learning space itself | Automatic collection of outputs, automatic sorting by major, restricted sharing (read-only off-campus, download restricted) |

For design and architecture education, AIGC multimodal creation tools (copywriting, images, video, music, 3D, image editing, AI voice-over, AI digital humans, ComfyUI workflows) and teaching management modules (organizations, courses, materials, assignments, class interaction, statistics) are also provided.

## Compliance

The core difference from general-purpose LLM assistants is five capabilities designed around the compliance requirements of university customers:

1. **Data stays on campus**: The entire system is deployed on campus servers; each session gets its own Docker sandbox with only the 7 required system capabilities, no privilege escalation, memory and process limits, and optional full network isolation.
2. **Permissions follow the organization**: RBAC inherits along the department tree; models, knowledge bases, and tools are authorized per user, user group, or department; only libraries the asker is authorized for are retrieved, and new faculty and students automatically get default permissions from their organizational relationships.
3. **Deliverable files**: The sandbox ships with an Office toolchain that generates Word, Excel, and PowerPoint, and can edit original files with tracked changes, comments, and recalculated formulas.
4. **Every step leaves a trail**: Write operations require human approval; every tool call gets a unique receipt and retries don't re-execute; run details can be replayed step by step; usage is metered per person per model.
5. **Answers must cite sources**: Every piece of evidence is registered with an ID; citations may only point to evidence registered in that turn; fabricated IDs are removed with an alert; skills can declare required tools and are rejected if unmet.

## Plugin System

The plugin directions below are based on Wanlin Shuchao's existing product capabilities and business plans, with status marked honestly. Plugins are maintained as independent packages and can be reused within their respective compatibility ranges.

| Plugin | What it does | Status |
| --- | --- | --- |
| Institutional login & model access | Sign in via campus SSO in the browser, discover models and renew automatically; supports private model services | Released |
| Knowledge Q&A (AI Knowledge Space integration) | Turn school documents into a citable knowledge base; answers point back to the source sentence by sentence; reuses Wanlin AI Knowledge Space capabilities | Released |
| Lesson prep & teaching creation (EasyClass integration) | Generate courseware, lesson plans, and quizzes from a topic, covering smart lesson prep through learning analytics; reuses EasyClass capabilities | Released |
| Interview training (AI Interview integration) | Simulated practice in conversational, video, and digital-human interview formats with per-dimension assessment reports; reuses AI Interview Training Platform capabilities | Released |
| Literature & material retrieval | Search DBLP and arXiv for papers with BibTeX and available full text; bring research materials into follow-up tasks | Released |
| Local memory | Manage local memory and retrieve conversation history so later tasks build on existing context; memory is managed on the local machine | Released |
| Automatic output collection | Students upload to personal spaces; the agent automatically fetches, classifies, and organizes by preset rules, sorted automatically by major | Released |

External models and business services must be configured by the institution; distribution packages do not include model quotas or private credentials.

## Installation & Usage

EduAgent is currently a preview release (v0.1.0-preview), delivered as an on-premises deployment with Docker / Kubernetes containerization, running on the campus intranet.

### 1. Run the base runtime

EduAgent is built on DSH. You can first start the base runtime following DSH's official instructions to verify your environment:

```bash
npx @deepseek-ai/dsh web
```

By default this opens the web UI at `http://127.0.0.1:3080`. For running from source, see the [DSH build guide](https://github.com/deepseek-ai/deepseek-harness).

**Version compatibility**: EduAgent currently pins DSH `0.2.3-alpha.3` (matching the version bundled in the distribution package). DSH upstream is in developer preview; the `latest` channel is `0.3.0-rc.1`, and upstream explicitly warns that breaking compatibility changes may occur. Before upgrading DSH, verify plugin and skill compatibility in a test environment — do not follow `latest` blindly.

### 2. Apply EduAgent distribution configuration

The EduAgent distribution provides a preconfigured combination of plugins and skills for education scenarios. Distribution packages ship with the first official release; track progress via this repository until then (see [Roadmap](ROADMAP.md)).

### 3. Connect models

| Service you have | How to start |
| --- | --- |
| School-owned model service | Fill in the model endpoint and credential reference in the admin console; connect via institutional SSO |
| Third-party model API | Fill in the API key, endpoint, and model in model settings |

### 4. Start using

Pick a folder on the campus server as your workspace, put teaching materials in it, and start chatting and creating. For example: "Generate a study guide from this lecture handout, then make five self-test questions." Preview outputs in Studio, select reply fragments to annotate, or open a side chat to ask follow-up questions.

## Institutional Adoption & Co-building

If you only need model connectivity, a configuration is enough; add plugins and skills when dedicated business scenarios require it. Institutions keep their existing campus authentication; accounts, model authorization, and quotas are managed by the corresponding services.

- **On-premises deployment**: The default delivery form for all products; data stays on campus.
- **SSO integration**: Supports campus unified identity authentication (SSO).
- **Procurement support**: Software copyright certificates, tender parameter documents, and construction proposals are available to support government and campus procurement processes.
- **Business inquiries**: Hangzhou Wanlin Shuchao Information Technology Co., Ltd.

Contributions of code, plugins, skills, documentation, and usage experience are welcome — see [Contributing](CONTRIBUTING.md). File requests and feedback in [Issues](https://github.com/aiwanlinai/EduAgent/issues).

## Detailed Documentation

| Document | Contents |
| --- | --- |
| [Licensing](LICENSING.md) | Upstream DSH license, Wanlin original contributions license, and IP ownership |
| [Third-party notices](THIRD_PARTY_NOTICES.md) | Third-party component list and license verification status |
| [Contributing](CONTRIBUTING.md) | How to contribute, plugin development guide, and feedback channels |
| [Roadmap](ROADMAP.md) | Three-layer build path and plugin release cadence |
| [Product website](https://www.aiwanlin.com) | Product lines, customer cases, and contact information |

## Data & Privacy

Sessions, workspace references, and memory are managed on campus servers. The EduAgent distribution disables the following DSH telemetry capabilities:

| Telemetry capability | Distribution policy |
| --- | --- |
| Extra session logs | Session log uploads attached to model requests are disabled |
| Product behavior & device analytics | Product behavior and device information reporting is disabled |
| Plugin inventory | Plugin package name and version reporting is disabled |
| Official session feedback | The official feedback entry and its session context upload channel are disabled |

**Normal service calls still go online.** When using remote models, search, or other networked tools, the corresponding services receive the data needed to complete the task. Data handling rules follow the selected service; plugins you add yourself or distributions you customize must be reviewed for their actual behavior.

**Diagnostic files are shared only at the user's discretion.** Exporting diagnostic files does not automatically submit anything to maintainers; review the content before sharing.

## License

EduAgent original contributions are licensed under the [MIT License](LICENSING.md), built on [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) (MIT). Third-party components retain their respective licenses; see [Third-party notices](THIRD_PARTY_NOTICES.md).

---

**Hangzhou Wanlin Shuchao Information Technology Co., Ltd.**