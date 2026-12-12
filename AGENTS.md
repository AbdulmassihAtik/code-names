# Agent instructions

Before every commit, review the relevant specification(s) and update them if
the change affects documented behavior, architecture, conventions, or design
decisions. Use [SPEC.md](SPEC.md) for shared website behavior, architecture,
conventions, and game registrations; use `docs/games/<id>.md` for game-specific
changes. A game-only change updates only that game's spec and history. Update
both when both scopes change. Do not make unrelated spec edits just to touch
a file.

Whenever a spec changes, append a short entry under that file's **Change history**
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

Access control belongs in `worker/`, never individual game folders. Keep
`assets.run_worker_first: true`; every protected page and asset must pass the
Worker. Public login dependencies use an exact allowlist: do not make all of
`shared/` public. Store PIN/signing secrets only in Cloudflare secrets or ignored
`.dev.vars`; never commit or log them. Test auth with `wrangler dev`, not the
static Python server. For Worker, login, or auth configuration changes, run
`node --test scripts/access.test.mjs` and `npx wrangler deploy --dry-run` in
addition to the site checker. Preserve game isolation when adding auth features.

When you discover a useful recurring convention or workflow for future agents,
suggest a concise addition to this file to the user. Keep it project-specific.
