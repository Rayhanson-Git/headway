<p align="center">
  <img src="assets/logo.svg" alt="waymark logo: a switchback trail climbing to the top right, its last stretch lit lime" width="128">
</p>

<h1 align="center">waymark</h1>

<p align="center"><b>Your project's progress, one line above the Claude Code prompt.</b></p>

<p align="center">
  <a href="https://github.com/Rayhanson-Git/waymark/actions/workflows/ci.yml"><img src="https://github.com/Rayhanson-Git/waymark/actions/workflows/ci.yml/badge.svg" alt="CI"></a>
  <img src="https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Fraw.githubusercontent.com%2FRayhanson-Git%2Fwaymark%2Fmain%2Fplugins%2Fwaymark%2F.claude-plugin%2Fplugin.json&query=%24.version&label=version&color=8FB82E" alt="Version">
  <img src="https://img.shields.io/badge/Claude%20Code-mod-3A3554" alt="A Claude Code mod">
  <img src="https://img.shields.io/badge/surfaces-terminal%20%7C%20desktop-3A3554" alt="Terminal and desktop app">
  <img src="https://img.shields.io/badge/reads-tickets%20%7C%20checklists-3A3554" alt="Reads local tickets and checklists">
  <img src="https://img.shields.io/badge/network-none-3A3554" alt="No network calls">
  <a href="LICENSE"><img src="https://img.shields.io/badge/licence-MIT-12101C" alt="MIT licence"></a>
</p>

<p align="center">
  <a href="#the-band">The band</a> ·
  <a href="#where-the-numbers-come-from">Sources</a> ·
  <a href="#plan-sync">Plan sync</a> ·
  <a href="#install">Install</a> ·
  <a href="#updates">Updates</a> ·
  <a href="#option">Option</a> ·
  <a href="#what-it-touches">Privacy</a> ·
  <a href="#remove">Remove</a> ·
  <a href="#licence">Licence</a>
</p>

<p align="center">
  <img src="assets/banner.svg" alt="waymark banner: the switchback mark beside a Claude Code prompt with the Progress band folded, then opened to the whole plan" width="100%">
</p>

## Why waymark

A long build with Claude runs through a plan: tickets in `.scratch`, or a checklist in `PLAN.md`. Claude ticks items off as it works, but you only find out how far along you are by opening the file. waymark puts the answer where you already look. One line above the prompt shows a bar, how many items are done, the percentage and the next item, and it follows the plan as it changes, whether Claude edits it or you do. Click ▲ and the line opens into the whole plan.

It runs in the terminal `claude` and in the Code tab of the Claude desktop app. Install it once and it shows up by itself in every project that has a plan to count.

How waymark was designed and built is written up in the [waymark case study](https://rayhanson.tech/projects/waymark/).

## The band

```
▲ Progress  ●●●●●●○○○○  12/20 · 60% · next: 07 add login form
```

Click ▲ and the whole plan opens above the line: each item ticked or open, nested items indented. ▼ folds it again. In the terminal, focus the band first (click it or press ctrl+x tab), then press Enter on the arrow. A long plan opens at its end, so the items still to do sit right above the line; scroll up with the wheel or trackpad for the earlier ones. The plan moves while the Progress line stays at the bottom, next to the prompt.

```
  PLAN.md
    ✓ set up repo
      ✓ add license
      ✓ add README
      ○ add login form
    ○ deploy
▼ Progress  ●●●●●●○○○○  3/5 · 60% · next: add login form
```

The bar is ten pills, lime for done and dim violet for still to go. The desktop app draws them exactly as in the banner; the terminal draws the same pills as characters on a small ink chip, so they read in light and dark themes.

## Where the numbers come from

waymark reads the session's project folder and uses the first source it finds:

1. Local tickets from the Matt Pocock skills' local tracker, `.scratch/<feature>/issues/NN-*.md`. A ticket is done when its `Status:` line says `resolved`, `closed` or `wontfix`. A ticket with no `Status:` line is open. The band shows the feature folder with open tickets that changed most recently, and "next" is its lowest-numbered open ticket.
2. A checklist: the first of `PLAN.md`, `ROADMAP.md`, `TODO.md` and `docs/PLAN.md` that exists. `- [x]` is done and `- [ ]` is open, nested items included. Checkboxes inside code fences are ignored. "next" is the first open item.
3. If neither exists, there is no band.

waymark reads the plan again every 3 seconds, so the band keeps up when Claude ticks items off, adds new ones or renumbers tickets, and when you edit the file yourself.

## Plan sync

A plan only helps if it stays current. While a project has a plan, waymark adds a short note to the end of Claude's system prompt: keep this plan current, tick an item as soon as it is done, and add a new item when you ask for a change before starting on it. For tickets the note says the same in ticket terms (set `Status:` to `resolved`, add the next numbered ticket). The note names only the plan's file or ticket folder, and it changes only when that does, so Claude's prompt cache is not broken on every turn. Projects without a plan get no note.

On a machine with organisation-managed Claude Code settings, Claude Code's own security mod runs first and does not pass the system prompt through other mods, so the note is not added there. In that case, put the same instruction in your `~/.claude/CLAUDE.md`:

```markdown
When a project has a plan (a `.scratch/<feature>/issues/` ticket folder, or `PLAN.md`, `ROADMAP.md`, `TODO.md` or `docs/PLAN.md` with checkboxes), keep it current as you work: tick an item, or set a ticket's `Status:` to `resolved`, as soon as it is done, and add a new item or ticket before you start on any change the user asks for.
```

## Install

At the prompt of a terminal session:

```
/plugin install waymark --marketplace Rayhanson-Git/waymark
```

Answer `y` to add the marketplace, then pick the user scope. From a shell:

```bash
claude plugin marketplace add Rayhanson-Git/waymark
```

```bash
claude plugin install waymark@waymark
```

In the desktop app, where `/plugin` does not run: click + next to the prompt box, then Plugins, Add marketplace with `Rayhanson-Git/waymark`, then Add plugin. A mod installed at the user scope also loads in the desktop app's Code tab.

## Updates

Updates come through Claude Code's own marketplace updater. Each fix ships with a higher `version` in `plugin.json` and `marketplace.json`, and installed copies pick it up when the marketplace updates (automatically if auto-update is on for the marketplace, or with `claude plugin marketplace update waymark` and then `claude plugin update waymark@waymark`). Run `/reload-plugins` or start a new session afterwards.

## Option

| Option | Default | What it does |
| --- | --- | --- |
| `planFile` | empty | A checklist file inside the project to count, relative to the project folder. Set it to skip the search. |

Set it in the `/config` menu, or in `~/.claude/settings.json`:

```json
"pluginConfigs": { "waymark@waymark": { "options": { "planFile": "docs/MILESTONES.md" } } }
```

## What it touches

waymark only reads files inside the project folder. It resolves symbolic links and skips any path that leads outside the folder. It writes nothing, and it makes no network, process or model calls. The one thing it adds to what Claude sees is the plan-sync note described above.

## Remove

```bash
claude plugin uninstall waymark@waymark
```

```bash
claude plugin marketplace remove waymark
```

## Licence

MIT. See [LICENSE](LICENSE).
