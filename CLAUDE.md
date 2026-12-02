# metalsmith-multilingual - Development Context

This file gives Claude operational context for working in this plugin. Plugin
behavior is documented in [README.md](README.md) and the architecture
rationale in [docs/THEORY.md](docs/THEORY.md) — don't duplicate them here.

## Project Overview

Adds internationalization metadata to a Metalsmith build. It detects each
file's locale from its path (`pathPattern`), builds an `hreflang` array from
alternate links authored in frontmatter (`alternateKey`), and writes the
site's locale configuration to `metalsmith.metadata().multilingual`. It writes
metadata only: no pages are created, moved or rendered. `src/utils/` holds
three pure helpers (locale detection, hreflang building, dotted-key lookup);
`src/index.js` is the only code that writes to `files` and metadata.

ESM-only Metalsmith plugin, published directly from `src/` (no build step),
targeting Node.js 22+. CommonJS consumers on Node 22.12 or newer can still
load it; the plugin arrives as the `default` property. It has no runtime
dependencies.

## MCP Server Integration (CRITICAL)

**IMPORTANT**: This plugin was created with `metalsmith-plugin-mcp-server`.
When working on this plugin, AI assistants (Claude) MUST use the MCP server
tools rather than improvising equivalents.

### Essential MCP Commands

```bash
list-templates                          # See what's available
get-template plugin/CLAUDE.md           # Retrieve exact template content
get-template configs/biome.json
get-template configs/release-it.json
validate .                              # Plugin validation + recommendations
diff-template .                         # Drift check vs current scaffold
configs .                               # Generate config files
show-template release-it                # Reference config templates
update-deps .                           # Dependency update
```

### CRITICAL RULES for AI Assistants

1. **Use MCP server templates verbatim** — never paraphrase or "simplify"
2. **Run `list-templates` before guessing** at template names
3. **When `validate` produces a recommendation, copy it exactly** — including
   the exact command suggested
4. **Ask the user** before modifying `.release-it.json`, `package.json`,
   `biome.json`, or any other `.json` / `.yml` / `.config.js` file
5. **Never set `npm.publish` to `true`** in `.release-it.json` — releases
   here are deliberately manual

## Plugin Development Rules

### Use Metalsmith's native methods

Prefer the methods Metalsmith provides on the instance over external
packages:

```javascript
// ❌                                         // ✅
require('debug')('metalsmith-multilingual')   metalsmith.debug('metalsmith-multilingual')
require('minimatch')(file, pattern)           metalsmith.match(pattern, file)
process.env.NODE_ENV                          metalsmith.env('NODE_ENV')
path.join(dir, file)                          metalsmith.path(file)
```

`pathPattern` is deliberately not handed to `metalsmith.match`: it carries a
`{locale}` capture, which a glob matcher cannot return. It is compiled by
`compilePathPattern` instead. Translate the pattern token by token; chained
string replaces broke it once already (see THEORY).

### Never mock Metalsmith in tests

Use a real `Metalsmith` instance against a fixture directory. Mocking
`metalsmith()`, `metalsmith.match`, `metalsmith.debug`, `metalsmith.env`,
`metalsmith.path`, or plugin invocation has repeatedly hidden integration
bugs that only surfaced in production. The pure helpers in `src/utils/` are
tested directly in `test/unit/`.

### Metalsmith goes in devDependencies, never peerDependencies

The plugin code never imports Metalsmith — it receives the instance as a
parameter. As of December 2026 `package.json` still lists metalsmith under
`peerDependencies` as well; that is a known gap to close with the user's
approval, not a pattern to copy.

## Known conformance gaps (December 2026)

These need the user's approval because they touch config files: metalsmith
as a peerDependency, `.nvmrc` at `24.6.0` instead of
`22`, release-it `^19`, no `test-matrix.yml` and no `dependabot.yml`. The
`test` script runs `scripts/test.sh`, which lists the test files by name, so
a new test file has to be added there or it will not run.

## Pre-commit workflow

```bash
npm run lint       # Biome: lint + format with autofix
npm run format     # Format only
npm test           # node:test runner against src/
```

If any step fails, fix the underlying issue and re-run. Don't skip hooks.

## Release commands

```bash
npm run release:patch   # Bug fix
npm run release:minor   # New feature, backwards-compatible
npm run release:major   # Breaking change
```

The plugin is pre-1.0. Releases use `./scripts/release.sh` (GitHub token via
`gh auth token`); npm publishing is intentionally manual.

## Before releasing: re-read the user-facing docs

Before any `npm run release:*`, read [README.md](README.md) and
[docs/THEORY.md](docs/THEORY.md) end-to-end and fix drift from `src/` — the
options table, the per-file properties, the `hreflang` rules and the
template examples. If a release has no user-visible surface, say so rather
than inventing drift.

## File organization

```
/
├── src/
│   ├── index.js              # Factory, validation, the file loop
│   └── utils/                # locale-detector, hreflang-builder, dot-path
├── test/
│   ├── index.test.js         # integration, real Metalsmith
│   ├── unit/                 # one file per util
│   └── fixtures/
├── docs/
│   └── THEORY.md
├── scripts/
│   ├── release.sh
│   └── test.sh               # names every test file explicitly
└── .github/
    └── workflows/            # test.yml, claude-code.yml
```

## Tooling

- **Biome** for lint + format (single tool, single config: `biome.json`)
- **node:test** + `node:assert` for testing; native coverage
- **Node >= 22** required

## When validation flags something

`validate` returns `failed` (must-fix), `warnings`, and `recommendations`.
Implement recommendations as written. Run `validate .` and copy the suggested
fixes.
