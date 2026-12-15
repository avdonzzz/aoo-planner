---
name: insecure-defaults
description: Audit a file, folder or whole repository for insecure default configuration - fallback secrets, default credentials, fail-open security switches, weak crypto, permissive access, debug features left on. Use before a release, when a change touches configuration, settings, sign-in, keys or deployment, or when asked for an insecure-defaults or configuration security review.
allowed-tools: Read Grep Glob Bash
---

# Insecure defaults audit

Adapted from the Trail of Bits `insecure-defaults` plugin (CC BY-SA 4.0; see `LICENSE` and
`ai-dev/third-party-skills.md`). The plugin runs this as a multi-agent workflow; this version runs
the same method by hand, with the plugin's reference catalogue in `references/`.

The question for every finding is not whether a risky literal exists, but whether the application
**runs** with it. `os.environ.get("SECRET", "dev")` runs with `dev`; `os.environ["SECRET"]` stops.
That difference is the finding.

## 1. Check the catalogue is here
List `references/` next to this file. It must hold six `.md` files (fallback-secrets,
default-credentials, fail-open-security, weak-crypto, permissive-access, debug-features). If not,
stop and say so; do not audit from memory.

## 2. Recon (scope: the path given, else the repository)
- Languages and frameworks; where configuration is read (`os.environ`, `.env`, JSON settings
  files, `app.config`, command-line flags).
- Deployment manifests that supply values: start scripts, `.bat`/`.ps1` installers, service
  definitions, offline install guides, CI files. Note which variables each one sets.
- Skip tests, fixtures, examples and vendored third-party code unless asked.

## 3. Sweep, one category at a time
For each category, read its `references/<category>.md` (what to report, what to skip, examples) and
its `.json` (search seeds), then search the scope with those seeds. Collect candidates with file,
line and the code. Categories:
1. Fallback secrets: a default for anything that feeds signing, encryption, sessions or tokens.
2. Default credentials: shipped user names and passwords, seeded admin accounts with known passwords.
3. Fail-open security: checks that allow access when a setting, file or service is missing or errors.
4. Weak crypto: MD5/SHA-1 for passwords or signatures, ECB, static IVs, short keys, `verify=False`.
5. Permissive access: `0.0.0.0` listeners, `*` CORS, world-readable key files, admin by default.
6. Debug features: `debug=True`, stack traces to users, test routes, verbose logging of secrets.

## 4. Try to disprove each candidate
For each one, look for the reason it is safe before you report it:
- Is the value generated at random per install or per start? Then it is not a fixed default.
- Is the code only reached in tests or a development mode that production cannot enable?
- Is there a later check that refuses to start, or refuses the request, when the value is the default?
- **Does deployment always supply the variable?** Check the manifests from step 2:
  `always` → the defect stands but is far less exploitable: confirm at lowered severity;
  `never` → production runs on the default: the critical case;
  `sometimes` → full severity, and name the manifests that leave it unset.
Drop a candidate only with the evidence that refutes it, and list it as refuted.

## 5. Severity
- CRITICAL: production runs with a known secret, credential or open access, reachable from the network.
- HIGH: the same, but needing a reachable misconfiguration or local access; or weak crypto on secrets.
- MEDIUM: defence weakened (debug detail, broad permissions) without direct compromise.
- LOW: defaults that are safe today but one setting away from a problem.
Do not hide low findings; the reader filters.

## 6. Report
1. Summary: counts by severity and one sentence on the real exposure for this codebase.
2. Findings, highest first, each with: file:line, the code, why it runs that way, what supplies
   (or fails to supply) the value in deployment, severity, the fix.
3. Refuted candidates, one line each with the evidence.
4. Coverage: categories searched, paths skipped. No candidates is a real result but not proof of absence.

Never read the app's data folder (`instance/` or as named in `AGENTS.md`): it holds real secrets.
Search code and configuration, not data.
