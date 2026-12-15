# Third-party skills

Reviewed copies, pinned to the commit below. Nothing here updates itself; no plugin hooks are installed.
To update one: clone the source at a newer commit, diff it against this copy, review the changes the same
way (hooks, scripts, network, cross-references), copy it in through a pull request, and update this table.

Review on 5 Dec 2026: each source repository was cloned read-only and its SKILL.md files, scripts and
`hooks.json` read; nothing from it was run. Full reasoning and the 18 collections considered:
the "Third-party skills" section of the guide "How to develop apps with Claude".
To use them in an app, keep this folder as copied from `ai-dev-starter`; update them there first.

| Skill (in `.claude/skills/`) | Source | Commit | Licence | Runs code? | Network |
|---|---|---|---|---|---|
| `test-driven-development` | [obra/superpowers](https://github.com/obra/superpowers) `skills/test-driven-development` | `22f0b46` | MIT | No | None |
| `receiving-code-review` | obra/superpowers `skills/receiving-code-review` | `22f0b46` | MIT | No | None |
| `agentic-actions-auditor` | [trailofbits/skills](https://github.com/trailofbits/skills) `plugins/agentic-actions-auditor` | `149d7b2` | CC BY-SA 4.0 | No | None |
| `differential-review` (+ agent `adversarial-modeler`) | trailofbits/skills `plugins/differential-review` | `149d7b2` | CC BY-SA 4.0 | No | None |
| `semgrep` | trailofbits/skills `plugins/static-analysis/skills/semgrep` | `149d7b2` | CC BY-SA 4.0 | `scripts/run-scans.sh`, `merge_sarif.py` | Semgrep rule downloads and approved rule repositories from GitHub; metrics forced off |
| `sarif-parsing` | trailofbits/skills `plugins/static-analysis/skills/sarif-parsing` | `149d7b2` | CC BY-SA 4.0 | `resources/sarif_helpers.py` (local) | None |
| `supply-chain-risk-auditor` | trailofbits/skills `plugins/supply-chain-risk-auditor` | `149d7b2` | CC BY-SA 4.0 | `scripts/*.py` via `uv` | Package names and versions only, to api.osv.dev, pypi.org, api.deps.dev, api.github.com, api.scorecard.dev |
| `insecure-defaults` | trailofbits/skills `plugins/insecure-defaults` (references only) | `149d7b2` | CC BY-SA 4.0 | No | None |

## Changes made to the copies
- All: removed `agents/openai.yaml` (Codex metadata), unit tests and test fixtures; added the source licence as `LICENSE`.
- `differential-review`: the agent is referenced as `adversarial-modeler` (vendored in `.claude/agents/`), not the plugin's namespaced name.
- `semgrep`: removed the pointer to the plugin's `/static-analysis:semgrep-scan` workflow (not vendored) and added a note to use the manual workflow.
- `test-driven-development`: a reference to the Superpowers `writing-skills` skill now points to `skill-creator`.
- `insecure-defaults`: the plugin is a command plus a multi-agent workflow that needs the plugin runtime. The reference catalogue is kept unchanged; `SKILL.md` is new, written from the plugin's command and workflow prompts (adapted work, same licence).

## Licence note
CC BY-SA 4.0 requires attribution and that adapted versions keep the same licence if shared. These copies are
internal; if the repository is ever made public, the attribution here and the `LICENSE` files cover it.

## Not used (5 Dec 2026)
Already installed: Anthropic official skills, Andrej Karpathy skills, UI/UX Pro Max. Deferred: Impeccable, Addy Osmani
agent skills, Archify. Not used: Graphify, Understand Anything, Everything Claude Code (ECC), GStack, Wshobson agents,
Vercel agent skills, Taste Skill, Hallmark, Diagram Design, Open Design.
