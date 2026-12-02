# metalsmith-multilingual

A Metalsmith plugin that adds internationalization metadata to files based on directory structure and frontmatter alternate links

[![metalsmith:plugin][metalsmith-badge]][metalsmith-url]
[![npm: version][npm-badge]][npm-url]
[![license: MIT][license-badge]][license-url]
[![coverage][coverage-badge]][coverage-url]
[![ESM][modules-badge]][npm-url]

> This Metalsmith plugin is under active development. The API is stable, but breaking changes may occur before reaching 1.0.0.

## Features

- **Directory-based locale detection** - Detects each file's locale from its path (e.g. files under `de/` are German)
- **hreflang generation** - Builds `<link rel="alternate" hreflang="...">` data from frontmatter cross-references
- **Global multilingual metadata** - Exposes locale configuration via `metalsmith.metadata()` for templates
- **Configurable path patterns** - Supports custom directory structures for locale detection
- **Configurable alternate key** - Reads cross-language links from any frontmatter path via dot notation
- **Translated URL slugs** - Works with fully translated paths (e.g. `works/` vs `werke/`), not just locale prefixes
- **ESM module**: `import multilingual from 'metalsmith-multilingual'`

## Installation

```bash
npm install metalsmith-multilingual
```

This package is ESM-only and requires Node >= 22. CommonJS projects on Node 22.12 or newer can still load it, because Node can load ES modules from CommonJS there; the plugin is the `default` property of the loaded module.

## Usage

Pass `metalsmith-multilingual` to `metalsmith.use`:

### Basic Usage

```js
import Metalsmith from 'metalsmith';
import multilingual from 'metalsmith-multilingual';

Metalsmith(import.meta.dirname)
  .use(multilingual())
  .build((err) => {
    if (err) throw err;
  });
```

### With Custom Options

```js
import Metalsmith from 'metalsmith';
import multilingual from 'metalsmith-multilingual';

Metalsmith(import.meta.dirname)
  .use(
    multilingual({
      defaultLocale: 'en',
      locales: ['en', 'de'],
      pathPattern: '{locale}/**',
      alternateKey: 'seo.alternate',
      localeLabels: { en: 'English', de: 'Deutsch' }
    })
  )
  .build((err) => {
    if (err) throw err;
  });
```

### Options

