<p align="center">
  <img src="assets/eduagent/mark.svg" width="72" height="72" alt="EduAgent logo">
</p>

<h1 align="center">EduAgent</h1>

<p align="center"><strong>An AI knowledge space and agent platform for university colleges, built on DeepSeek Harness.</strong><br><sub>Knowledge retention · Agent collaboration · Private deployment</sub></p>

<div align="center">

[![License: MIT](https://img.shields.io/badge/license-MIT-3DA66B?style=flat-square)](LICENSING.md) [![DSH: 0.2.2](https://img.shields.io/badge/DSH-0.2.2-4169e1?style=flat-square)](https://github.com/deepseek-ai/deepseek-harness) [![Deploy: Private](https://img.shields.io/badge/deploy-Private-9f2636?style=flat-square)](#installation-and-use) [![Status: Preview](https://img.shields.io/badge/status-v0.1.0--preview-orange?style=flat-square)](ROADMAP.md)

[简体中文](README.md) | **English**

[Website](https://www.aiwanlin.com) · [Quick start](#installation-and-use) · [Compliance](#compliance-loop) · [Roadmap](ROADMAP.md) · [Contributing](CONTRIBUTING.md)

</div>

EduAgent is an AI knowledge space and agent platform built by Hangzhou Wanlin Shuchao Information Technology Co., Ltd. for the colleges and departments of universities, based on [DeepSeek Harness (DSH)](https://github.com/deepseek-ai/deepseek-harness). It brings institutional knowledge retention, agent collaboration and compute scheduling together in one closed on-campus loop: knowledge is stored, found and put to use; agents get work done, leave an audit trail and cite their sources.

**Fully supports on-campus private deployment: teaching data and knowledge bases are stored on campus servers and never leave the campus network.** Normal model and tool calls still send the data a task needs to the services you choose; see [Data and privacy](#data-and-privacy).

## Product architecture

EduAgent uses a three-layer architecture, solving "store", "use" and "manage" from the bottom up:

| Layer | Name | What it solves |
| --- | --- | --- |
| 1 | College-level AI knowledge space | Knowledge retention and citation-grounded Q&A: drawings, design briefs, coursework and thesis projects in one repository, with answers that cite their sources |
| 2 | Teaching / research / administration agents | Scenario agents layered on the knowledge space: lesson prep, research, grade comparison, policy Q&A |
| 3 | Compute-scheduling API gateway | Unified model access and metering: multi-upstream load balancing, per-person per-model quotas; can be purchased separately |

The three layers can be built as a whole or added one by one; where the university already runs a unified compute-scheduling platform, the college knowledge space connects to it directly, avoiding duplicate construction.

## From DSH to the education edition

DSH provides the agent runtime and plugin system (an "everything-is-a-plugin" architecture); EduAgent reuses upstream conversations, tools, browser and file capabilities and maintains a shared composition for education scenarios. Schools and institutions connect their own models, business services and branding through configuration and plugins, and integrate with Wanlin Shuchao's existing product lines (EasyClass, AI Knowledge Space, AI Interview Practice Platform and more).

## Core capabilities

Eight capabilities form a complete loop:

| Capability | What it does |
| --- | --- |
| Local workspace | Pick a folder and let the AI read materials, edit documents and run scripts directly, resuming where you left off |
| Artifact Studio | Reports, spreadsheets, slide decks, mind maps, quizzes, flashcards, audio and video — preview first, then download |
| Lesson prep and learning | Generate courseware, quizzes and flashcards from course materials, with Q&A grounded in the school knowledge base |
| Research | Search DBLP and arXiv for BibTeX and full text; claims are tagged with sources and items still to verify |
| Office and scheduling | Compare spreadsheets into difference reports; connect the calendar to the school calendar to see teaching weeks; ICS import, export and subscription |
| Models and accounts | Personal API keys and institution models through campus unified authentication run in parallel, authorized per organization |
| Extension plugins | Passage annotation, side chat, local memory, mail assistant, decision scoring, external agent connections |
| Learning-space core | Automatic artifact collection, automatic classification by major, restricted sharing (read-only off campus, download limits) |

For design and architecture teaching, AIGC multimodal creation tools (copy, images, video, music, 3D; image editing and retouching, AI voice-over, AI digital humans, ComfyUI workflows) and teaching-management modules (organizations, courses, materials, assignments, class interaction, statistics) are also available.

## Compliance loop

The core difference from general-purpose LLM assistants is five capabilities aimed at the compliance requirements of university customers:

1. **Data never leaves campus**: the entire system is deployed on campus servers; each conversation runs in its own Docker sandbox with only the 7 required system capabilities, no privilege escalation, capped memory and process counts, and it can run fully disconnected from the network.
2. **Permissions follow the organization**: RBAC inherits along the department tree; models, knowledge bases and tools are authorized per person, user group and department. Only libraries the asker is authorized for are searched, and new students and staff automatically receive default permissions from their organizational affiliation.
3. **Finished files as deliverables**: the sandbox ships with an Office toolchain — it can generate Word, Excel and PPT, or edit original files with tracked changes, comments and formula recalculation.
4. **Every step leaves a trace**: write operations require human approval; every tool call records a unique receipt and retries never re-execute; run details can be reviewed step by step; usage is metered per person and per model.
5. **Answers must cite sources**: every piece of evidence is registered with an ID; citations may only point to evidence registered in the current turn, and fabricated IDs are stripped with a warning. Skills can declare required tools; work that ignores them is rejected and redone.

## Plugin system

The plugin directions below are based on Wanlin Shuchao's existing product capabilities and business plans, with statuses marked as they are. Plugins are maintained as independent packages and can be reused within their respective compatibility ranges.

| Plugin | What it does | Status |
| --- | --- | --- |
| Institution login & model access | Sign in through the university's unified authentication in the browser, discover models and renew automatically; supports private model-service access | In development |
| Knowledge Q&A (AI Knowledge Space integration) | Turn school documents into a knowledge base you can question and cite, with answers pointing back to the source sentence by sentence; reuses Wanlin's AI Knowledge Space capabilities | Live |
| Lesson prep & teaching creation (EasyClass integration) | Generate courseware, lesson plans and quizzes from a topic, covering the path from smart prep to learning analytics; reuses EasyClass capabilities | In development |
| Interview practice (AI Interview integration) | Simulated practice in three interview formats — dialogue, video, digital human — with per-dimension evaluation reports; reuses the AI Interview Practice Platform capabilities | Planned |
| Literature & material search | Search DBLP and arXiv for BibTeX and available full text, and bring research sources into follow-up tasks | Planned |
| Local memory | Manage local memory and search past conversations so new tasks pick up existing context; memories are managed on your machine | Planned |
| Automatic artifact collection | Students upload to personal spaces; agents collect, classify and organize by preset rules and sort automatically by major | In development |

External models and business services must be configured by you; distribution packages include no model credits or private credentials.

## Installation and use

EduAgent is currently a preview release (v0.1.0-preview), delivered as a private deployment: Docker / Kubernetes containerized, running on the campus intranet.

### 1. Run the base runtime

EduAgent is built on DSH; you can first start the base runtime the official DSH way to validate the environment:

```bash
npx @deepseek-ai/dsh web
```

By default the web UI opens at `http://127.0.0.1:3080`. For running from source, see the [DSH build guide](https://github.com/deepseek-ai/deepseek-harness).

### 2. Apply the EduAgent distribution configuration

The EduAgent distribution provides preset plugin and skill compositions for education scenarios. Distribution packages ship with the first official release; until then, track progress in this repository (see [Roadmap](ROADMAP.md)).

### 3. Connect a model

| Service you have | How to start |
| --- | --- |
| School's own model service | Enter the model endpoint and credential reference in the admin console, and connect through institutional unified authentication |
| Third-party model API | Enter the API key, endpoint and model in model settings |

### 4. Start working

Choose a folder on campus as your workspace, put your teaching materials in, and start conversing and creating. For example: "Make a study guide from this handout and write five self-test questions." Preview results in Studio, select a passage in a reply to annotate it, or open a side chat to ask a separate question.

## Institution access and contribution

Connecting models only takes configuration; add plugins and skills when dedicated business services are required. Institutions keep the university's unified authentication system; accounts, model authorization and quotas are managed by the corresponding services.

- **Private deployment**: the default delivery form for the entire product line; data stays on campus.
- **Unified authentication (SSO)**: supports campus single sign-on.
- **Government procurement support**: software copyright certificates, tender parameter documents and construction plans are available, supporting government and on-campus procurement processes.
- **Business inquiries**: Hangzhou Wanlin Shuchao Information Technology Co., Ltd.

Code, plugins, skills, documentation and usage experience are all welcome — see [Contributing](CONTRIBUTING.md). For requests and feedback, open an [Issue](https://github.com/aiwanlinai/EduAgent/issues).

## Documentation

| Guide | Contents |
| --- | --- |
| [Licensing](LICENSING.md) | Upstream DSH license, Wanlin original-contribution license and IP ownership |
| [Third-party notices](THIRD_PARTY_NOTICES.md) | Third-party component list and license review status |
| [Contributing](CONTRIBUTING.md) | How to contribute, plugin development guide and feedback channels |
| [Roadmap](ROADMAP.md) | Three-layer build path and plugin release cadence |
| [Product website](https://www.aiwanlin.com) | Product lines, customer cases and contact information |

## Data and privacy

Conversations, workspace references and memories are managed on campus servers. The EduAgent distribution disables the following DSH reporting capabilities:

| Reporting capability | Distribution policy |
| --- | --- |
| Extra session logs | Disables session-log uploads attached to model requests |
| Product interaction and device analytics | Disables product behavior and device information reporting |
| Plugin inventory | Disables reports of plugin package names and versions |
| Official session feedback | Disables official feedback entry points and their session-context upload channel |

**Normal service calls still use the network.** When using remote models, search or other online tools, the corresponding services receive the data needed to complete the task. Data handling follows the selected service's policies; review the actual behavior of any plugins you add or distribution changes you make.

**You decide whether to share diagnostic files.** Exporting diagnostic files never submits them to maintainers; review the contents before sharing.

## License

EduAgent original contributions use the [MIT License](LICENSING.md); the project is built on [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) (MIT). Third-party components retain their own licenses; see [third-party notices](THIRD_PARTY_NOTICES.md).

---

**Hangzhou Wanlin Shuchao Information Technology Co., Ltd.**