# Task routing

Pick the lowest tier that fits; when two fit, take the higher. Say the tier in the first line of the plan.

| Tier | Examples | Before coding | Verification | Review | Records |
|---|---|---|---|---|---|
| Simple | Wording, a label, a colour token, a one-line fix | Read the file | `check_repo`, the tests that cover it | None | Handover line if user-visible |
| Standard | A new page or feature, a report change, a new setting | Task brief; newest handover entry for the area | `check_repo`, `run_tests --changed`, new tests for new behaviour, screenshots for screens | Reviewer agent on the diff | Handover entry, STATE |
| Complex | A new app or module, data shared between apps, a redesign of a whole area | Brief agreed by the owner; clickable prototype first for new screens; short design note | All of the above plus the full test run and an upgrade test from the previous version | Reviewer, then `app-review` (UI and security) | All of the above plus a decision record |
| High-risk | Sign-in, roles and permissions, sessions, encryption, uploads and restores, data migration, backup, anything that deletes | Written plan with rollback, approved by the owner before any code | All of the above plus tests that try to break the control (wrong role, no token, hostile input) | `app-review` security part, owner sign-off | All of the above plus rollback tested |

## Gates
- G0 Ready: objective, scope and acceptance criteria written. Simple tier: one sentence.
- G2 Prototype: the owner has seen the screen before it is built (complex tier with new screens).
- G4 Built: `check_repo` passes; new behaviour has a test.
- G5 Security: baseline items for the area ticked (standard tier when a route, form, upload or export changes; always for high-risk).
- G6 Tested: tests green, or failing only on lines in `tools/known_failures.txt`.
- G7 Release: version, release notes, handover, rollback, upgrade test, `check_wheels` on the release machine.

## A release is blocked when
A required test fails outside the known list. A high security finding is open. A migration has no tested way back. A permission change has no test proving the refusal. The owner has not seen a screen change.

## More than one agent
Only for work that splits cleanly into reading: research, reviewing a diff, auditing content. One agent writes to a given file. The agent that wrote the code does not sign off its own work on standard tier and above.
