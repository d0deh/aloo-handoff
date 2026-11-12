# Impeccable project setup

Installed on 12 November 2026 under the explicit authorization in `DEPLOY_PROMPT.md`. That authorization supersedes the earlier skip recorded in `docs/skill-review.md`; the historical review is preserved.

- Official source: [pbakaus/impeccable](https://github.com/pbakaus/impeccable).
- Verified source HEAD: `b4bff1626c344067788c2679f048a20057c7cc5a`; both the existing review clone and `git ls-remote origin HEAD` agreed.
- Skill/package version: `4.8.2`; pinned engine version: `0.1.22`.
- Installed directory: `.agents/skills/impeccable/` in this repository, not the user profile.
- Method: the official README's [manual-copy instructions](https://github.com/pbakaus/impeccable/blob/b4bff1626c344067788c2679f048a20057c7cc5a/README.md#L130-L158), which explicitly list `.agents/` for Codex. Copied that directory from the verified official clone; all 63 upstream pack files matched SHA-256 afterward. The upstream Apache 2.0 `LICENSE` is also retained in the installed directory.
- No other skill, dependency, extension, global configuration or registered hook was installed. As the README states, manual copying skips hook/subagent registration; the upstream reference files remain part of the copied pack.

## Telemetry and limits

Project `.impeccable/config.json` contains `"telemetry": false`, the project-level opt-out documented in the [official README](https://github.com/pbakaus/impeccable/blob/b4bff1626c344067788c2679f048a20057c7cc5a/README.md#L213). No `impeccable telemetry off` command was used because that command writes user-level configuration. Catalog requests remain possible with telemetry disabled; the owner explicitly accepts them.

Live mode is prohibited for this run, including `live-server`, overlay injection and Live-based `generate` variants. No engine, detector, catalog or Live command was run during installation. The skill is available to Codex on the next turn/reload; its files can also be read directly in this run.

## Entry points for the design milestone

Read `.agents/skills/impeccable/SKILL.md`. Its Windows launcher is `.agents/skills/impeccable/scripts/impeccable.cmd`. The installed entry instructions require:

1. Run `context` once per design session with the project as cwd; it reads the product/design context. The launcher may download the pinned, checksum-verified engine on first use.
2. Read the relevant command playbook, such as `reference/critique.md`, and inspect existing code and rendered evidence.
3. Read `reference/craft-floor.md` immediately before UI edits.

Keep any first-use engine cache inside this project by setting `IMPECCABLE_HOME` to `<repository>\.impeccable\runtime` for the command's process only. Do not change a user or machine environment setting. The launcher honors this location; its default is a user-level cache. Runtime/cache artifacts should remain ignored, while the project telemetry configuration stays tracked.

The `critique` playbook requests independent design and detector assessments and an overlay through `live-server`. Use the independent assessments, source detector and ordinary browser inspection; omit the forbidden Live overlay and record that limitation. The unattended user brief overrides the playbook's follow-up questions, and project `AGENTS.md`/the owner brief override conflicting skill guidance. No product/design initialization or design work was performed by this setup task.

## Removal

Remove only this repository's `.agents/skills/impeccable/` directory. Remove the `telemetry` entry from `.impeccable/config.json`, or the file if it still contains only that entry; preserve unrelated future project settings. If a later session creates `.impeccable/runtime/`, that project-local cache can also be removed. Reload Codex afterward. There is no global installation, hook or profile setting to undo.

## Applied design session

The DEPLOY design pass ran the project-local context command once, read the Operate/Shape/critique/craft-floor guidance, and ran the source detector. The initial visual and detector reviews were sequential; a later independent reviewer inspected all 17 before captures without reading the critique. That distinction is recorded in docs/brand/critique.md. The generated reference remains a non-shipped concept. The implementation uses custom SVG lettering and CSS, with before/after evidence for the ten findings. No Live overlay, global hooks, other skill pack or telemetry was enabled.

Upstream pack files are preserved without style cleanup; their pre-existing whitespace is excluded from application diff checks. Application code and authored documentation still use the normal lint/typecheck/diff gates.
