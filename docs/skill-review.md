# Official skill-pack review — 12 November 2026

The owner's brief requires skipping any pack whose files tell the agent to send data, change global settings, or do unrelated work. This is stricter than a general security review. Both packs are skipped; neither was installed or executed. No additional tool or dependency was installed.

| Pack | Official source and inspected revision | Decision |
|---|---|---|
| Impeccable 4.8.2 | [pbakaus/impeccable](https://github.com/pbakaus/impeccable/tree/b4bff1626c344067788c2679f048a20057c7cc5a) | Skip: external catalog/context requests and telemetry instructions |
| Superpowers 7.0.2 | [obra/superpowers](https://github.com/obra/superpowers/tree/22f0b463e7a5e579904dd6211a520321035526f7) | Skip: global Codex configuration and external telemetry instructions |

## Impeccable

The official README supports project-scoped Codex installation, including `--providers=codex --scope=project` and manual `.agents/skills/impeccable` placement. These steps were read but not run. [Pinned README](https://github.com/pbakaus/impeccable/blob/b4bff1626c344067788c2679f048a20057c7cc5a/README.md) describes Live mode forwarding page URLs, element markup, nearby text and source paths to an agent (line 72), and mandatory external design-catalog fetching even with telemetry disabled (line 213). That crosses the owner's explicit rule regardless of whether those features would be invoked here.

## Superpowers

The official README now installs through Codex App Plugins → Coding → Superpowers, or CLI `/plugins`; these steps were not run. [Pinned README](https://github.com/obra/superpowers/blob/22f0b463e7a5e579904dd6211a520321035526f7/README.md) describes visual-companion image/version requests to an external service. The shipped [Codex tools reference](https://github.com/obra/superpowers/blob/22f0b463e7a5e579904dd6211a520321035526f7/skills/using-superpowers/references/codex-tools.md) instructs changing `~/.codex/config.toml` to enable multi-agent and machine-level subagent defaults. Both violate the owner's conditions.

## Locations and removal

Installed location: **none** for either pack. Nothing needs uninstalling. Read-only review clones were placed under `C:\Users\Admin\Documents\Codex\2026-11-12\files-pasted-by-the-user-you\work\alo-skill-review\`, in `impeccable` and `superpowers`. They are outside the app and are not discovered as installed skills. To remove the review material, delete just those two review directories. No global configuration, plugin registration, accounts or external publishing changed.
