# metalsmith-multilingual: theory of operations

README covers usage. This document covers how the plugin is put together,
what it relies on, and why the less obvious choices were made.

## Purpose

A multilingual static site needs three facts in its templates: which language
a page is in, where the same page lives in the other languages, and which
languages the site has at all. This plugin supplies those facts as metadata
and does nothing else. It does not translate, route, copy or generate pages,
and it does not write any HTML. Rendering `<link rel="alternate">` tags or a
language switcher is left to the layout.

## Structure

```
src/
├── index.js                  plugin factory: options, validation, the file loop
└── utils/
    ├── locale-detector.js    path pattern → regex; file path → locale
    ├── hreflang-builder.js   file path → URL; alternates → hreflang entries
    └── dot-path.js           read a nested frontmatter value by dotted key
```

The three utilities are pure functions and are unit-tested on their own. The
entry point is the only code that writes to `files` and to
`metalsmith.metadata()`.

## Flow

1. The factory merges options over the defaults, validates them, and compiles
   `pathPattern` into a regular expression once.
2. Per build, the plugin writes `metadata().multilingual` (default locale, the
   list of locales with labels, the label map).
3. For every file it sets `locale`, `isDefaultLocale` and `hreflang`.

The plugin is synchronous in effect; it takes `done` and calls it after the
loop, and any throw inside the loop reaches `done(err)`.

## Decisions

**The path decides the locale; frontmatter does not.** A file's language is a
property of where it sits in the tree. Deriving it from the path means it
cannot disagree with the URL, and a new page needs no extra frontmatter. A
file that matches no locale prefix belongs to the default locale, which is
what lets the default language live at the site root.

**Every file gets a locale, not only pages.** The loop does not filter by
extension. Later plugins that group or filter by `locale` then never meet a
file without one, and the plugin needs no option describing what counts as a
page. The cost is three extra properties on assets.

**Alternates are authored, not inferred.** The plugin reads the links between
language versions from frontmatter (`alternateKey`). It does not try to pair
`works/x.md` with `de/werke/x.md`, because translated slugs are a first-class
case and no path rule can pair `studio-notes/first-piece` with
`studio-notizen/erstes-stueck`.

**The self URL assumes permalinks.** `filepathToUrl` drops the extension and
adds a trailing slash. This matches the site the plugin was written for and
the form in which authors write their alternates. It is the one place where
the plugin assumes a URL scheme; a site with file-style URLs gets a wrong
self entry and has to override it in the template.

**`x-default` only when there is a choice.** A page without alternates gets
its self entry and nothing else. Announcing an `x-default` for a page that
exists in one language adds nothing a crawler can use.

**The page's own locale is never taken from the alternates.** An alternate
listed under the page's own language would produce two entries for one
language, which is invalid. Such an entry is dropped, along with any
alternate whose value is not a non-empty string.

## The path pattern

`pathPattern` is a small glob with three tokens: `{locale}`, `*` (within one
segment) and `**` (across segments). Everything else is literal. It is
translated token by token into a regex that is anchored at the start and open
at the end, so it describes a prefix.

Until December 2026 the translation was three chained string replaces. The
last one rewrote the `*` that the previous one had just produced, so the
default `'{locale}/**'` became `(en|de)/.[^/]*`, which worked only because
nothing anchored the end. Literal dots were unescaped as well. The compiler
now splits the pattern into tokens first. Locale codes are tried longest
first so that `en-US` is not shadowed by `en`.

## Invariants

- Options are merged into a new object in the factory and not written to
  afterwards. `metadata().multilingual.localeLabels` is a copy.
- Invalid configuration throws at construction, not during the build.
- Windows path separators are normalized before matching and before building
  a URL.

## Known soft spots

- The plugin must run before anything that reads `locale` or `hreflang`, and
  it reads file paths as they are at that point. If it runs before a
  permalinks plugin moves files, the self URL is still correct only because
  it is derived independently in permalink form.
- URLs in `hreflang` are root-relative paths. The layout has to add the site
  origin, since hreflang links must be absolute.
- Alternates are not checked against the build. A link to a page that does
  not exist is passed through.
