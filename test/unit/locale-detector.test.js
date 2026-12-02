import assert from 'node:assert';
import { describe, it } from 'node:test';
import { compilePathPattern, detectLocale } from '../../src/utils/locale-detector.js';

describe('compilePathPattern with other patterns', () => {
  it('should treat literal characters in the pattern literally', () => {
    const pattern = compilePathPattern('site.v2/{locale}/**', ['en', 'de']);
    assert.strictEqual(detectLocale('site.v2/de/page.md', pattern, 'en'), 'de');
    assert.strictEqual(detectLocale('sitexv2/de/page.md', pattern, 'en'), 'en', 'the dot is not a wildcard');
  });

  it('should let a single star match one path segment only', () => {
    const pattern = compilePathPattern('*/{locale}/**', ['en', 'de']);
    assert.strictEqual(detectLocale('content/de/page.md', pattern, 'en'), 'de');
    assert.strictEqual(detectLocale('a/b/de/page.md', pattern, 'en'), 'en');
  });

  it('should let a double star match across path segments', () => {
    const pattern = compilePathPattern('**/{locale}/page.md', ['en', 'de']);
    assert.strictEqual(detectLocale('a/b/de/page.md', pattern, 'en'), 'de');
  });

  it('should prefer the longer of two locale codes sharing a prefix', () => {
    const pattern = compilePathPattern('{locale}-site/**', ['en', 'en-US']);
    assert.strictEqual(detectLocale('en-US-site/page.md', pattern, 'en'), 'en-US');
  });

  it('should support the locale as a file name suffix', () => {
    const pattern = compilePathPattern('**.{locale}.md', ['en', 'de']);
    assert.strictEqual(detectLocale('works/piece.de.md', pattern, 'en'), 'de');
    assert.strictEqual(detectLocale('works/piece.md', pattern, 'en'), 'en');
  });
});

describe('compilePathPattern', () => {
  it('should produce a regex that matches locale prefixes', () => {
    const pattern = compilePathPattern('{locale}/**', ['en', 'de']);
    assert.ok(pattern instanceof RegExp);
    assert.ok(pattern.test('de/index.md'));
    assert.ok(!pattern.test('index.md'));
  });

  it('should handle three locales', () => {
    const pattern = compilePathPattern('{locale}/**', ['en', 'de', 'fr']);
    assert.ok(pattern.test('fr/index.md'));
    assert.ok(pattern.test('de/werke/foo.md'));
    assert.ok(pattern.test('en/about.md'));
  });
});

describe('detectLocale', () => {
  const pattern = compilePathPattern('{locale}/**', ['en', 'de']);

  it('should detect "de" from de/index.md', () => {
    assert.strictEqual(detectLocale('de/index.md', pattern, 'en'), 'de');
  });

  it('should detect "de" from nested path de/werke/foo.md', () => {
    assert.strictEqual(detectLocale('de/werke/foo.md', pattern, 'en'), 'de');
  });

  it('should return default locale for root-level files', () => {
    assert.strictEqual(detectLocale('index.md', pattern, 'en'), 'en');
  });

  it('should return default locale for non-locale subdirectories', () => {
    assert.strictEqual(detectLocale('works/foo.md', pattern, 'en'), 'en');
  });

  it('should return default locale for unknown locale prefix', () => {
    assert.strictEqual(detectLocale('fr/index.md', pattern, 'en'), 'en');
  });

  it('should handle Windows backslash paths', () => {
    assert.strictEqual(detectLocale('de\\index.md', pattern, 'en'), 'de');
  });

  it('should handle deeply nested locale paths', () => {
    assert.strictEqual(detectLocale('de/werke/2026/details/foo.md', pattern, 'en'), 'de');
  });
});
