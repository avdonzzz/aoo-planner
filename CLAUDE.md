# Claude Code

@AGENTS.md

Claude-specific: use the account skills `app-build` (any change, new app, bug fix), `app-review` (UI and security review) and `app-release` (release and install). The read-only reviewer is `.claude/agents/reviewer.md`: for standard tier and above, have it check the diff before you report done. Reviewed third-party skills in `.claude/skills/` (Trail of Bits security, Superpowers testing; `ai-dev/third-party-skills.md`) are used at the steps the account skills name: `test-driven-development` for new behaviour and bug fixes, `receiving-code-review` for reviewer findings, and in security reviews `differential-review`, `insecure-defaults`, `supply-chain-risk-auditor` (requirements changed), `agentic-actions-auditor` (workflows changed) and `semgrep` with `sarif-parsing` (before a release, where Semgrep is installed).
