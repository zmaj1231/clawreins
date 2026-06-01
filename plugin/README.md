# Reins — Claude Code Plugin

Runtime security for AI agents. Blocks destructive actions before execution, routes high-impact operations through human approval, and maintains an immutable audit trail.

## Prerequisites

```bash
npm install -g @pegasi/reins
reins init
```

The plugin hooks call the globally installed `@pegasi/reins` package. `reins init` configures your security level, connects to Watchtower, and runs an initial scan.

## What this plugin installs

| Component | What it does |
|-----------|-------------|
| **PreToolUse hooks** | Intercept every tool call before execution |
| **PostToolUse hooks** | Log every decision to `~/.openclaw/reins/decisions.jsonl` |
| **`reins` skill** | Teaches Claude how to respond when an action is blocked |

## Install

**From marketplace:**
```
/plugin install reins
```

**Local (development):**
```bash
claude --plugin-dir ./plugin
```

## Testing

```bash
# Test the hook directly
echo '{"tool_name":"Bash","tool_input":{"command":"rm -rf /"}}' | reins-pre-hook

# Check status
reins status
reins audit -n 5
```

## Reins Cloud

When connected, Reins Cloud provides:
- Org/team policies pulled on a schedule and merged with local overrides
- CRITICAL rules set by admins that cannot be locally overridden
- Centralized audit review across all agents and devices

Connect during `reins init`:
- managed enrollment token when present
- email signup fallback for manual setups

Set via env vars:

```bash
REINS_WATCHTOWER_API_KEY=cr_...
REINS_WATCHTOWER_BASE_URL=https://app.pegasi.ai  # default
REINS_MEMBER_ENROLLMENT_TOKEN=enr_...
```

Config lives at `~/.openclaw/reins/config.json`.

## Policy merge order (highest to lowest priority)

1. Reins Cloud org policies — CRITICAL rules are immutable
2. Reins Cloud team policies
3. Local overrides at `~/.openclaw/reins/policy.json`
4. Built-in defaults (balanced: reads ALLOW, writes ASK, deletes DENY)

If Reins Cloud is unreachable, last-cached policies still enforce. Never fails open.

## Audit log

Append-only JSONL at `~/.openclaw/reins/decisions.jsonl`:

```json
{"timestamp":"2026-04-15T22:39:42Z","module":"Shell","method":"bash","decision":"BLOCKED","reason":"critical: rm -rf /","tool":"Bash","decisionTime":12}
```

View with `reins audit -n 50` or stream with `tail -f ~/.openclaw/reins/decisions.jsonl`.

## Setup (if not installed)

```bash
npm install -g @pegasi-ai/reins
reins init
```

`reins init` installs hooks into `.claude/settings.json`, installs this skill, and runs an initial security scan.
