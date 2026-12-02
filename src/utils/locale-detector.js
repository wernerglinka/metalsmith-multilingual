const REGEX_SPECIAL = /[.*+?^${}()|[\]\\]/g;
const escapeRegex = (text) => text.replace(REGEX_SPECIAL, '\\$&');

// The three tokens a path pattern can contain; everything else is literal.
const PATTERN_TOKENS = /(\{locale\}|\*\*|\*)/;

/**
 * Compiles a path pattern into a regular expression for locale detection.
 *
 * Converts a pattern like '{locale}/**' with locales ['en', 'de']
 * into a regex that matches locale prefixes in file paths.
 *
 * @param {string} pathPattern - Pattern containing {locale} placeholder
 * @param {string[]} locales - Array of supported locale codes
 * @returns {RegExp} Compiled regex with a capture group for the locale
 */
function compilePathPattern(pathPattern, locales) {
  // Longer codes first, so 'en-US' is tried before 'en'.
  const codes = [...locales].sort((a, b) => b.length - a.length).map(escapeRegex);
  const localeGroup = `(${codes.join('|')})`;
  let localeSeen = false;

  // The pattern is translated token by token. Chained string replaces would
  // rewrite the output of an earlier replace (the '*' in '.*') and would
  // leave literal characters such as '.' unescaped.
  const regexStr = pathPattern
    .split(PATTERN_TOKENS)
    .map((part) => {
      if (part === '{locale}') {
        // Only the first placeholder captures; a repeat must name the same locale.
        const group = localeSeen ? '\\1' : localeGroup;
        localeSeen = true;
        return group;
      }
      if (part === '**') {
        return '.*';
      }
      if (part === '*') {
        return '[^/]*';
      }
      return escapeRegex(part);
    })
    .join('');

  // Anchored at the start only: the pattern describes a path prefix.
  return new RegExp(`^${regexStr}`);
}

/**
 * Detects the locale of a file based on its path.
 *
 * @param {string} filepath - The file path to check
 * @param {RegExp} compiledPattern - Pre-compiled regex from compilePathPattern
 * @param {string} defaultLocale - Fallback locale when no match is found
 * @returns {string} The detected locale code
 */
function detectLocale(filepath, compiledPattern, defaultLocale) {
  const normalized = filepath.replace(/\\/g, '/');
  const match = normalized.match(compiledPattern);

  if (match && match[1]) {
    return match[1];
  }

  return defaultLocale;
}

export { compilePathPattern, detectLocale };
