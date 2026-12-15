# Lessons

Short, dated, reusable. Add one only when it would change how the next task is done. When three point the same way, turn them into a rule in a standard, a check in `tools/check_repo.py`, or a test, and delete them here.

Kinds: [rule] goes to a standard. [check] could be automated. [pref] owner preference. [trap] technical pitfall.

Carried over from earlier apps:
- [pref] Agree the reference page or a prototype before building a new area; reworking the look after release cost six releases in one app.
- [pref] Plain Python and SQLite, one start script, no Docker, Redis or PostgreSQL for single-server apps.
- [pref] Say plainly what was tested against mocks and what was not tested at all. Verify as the right role.
- [trap] Two Flask apps on one host share the default `session` cookie and sign each other out. Every app sets its own cookie name.
- [trap] A value that can be `None` crashed a format string after the record was saved. Validate before writing.
- [trap] `openpyxl` does not recalculate formulas or shift references. Never insert rows above formula ranges.
- [trap] Tests that read files outside git cannot run in CI. A test creates what it needs.
- [trap] Exact pins and the offline wheels folder change together, or a fresh offline install stops.