| Option | Description | Type | Default |
| --- | --- | --- | --- |
| `defaultLocale` | Fallback locale for files not matching any locale path | `String` | `'en'` |
| `locales` | Array of supported locale codes | `String[]` | `['en', 'de']` |
| `pathPattern` | Pattern for detecting locale from file path. Must contain `{locale}`. See [Path patterns](#path-patterns) | `String` | `'{locale}/**'` |
| `alternateKey` | Dot-path to alternate links in frontmatter | `String` | `'seo.alternate'` |
| `localeLabels` | Map of locale codes to human-readable labels | `Object` | `{ en: 'English', de: 'Deutsch' }` |

The plugin throws when it is created if `locales` is not a non-empty array, if `defaultLocale` is not one of the `locales`, or if `pathPattern` has no `{locale}` placeholder.

### Path patterns

`pathPattern` describes the start of a file path. It may contain three tokens; every other character is matched literally:

- `{locale}` matches one of the configured `locales`
- `*` matches any characters within one path segment
- `**` matches any characters, including `/`

The pattern is anchored at the start of the path and open at the end, so `'{locale}/**'` and `'{locale}/'` detect the same files. Examples: `'content/{locale}/**'` for locales below a common folder, `'**.{locale}.md'` for a locale suffix such as `about.de.md`.

## How It Works

The plugin detects each file's locale from its path and enriches it with multilingual metadata. It expects your content to be organized with locale-specific directories and frontmatter cross-references between language versions.

### Content Structure

```
src/
  index.md                      # English (default locale)
  works/2026.03.002.md          # English artwork page
  studio-notes/first-piece.md   # English studio note
  de/
    index.md                    # German homepage
    werke/2026.03.002.md        # German artwork page
    studio-notizen/erstes-stueck.md  # German studio note
```

Files under `de/` get `locale: 'de'`. All other files get the default locale `'en'`. This applies to every file in the build, stylesheets and images included, not only to pages. The plugin supports fully translated URL slugs — it does not require matching directory names across languages.

### Frontmatter Cross-References

Each page links to its alternate language version via frontmatter:

```yaml
# English page (src/works/2026.03.002.md)
seo:
  title: 'Wall sculpture with laminated cardboard'
  alternate:
    de: /de/werke/2026.03.002/

# German page (src/de/werke/2026.03.002.md)
seo:
  title: 'Wandskulptur mit laminierten Kartonstreifen'
  alternate:
    en: /works/2026.03.002/
```

The plugin reads these cross-references (via the configurable `alternateKey`) but does not create them — you maintain the links in your content.

### Per-File Metadata

After the plugin runs, each file has:

| Property | Type | Description |
| --- | --- | --- |
| `locale` | `String` | The detected locale code (e.g. `'en'` or `'de'`) |
| `isDefaultLocale` | `Boolean` | `true` when the file's locale matches `defaultLocale` |
| `hreflang` | `Array` | Array of `{ lang, url }` objects for all language versions |

For a page with alternates, the `hreflang` array holds a self-referencing entry, one entry for each alternate language from frontmatter, and an `x-default` entry pointing to the default locale URL. A page without alternates gets the self-referencing entry only, with no `x-default`. This data can be used directly in templates to render `<link rel="alternate" hreflang="...">` tags.

The self-referencing URL is derived from the file path in permalink form: the extension is dropped and a trailing slash added, so `de/werke/2026.03.002.md` becomes `/de/werke/2026.03.002/`. A site that does not use permalink-style URLs has to build that entry itself. An alternate listed for the page's own locale is ignored, as is any alternate whose value is not a non-empty string.

Example `hreflang` output for the English homepage:

```json
[
  { "lang": "en", "url": "/" },
  { "lang": "de", "url": "/de/" },
  { "lang": "x-default", "url": "/" }
]
```

### Global Metadata

The plugin adds a `multilingual` object to `metalsmith.metadata()`:

```json
{
  "defaultLocale": "en",
  "locales": [
    { "code": "en", "label": "English", "isDefault": true },
    { "code": "de", "label": "Deutsch", "isDefault": false }
  ],
  "localeLabels": { "en": "English", "de": "Deutsch" }
}
```

This is available in templates for rendering language switchers, navigation filtering, and other locale-aware UI.

## Examples

### Rendering hreflang tags in a layout

Using the per-file `hreflang` array to emit `<link rel="alternate">` tags in an HTML `<head>` (Nunjucks):

```njk
{% for entry in hreflang %}
  <link rel="alternate" hreflang="{{ entry.lang }}" href="https://example.com{{ entry.url }}">
{% endfor %}
```

### Building a language switcher

Using the global `multilingual` metadata together with the per-file `hreflang` data (Nunjucks):

```njk
<nav aria-label="Language">
  <ul>
    {% for item in multilingual.locales %}
      {% set target = hreflang | selectattr('lang', 'equalto', item.code) | first %}
      <li>
        <a href="{{ target.url }}" {% if item.code == locale %}aria-current="true"{% endif %}>
          {{ item.label }}
        </a>
      </li>
    {% endfor %}
  </ul>
</nav>
```

### Collections per locale

Combine with `@metalsmith/collections` to build one collection per language. Because the languages live in separate directories, a path pattern per collection is enough; the `locale` property this plugin adds is then available on every collection member for use in templates:

```js
import Metalsmith from 'metalsmith';
import collections from '@metalsmith/collections';
import multilingual from 'metalsmith-multilingual';

Metalsmith(import.meta.dirname)
  .use(multilingual({ locales: ['en', 'de'] }))
  .use(
    collections({
      worksEn: { pattern: 'works/*.md', refer: false },
      worksDe: { pattern: 'de/werke/*.md', refer: false }
    })
  )
  .build((err) => {
    if (err) throw err;
  });
```

### Non-default locale prefix structure

If your English content lives under `en/` instead of at the root, set `defaultLocale` accordingly — the plugin still detects each file from its path:

```js
multilingual({
  defaultLocale: 'en',
  locales: ['en', 'de', 'fr'],
  pathPattern: '{locale}/**',
  localeLabels: { en: 'English', de: 'Deutsch', fr: 'Français' }
});
```

## Test Coverage

This plugin is tested using Node's built-in test runner (`node:test`) with built-in V8 coverage.

## Debug

To enable debug logs, set the `DEBUG` environment variable to `metalsmith-multilingual*`:

```js
metalsmith.env('DEBUG', 'metalsmith-multilingual*');
```

To see debug output from every plugin whose namespace starts with `metalsmith-`, set `DEBUG` to `metalsmith-*`.

## CLI Usage

To use this plugin with the Metalsmith CLI, add `metalsmith-multilingual` to the `plugins` key in your `metalsmith.json` file:

```json
{
  "plugins": [
    {
      "metalsmith-multilingual": {
        "defaultLocale": "en",
        "locales": ["en", "de"],
        "alternateKey": "seo.alternate",
        "localeLabels": {
          "en": "English",
          "de": "Deutsch"
        }
      }
    }
  ]
}
```

## License

MIT

## Development transparency

Portions of this project were developed with the assistance of AI tools including Claude and Claude Code. These tools were used to:

- Generate or refactor code
- Assist with documentation
- Troubleshoot bugs and explore alternative approaches

All AI-assisted code has been reviewed and tested to ensure it meets project standards.

[npm-badge]: https://img.shields.io/npm/v/metalsmith-multilingual.svg
[npm-url]: https://www.npmjs.com/package/metalsmith-multilingual
[metalsmith-badge]: https://img.shields.io/badge/metalsmith-plugin-green.svg?longCache=true
[metalsmith-url]: https://metalsmith.io
[license-badge]: https://img.shields.io/github/license/wernerglinka/metalsmith-multilingual
[license-url]: LICENSE
[coverage-badge]: https://img.shields.io/badge/test%20coverage-99%25-brightgreen
[coverage-url]: #test-coverage
[modules-badge]: https://img.shields.io/badge/module-ESM-blue
