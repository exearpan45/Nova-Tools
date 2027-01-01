/**
 * Guide links for tools that do not carry an explicit `guideSlugs` value.
 *
 * Every tool must point at at least one relevant guide. Explicit links from
 * TOOL_CONTENT_OVERRIDES and TOOL_GUIDE_SLUGS win; this map fills the rest by
 * slug where a more specific guide fits, and by suite otherwise.
 */
const OVERRIDES: Record<string, string[]> = {
  // Calculators and converters
  'temperature-converter': ['convert-units-and-data-sizes'],
  'unit-converter': ['convert-units-and-data-sizes'],
  'data-converter': ['convert-units-and-data-sizes'],
  'time-converter': ['work-with-dates-times-and-time-zones'],
  'number-base-converter': ['convert-between-data-formats'],
  'date-difference-calculator': ['work-with-dates-times-and-time-zones'],
  'roman-numeral-converter': ['getting-started-with-nova-tools'],

  // Security and web
  'checksum-generator': ['check-file-integrity-with-sha256'],
  'random-password': ['create-unique-passwords'],
  'password-generator': ['create-unique-passwords'],
  'text-encrypt-decrypt': ['base64-is-encoding-not-encryption'],
  'passphrase-generator': ['create-unique-passwords'],
  'card-number-validator': ['check-files-before-sharing'],
  'iban-validator': ['check-files-before-sharing'],
  'email-validator': ['check-files-before-sharing'],
  'qr-generator': ['create-and-test-website-qr-codes'],
  'url-parser': ['encode-urls-and-html-entities'],
  'hex-color-tools': ['check-colour-contrast'],

  // Text
  'word-counter': ['count-words-and-characters'],
  'character-counter': ['count-words-and-characters'],
  'text-sorter': ['clean-and-sort-text-lines'],
  'text-diff': ['compare-two-text-versions'],
  'lorem-ipsum-generator': ['edit-markdown-and-check-readability'],
  'text-to-slug': ['write-meta-tags-and-robots-txt'],
  'text-template-generator': ['clean-and-transform-text-without-code'],

  // Design
  'px-to-rem-converter': ['style-css-components-with-generators'],
  'aspect-ratio-calculator': ['style-css-components-with-generators'],
  'css-specificity-calculator': ['style-css-components-with-generators'],

  // Data and developer
  'toml-formatter': ['convert-between-data-formats'],
  'csv-to-sql': ['format-sql-queries'],
  'json-to-sql': ['format-sql-queries'],
  'json-schema-generator': ['format-and-validate-json'],
  'json-to-typescript': ['format-and-validate-json'],
  'html-formatter': ['convert-markdown-html-and-tables'],
  'css-formatter': ['convert-markdown-html-and-tables'],
  'html-to-plain-text': ['clean-and-transform-text-without-code'],
  'open-graph-preview': ['write-meta-tags-and-robots-txt'],
  'http-header-analyzer': ['check-files-before-sharing'],
  'seo-meta-length-checker': ['write-meta-tags-and-robots-txt'],
  'heading-structure-checker': ['write-meta-tags-and-robots-txt'],
  'hreflang-generator': ['write-meta-tags-and-robots-txt'],
  'regex-escape': ['use-regular-expressions-safely'],
  'mime-type-lookup': ['check-files-before-sharing'],
  'cron-expression-helper': ['work-with-dates-times-and-time-zones'],
  'text-to-json-array': ['convert-between-data-formats'],
  'html-minifier': ['convert-markdown-html-and-tables'],
  'svg-to-data-uri': ['convert-markdown-html-and-tables'],
  'base32-encoder': ['base64-is-encoding-not-encryption'],
  'base32-decoder': ['base64-is-encoding-not-encryption'],
  'base58-encoder': ['base64-is-encoding-not-encryption'],
  'base58-decoder': ['base64-is-encoding-not-encryption'],
  'unicode-escape-converter': ['encode-urls-and-html-entities'],
  'query-string-to-json': ['encode-urls-and-html-entities'],
  'json-to-query-string': ['encode-urls-and-html-entities'],
  'json-escape-unescape': ['format-and-validate-json'],

  // Image
  'image-base64': ['base64-is-encoding-not-encryption'],
  'color-picker-image': ['build-accessible-colour-palettes'],
  'color-palette-generator': ['build-accessible-colour-palettes'],
  'svg-previewer': ['convert-markdown-html-and-tables'],
  'svg-optimizer': ['convert-markdown-html-and-tables'],

  // PDF
  'pdf-metadata-editor': ['check-files-before-sharing'],
  'pdf-page-comparison': ['check-files-before-sharing'],
  'pdf-blank-page-detector': ['check-files-before-sharing'],

  // Student
  'pomodoro-timer': ['plan-a-balanced-study-session'],
  'stopwatch': ['plan-a-balanced-study-session'],
  'reading-time-calculator': ['plan-a-balanced-study-session'],
  'time-per-question-planner': ['plan-a-balanced-study-session'],
  'random-question-picker': ['pick-a-random-choice-fairly'],

  // Kit: text and case helpers
  'remove-line-breaks': ['change-text-case-and-clean-spacing'],
  'tabs-to-spaces': ['change-text-case-and-clean-spacing'],
  'emoji-remover': ['change-text-case-and-clean-spacing'],
  'camel-case-converter': ['change-text-case-and-clean-spacing'],
  'snake-case-converter': ['change-text-case-and-clean-spacing'],
  'kebab-case-converter': ['change-text-case-and-clean-spacing'],
  'pascal-case-converter': ['change-text-case-and-clean-spacing'],
  'constant-case-converter': ['change-text-case-and-clean-spacing'],
  'reverse-lines': ['clean-and-sort-text-lines'],
  'sort-lines-by-length': ['clean-and-sort-text-lines'],
  'duplicate-word-remover': ['clean-and-sort-text-lines'],
  'leetspeak-converter': ['clean-and-transform-text-without-code'],
  'nato-alphabet-converter': ['clean-and-transform-text-without-code'],
  'vowel-consonant-counter': ['clean-and-transform-text-without-code'],
  'palindrome-checker': ['clean-and-transform-text-without-code'],

  // Kit: colour helpers
  'rgb-to-hex': ['build-accessible-colour-palettes'],
  'hex-to-hsl': ['build-accessible-colour-palettes'],
  'color-shades-generator': ['build-accessible-colour-palettes'],
  'wcag-contrast-checker': ['check-colour-contrast'],
};

const SUITE_DEFAULTS: Record<string, string[]> = {
  calculators: ['use-finance-calculators-for-pricing-and-loans'],
  utility: ['convert-units-and-data-sizes'],
  security: ['create-unique-passwords'],
  web: ['write-meta-tags-and-robots-txt'],
  text: ['clean-and-transform-text-without-code'],
  design: ['style-css-components-with-generators'],
  data: ['convert-between-data-formats'],
  image: ['convert-and-edit-images-in-the-browser'],
  developer: ['convert-markdown-html-and-tables'],
  student: ['plan-study-time-and-track-grades'],
  kit: ['clean-and-transform-text-without-code'],
  pdf: ['plan-pdf-printing-and-numbering'],
  writing: ['organise-notes-and-tasks-in-workspace'],
};

export function fallbackGuideSlugs(slug: string, suite: string): string[] {
  return OVERRIDES[slug] || SUITE_DEFAULTS[suite] || ['getting-started-with-nova-tools'];
}
