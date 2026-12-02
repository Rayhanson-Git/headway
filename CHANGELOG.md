# Changelog

Each release's notes. A release raises `version` in `plugins/waymark/.claude-plugin/plugin.json` and `.claude-plugin/marketplace.json`; installed copies pick it up through Claude Code's marketplace update.

## 0.2.0

- Renamed from headway to **waymark**: the plugin, its marketplace, its folder (`plugins/waymark`) and the repository (`Rayhanson-Git/waymark`; the old address redirects). "headway" is already the name of a connector in Claude's plugin directory, and a plugin's name can't change once it is listed there.
- To move an existing install: `claude plugin uninstall headway@headway`, `claude plugin marketplace remove headway`, then install waymark as the README says. Options are stored under the plugin's full name, so if you set `planFile`, set it again for `waymark@waymark` (the `/config` menu, or `pluginConfigs` in `~/.claude/settings.json`).

## 0.1.1

- Adds the headway icon (`plugins/headway/.claude-plugin/icon.png`, 1024 px), ready for the Claude plugin directory.
- If headway's handling of the wheel ever fails, the band now scrolls as normal instead of not scrolling at all.

## 0.1.0

- One line above the prompt: Progress, a bar, done out of total, the percentage and the next item.
- Counts local tickets (`.scratch/<feature>/issues/NN-*.md`, done when `Status:` says resolved, closed or wontfix) or the first of `PLAN.md`, `ROADMAP.md`, `TODO.md` and `docs/PLAN.md`, nested checkboxes included.
- ▲ opens the whole plan above the line, ▼ folds it. A long plan scrolls with the wheel or trackpad while the Progress line stays at the bottom, next to the prompt.
- Plan sync: while a plan exists, a short note asks Claude to tick items as they are done and add new ones when you ask for changes.
- The bar is ten lime pills on an ink chip, drawn as an SVG in the desktop app and as characters in the terminal.
- Re-reads the plan every 3 seconds, so the band follows Claude's edits and yours without waiting for a turn to end.
- `planFile` option to count one checklist file directly.
- Works in the terminal and in the desktop app's Code tab. Reads only files inside the project folder; no network, process or model calls.
