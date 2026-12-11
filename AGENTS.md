# Agent instructions

Before every commit, review [SPEC.md](SPEC.md) and update it if the change affects
documented behavior, architecture, conventions, or design decisions. Do not make
an unrelated spec edit just to touch the file.

Whenever the spec changes, append a short entry under its **Change history**
using the current UTC timestamp (`YYYY-MM-DDTHH:mm:ssZ`) and a description of
what changed. Keep earlier entries intact.

When resolving a spec-history merge conflict, preserve both branches' entries
and keep them in UTC timestamp order.

Before committing changes to site code, game manifests, translations, assets,
or the checker itself, run `node scripts/check-site.mjs` from the repository
root and resolve failures related to the change. Documentation-only edits do
not need a rerun. Use focused manual checks for affected visuals or gameplay.
Also run `node --test scripts/check-site.test.mjs` when changing the checker or
the shared theme/placeholder helpers.

When you discover a useful recurring convention or workflow for future agents,
suggest a concise addition to this file to the user. Keep it project-specific.
