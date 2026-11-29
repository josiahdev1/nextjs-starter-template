@AGENTS.md

# Claude Code Instructions

Always read and follow all rules in [`AGENTS.md`](./AGENTS.md) and [`.agent/rules/ticket-workflow.md`](./.agent/rules/ticket-workflow.md).

- **Master Skills Orchestrator**: Use [`.agent/skills/SKILL.md`](./.agent/skills/SKILL.md) (mirrored via `.claude/skills -> ../.agent/skills`) as the on-demand orchestrator for all bundled domain skills, with starter-specific rules in [`AGENTS.md`](./AGENTS.md) and [`.agent/skills/NEXTJS_STARTER_OVERRIDES.md`](./.agent/skills/NEXTJS_STARTER_OVERRIDES.md) taking precedence. Sync upstream skills anytime with `npm run skills:sync`.
- **Automatic Ticket-First Workflow**: Before modifying any code, configuration, or documentation, read `tickets/TEMPLATE.md`, determine the next sequential `tickets/ticket-XX-<slug>.md`, create the ticket with `**Status**: IN PROGRESS` on branch `dev` (or invoke `/ticket <task>`), implement the changes, run `npm run format`, `npm run lint`, `npm run typecheck`, `npm test`, and `npm run build`, record real command outputs, set `**Status**: COMPLETED`, and commit and push to `origin/dev`.
- **Exception**: Skip ticket creation only for purely read-only questions or when the user explicitly says `"no ticket"` or `"read-only"`.
