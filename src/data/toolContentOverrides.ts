import type { ToolDefinition } from '../types';

/**
 * Hand-written detail content for the older text and developer tools that
 * previously shipped with the same generated placeholder instructions.
 * Behaviour notes match the handlers in textTools.tsx, developerTools.tsx and
 * webTools.tsx; nothing here adds a feature or claim that the tool does not have.
 */
export const TOOL_CONTENT_OVERRIDES: Record<string, Partial<ToolDefinition>> = {
  'uppercase-converter': {
    seoTitle: 'Uppercase Converter — Change Text to ALL CAPS | NOVA Tools',
    description: 'Convert every letter in pasted text to uppercase while keeping line breaks, numbers and punctuation.',
    seoDescription: 'Convert text to UPPERCASE in your browser while keeping line breaks, punctuation and numbers intact. Free, private and instant.',
    whatItDoes: [
      'Converts each letter in your text to uppercase and leaves numbers, spaces, punctuation and line breaks unchanged.',
      'Useful for headings, labels, coupon codes, SQL keywords or checking how copy looks in all caps before publishing.',
    ],
    howToUse: ['Paste or type text into the input box.', 'Read the uppercase result in the output panel; it updates as you type.', 'Copy or download the converted text when it looks right.'],
    example: { input: 'Order #42: shipped on Friday', output: 'ORDER #42: SHIPPED ON FRIDAY', note: 'Punctuation, digits and the line structure stay as they were.' },
    howItWorks: 'Applies the browser’s standard JavaScript toUpperCase() method to your text in local memory.',
    privacyInfo: 'The text stays in this browser tab. Nothing is sent to a server or saved after you close the page.',
    relatedSlugs: ['lowercase-converter', 'title-case-converter', 'case-converter'],
  },
  'lowercase-converter': {
    seoTitle: 'Lowercase Converter — Change Text to lowercase | NOVA Tools',
    description: 'Convert pasted text to lowercase while preserving line breaks, numbers and punctuation.',
    seoDescription: 'Convert text to lowercase in your browser without uploading it. Keep punctuation and line breaks while changing every letter.',
    whatItDoes: [
      'Changes every letter in the supplied text to lowercase without changing digits, punctuation or line breaks.',
      'A quick way to normalise tags, email addresses, CSS class names or inconsistent copy before you paste it elsewhere.',
    ],
    howToUse: ['Paste the text you want to change.', 'Check the lowercase result in the output box.', 'Copy or download the result for your document or code.'],
    example: { input: 'NOVA Tools — Version 2.0', output: 'nova tools — version 2.0', note: 'The version number, em dash and spacing remain unchanged.' },
    howItWorks: 'Runs JavaScript toLowerCase() on the input and writes the result straight back to the output field.',
    privacyInfo: 'All processing happens in your browser. The input is not uploaded or stored in a remote database.',
    relatedSlugs: ['uppercase-converter', 'title-case-converter', 'case-converter'],
  },
  'title-case-converter': {
    seoTitle: 'Title Case Converter — Capitalise Headings Online | NOVA Tools',
    description: 'Convert text to title case by capitalising the first letter of each word and lowercasing the rest.',
    seoDescription: 'Turn text into Title Case for headings and titles. Capitalises each word and handles short quoted forms in your browser.',
    whatItDoes: [
      'Converts words to title case: the first letter of each word is capitalised and the remaining letters are lowercased.',
      'Keeps short quoted forms such as ‘n’ or ’til lowercase and works with accented Latin letters.',
    ],
    howToUse: ['Paste a heading, title or sentence into the input area.', 'Review the title-cased output in real time.', 'Copy the result or adjust specific words manually if your style guide requires it.'],
    example: { input: 'a GUIDE to browser utilities', output: 'A Guide To Browser Utilities', note: 'Short function words are also capitalised unless they appear as a short quoted form.' },
    howItWorks: 'Matches words with a Unicode-aware Latin expression, lowercases each word and capitalises its first character, then adjusts short quoted forms.',
    privacyInfo: 'Text is transformed locally in the browser; no part of the input leaves the page.',
    relatedSlugs: ['uppercase-converter', 'lowercase-converter', 'sentence-case-converter'],
  },
  'remove-duplicate-lines': {
    seoTitle: 'Remove Duplicate Lines — Deduplicate Lists | NOVA Tools',
    description: 'Remove repeated lines from a list while keeping the first occurrence in its original position.',
    seoDescription: 'Remove duplicate lines from lists in your browser. Choose case-insensitive matching, trimming and empty-line removal options.',
    whatItDoes: [
      'Scans a list one line at a time and removes later duplicates so only the first occurrence of each line remains.',
      'You can ignore letter case, trim spaces before comparing lines and drop empty lines using the available options.',
    ],
    howToUse: ['Paste a list with one item per line.', 'Turn on ignore case, trim or drop empty lines if needed.', 'Copy or download the deduplicated list.'],
    example: { input: 'apple\nbanana\napple\ncherry\nbanana', output: 'apple\nbanana\ncherry', note: 'The first appearance of each line is kept and the original order is preserved.' },
    howItWorks: 'Tracks a set of normalised line values and keeps a line only when its value has not been seen earlier in the input.',
    privacyInfo: 'The list is processed in local browser memory and is not uploaded.',
    relatedSlugs: ['text-sorter', 'remove-extra-spaces', 'text-cleaner'],
  },
  'remove-extra-spaces': {
    seoTitle: 'Remove Extra Spaces — Clean & Trim Text | NOVA Tools',
    description: 'Collapse repeated spaces and tabs, trim line endings and reduce long blank gaps in pasted text.',
    seoDescription: 'Clean pasted text by collapsing extra spaces and tabs, trimming each line and reducing runs of blank lines in your browser.',
    whatItDoes: [
      'Replaces every run of spaces or tabs inside a line with a single space and trims spaces from both ends of each line.',
      'Also reduces three or more line breaks to a single blank line, which makes copied paragraph text easier to read and format.',
    ],
    howToUse: ['Paste text copied from a PDF, email or webpage.', 'Check the cleaned output beside the input.', 'Copy or download the cleaned version for your document.'],
    example: { input: 'Hello    world  \n\n\nNext   line', output: 'Hello world\n\nNext line', note: 'Extra spaces inside each line are reduced to one and the long blank gap becomes one blank line.' },
    howItWorks: 'Splits the input into lines, collapses horizontal whitespace with a regular expression, trims each line and joins the result back together.',
    privacyInfo: 'Cleaning runs only in your browser. The pasted text is not sent to a server.',
    relatedSlugs: ['text-cleaner', 'remove-duplicate-lines', 'find-and-replace'],
  },
  'text-reverser': {
    seoTitle: 'Text Reverser — Reverse Letters & Words Online | NOVA Tools',
    description: 'Reverse the order of characters in text while keeping emoji and accented letters intact.',
    seoDescription: 'Reverse text character by character in your browser. Unicode-aware handling keeps emoji and accented letters intact.',
    whatItDoes: [
      'Reverses the order of characters in the input, so the last character becomes the first.',
      'Works by Unicode code point rather than raw UTF-16 units, so emoji and accented letters are not split into broken pieces.',
    ],
    howToUse: ['Type or paste the text you want to reverse.', 'Read the reversed copy in the output panel.', 'Copy the result for puzzles, testing or creative text work.'],
    example: { input: 'NOVA Tools', output: 'slooN AVON', note: 'Spaces and capitalisation move with their characters.' },
    howItWorks: 'Splits the string into Unicode code points with Array.from(), reverses the array and joins it back into a string.',
    privacyInfo: 'The text never leaves your browser tab.',
    relatedSlugs: ['text-cleaner', 'case-converter', 'word-counter'],
  },
  'text-cleaner': {
    seoTitle: 'Text Cleaner — Remove HTML & Normalise Text | NOVA Tools',
    description: 'Clean pasted text by stripping HTML tags, decoding common entities and normalising quotes and dashes.',
    seoDescription: 'Strip HTML tags, decode entities and normalise curly quotes and dashes in pasted text. Runs locally in your browser.',
    whatItDoes: [
      'Removes script, style and other HTML tags from pasted markup and decodes numeric and common named HTML entities.',
      'Normalises non-breaking spaces, curly quotes and long dashes into plain text characters that are easier to reuse.',
    ],
    howToUse: ['Paste copied webpage or document text into the input area.', 'Review the cleaned plain text in the output panel.', 'Copy or download the cleaned text for your notes or publishing tool.'],
    example: { input: '<p>Hello&nbsp;<strong>world</strong> — “ready”</p>', output: 'Hello world - "ready"', note: 'Tags are removed, the non-breaking space becomes a space and curly punctuation is simplified.' },
    howItWorks: 'Uses ordered text replacements to remove script, style and tag blocks, decode numeric and named entities, then normalise special spaces and punctuation.',
    privacyInfo: 'Cleaning is local JavaScript; your text is not transmitted or stored by NOVA Tools.',
    relatedSlugs: ['remove-extra-spaces', 'html-entity-decoder', 'find-and-replace'],
  },
  'find-and-replace': {
    seoTitle: 'Find and Replace Text — Literal or Regex | NOVA Tools',
    description: 'Find literal text or a regular expression in your input and replace every match with new text.',
    seoDescription: 'Replace text with literal or regular-expression matching, optional case-insensitive search, and live preview in your browser.',
    whatItDoes: [
      'Searches your text for a literal string or a regular-expression pattern and replaces matches with the replacement text you provide.',
      'Supports case-insensitive matching and regular expressions so you can update repeated words, punctuation or structured patterns.',
    ],
    howToUse: ['Paste your text into the input area.', 'Enter the find text and the replacement text.', 'Enable Regex or ignore case if needed, then review and copy the result.'],
    example: { input: 'Text: cat, cat\nFind: cat\nReplace: dog', output: 'dog, dog', note: 'With Replace All active, both occurrences are changed in one pass.' },
    howItWorks: 'Builds a literal or RegExp pattern from your options and applies it to the text with a string replacement operation, returning the updated copy.',
    privacyInfo: 'Search and replacement happen in local memory; no text is uploaded.',
    relatedSlugs: ['regex-tester', 'remove-extra-spaces', 'text-cleaner'],
  },
  'json-validator': {
    seoTitle: 'JSON Validator — Check JSON Syntax & Structure | NOVA Tools',
    description: 'Check whether JSON text is valid and report its top-level type and content summary.',
    seoDescription: 'Validate JSON in your browser. See whether the syntax is valid along with the top-level type and a concise content summary.',
    whatItDoes: [
      'Parses the supplied text with JavaScript’s JSON parser and reports whether it is valid.',
      'For valid input it shows the top-level type (such as object or array) and a short count of the contents it found.',
    ],
    howToUse: ['Paste JSON into the input box.', 'Read the validation result: either a summary or a parsing error message.', 'Fix the reported syntax problem and check again.'],
    example: { input: '{"name":"NOVA","tools":320}', output: 'Valid JSON — Type: object', note: 'Invalid input shows the parser error instead of a summary.' },
    howItWorks: 'Runs JSON.parse inside a guarded block, then inspects the parsed value to describe its type and top-level size.',
    privacyInfo: 'Validation is performed locally; the JSON is never sent to a server.',
    relatedSlugs: ['json-formatter', 'json-minifier', 'json-to-csv'],
  },
  'json-minifier': {
    seoTitle: 'JSON Minifier — Compress JSON to One Line | NOVA Tools',
    description: 'Remove unnecessary whitespace from valid JSON to produce a compact single-line output.',
    seoDescription: 'Minify valid JSON by stripping indentation and extra whitespace in your browser. Invalid JSON returns a clear syntax error.',
    whatItDoes: [
      'Checks that the input is valid JSON, then removes indentation, spaces and line breaks that are not needed inside strings.',
      'Produces a compact string that is easier to paste into configuration files, API payloads or logs.',
    ],
    howToUse: ['Paste formatted JSON into the input area.', 'The minified output appears automatically if the JSON is valid.', 'Copy the compact result.'],
    example: { input: '{\n  "name": "NOVA",\n  "tools": 320\n}', output: '{"name":"NOVA","tools":320}', note: 'Spacing inside quoted strings is preserved; formatting whitespace is removed.' },
    howItWorks: 'Parses the input first so malformed text fails cleanly, then serialises the value again without indentation.',
    privacyInfo: 'Parsing and serialising happen in your browser; JSON content is not uploaded.',
    relatedSlugs: ['json-validator', 'json-formatter', 'json-to-csv'],
  },
  'json-to-csv': {
    seoTitle: 'JSON to CSV Converter — Export Arrays to CSV | NOVA Tools',
    description: 'Convert a JSON array of objects into CSV rows with a header row built from the object keys.',
    seoDescription: 'Convert JSON arrays of objects into CSV for spreadsheets. Column names come from keys; nested values are serialised safely.',
    whatItDoes: [
      'Reads a JSON array of plain objects and writes a CSV header from the keys it finds, keeping the first-seen column order.',
      'Each object becomes one row. Missing fields become empty cells and nested objects or arrays are written as JSON text.',
    ],
    howToUse: ['Paste a JSON array of objects, or a single object.', 'Review the CSV output and its header row.', 'Copy or download the CSV and open it in a spreadsheet.'],
    example: { input: '[{"name":"NOVA","tools":320}]', output: 'name,tools\nNOVA,320', note: 'Every key in the input appears once in the header row.' },
    howItWorks: 'Validates each item as a plain object, collects the union of keys in order and serialises the rows with CSV quoting for commas and quotes.',
    privacyInfo: 'The conversion runs locally in your browser; your JSON is not sent to a server.',
    relatedSlugs: ['csv-to-json', 'json-validator', 'data-converter'],
  },
  'csv-to-json': {
    seoTitle: 'CSV to JSON Converter — Header-Based Array Output | NOVA Tools',
    description: 'Convert CSV rows with a header into a JSON array of objects, turning numeric cells into numbers.',
    seoDescription: 'Convert CSV into a JSON array of objects in your browser. The first row is used as field names and numeric cells become numbers.',
    whatItDoes: [
      'Parses CSV text where the first row is a header and produces one JSON object per data row.',
      'Numeric-looking cells are converted to numbers, and rows with the wrong number of columns return a clear error instead of being guessed.',
    ],
    howToUse: ['Paste CSV text with a header row.', 'Check that each data row has the same number of columns.', 'Review the JSON array, then copy or download it.'],
    example: { input: 'name,tools\nNOVA,320', output: '[\n  {\n    "name": "NOVA",\n    "tools": 320\n  }\n]', note: 'The header becomes the object keys and the numeric cell becomes a number.' },
    howItWorks: 'Parses quoted CSV fields, checks every row width against the header, then builds objects with numeric detection for cell values.',
    privacyInfo: 'CSV parsing happens in your browser; no row data is uploaded.',
    relatedSlugs: ['json-to-csv', 'csv-viewer', 'json-validator'],
  },
  'base64-encoder': {
    seoTitle: 'Base64 Encoder — Encode Text to Base64 Online | NOVA Tools',
    description: 'Encode UTF-8 text as Base64 or URL-safe Base64 directly in your browser.',
    seoDescription: 'Encode UTF-8 text to standard or URL-safe Base64 in your browser without uploading the input. Copy or download the encoded result.',
    whatItDoes: [
      'Encodes UTF-8 text into a Base64 string using the browser’s built-in encoding support.',
      'The URL-safe option replaces + and / with - and _ and omits padding, which is useful for query strings and tokens.',
    ],
    howToUse: ['Paste or type text into the input area.', 'Turn on URL-safe Base64 if the output will be used in a URL or JWT-style token.', 'Copy or download the encoded string.'],
    example: { input: 'NOVA', output: 'Tk9WQQ==', note: 'With URL-safe mode, Base64 padding and + or / characters are converted for URL use.' },
    howItWorks: 'Encodes the text to UTF-8 bytes with TextEncoder, converts those bytes to a binary string and applies btoa(); the URL-safe option then swaps characters and strips padding.',
    privacyInfo: 'Encoding is local to your browser; the input is not transmitted or logged by NOVA Tools.',
    useCases: [
      'Encoding a short API credential, test payload or data fragment as Base64 text.',
      'Creating URL-safe token segments without +, / or trailing padding.',
      'Checking how accented text and emojis are represented in Base64.',
    ],
    limitations: [
      'Designed for text input. To encode an image or other file, use Image to Base64 or a dedicated file encoder.',
      'Base64 output is about one third larger than the input bytes and is not encrypted.',
    ],
    faqs: [
      { question: 'Does the Base64 Encoder encrypt my text?', answer: 'No. Base64 is reversible encoding, not encryption. Anyone with the encoded string can decode it without a key.' },
      { question: 'What does the URL-safe option change?', answer: 'It replaces + with - and / with _, and removes trailing = padding so the result can be used in URLs, query strings and token segments.' },
      { question: 'Can I encode emojis and non-English text?', answer: 'Yes. The text is converted to UTF-8 bytes before encoding, so emojis, accents and non-Latin scripts are preserved correctly.' },
    ],
    relatedSlugs: ['base64-decoder', 'base64', 'image-base64', 'url-encoder'],
  },
  'base64-decoder': {
    seoTitle: 'Base64 Decoder – Decode Base64 to UTF-8 Text | NOVA Tools',
    description: 'Decode standard or URL-safe Base64 back into readable UTF-8 text and report invalid input.',
    seoDescription: 'Decode standard or URL-safe Base64 back into readable UTF-8 text in your browser. Whitespace and missing padding are accepted; invalid input gets a clear error.',
    whatItDoes: [
      'Decodes standard or URL-safe Base64 text, accepting whitespace, - and _ characters and missing trailing padding.',
      'Converts the decoded bytes to UTF-8 text and reports a clear error when the characters are not valid Base64 or the bytes do not form readable UTF-8 text.',
      'Runs entirely in the current browser tab, so the Base64 string is not uploaded to a server.',
    ],
    howToUse: ['Paste the Base64 string into the input box.', 'Read the decoded UTF-8 text in the output panel.', 'If an error appears, check for characters outside A–Z, a–z, 0–9, +, / and =, or confirm that the payload is text rather than binary data.'],
    example: { input: 'Tk9WQQ==', output: 'NOVA', note: 'URL-safe strings without padding decode the same way.' },
    howItWorks: 'Removes whitespace, normalises URL-safe characters, restores missing padding, decodes with atob(), then converts the bytes to UTF-8 with a fatal TextDecoder so binary data is rejected cleanly.',
    privacyInfo: 'Decoding happens in local browser memory; the encoded text is not uploaded or stored by NOVA Tools.',
    useCases: [
      'Reading Base64 text copied from logs, configuration files, API responses or email headers.',
      'Decoding a URL-safe Base64 value that uses - and _ instead of + and /.',
      'Checking the UTF-8 text behind an encoded value before using it in a document or request.',
    ],
    limitations: [
      'Text only. Base64 for images, PDFs or other binary files is rejected because the bytes are not valid UTF-8; use Base64 to Image for image data.',
      'Decoding is not decryption. Base64 has no key and does not protect secrets.',
      'The output is not checked for meaning or safety. Only decode data you are authorised to inspect.',
    ],
    faqs: [
      { question: 'Can this tool decode URL-safe Base64?', answer: 'Yes. It accepts - and _ characters and adds missing = padding before decoding, so standard and URL-safe strings work in the same box.' },
      { question: 'Why do I get an error for valid-looking Base64?', answer: 'The decoded bytes may not be readable UTF-8 text, or the string may contain characters outside the Base64 alphabet. Binary payloads such as images need a different tool.' },
      { question: 'Is Base64 decoding the same as decryption?', answer: 'No. Base64 is reversible encoding with no secret key. It does not provide confidentiality or security.' },
      { question: 'Does my Base64 string leave my device?', answer: 'No. Decoding runs locally in your browser tab and the string is not uploaded or saved by NOVA Tools.' },
    ],
    guideSlugs: ['base64-is-encoding-not-encryption'],
    relatedSlugs: ['base64-encoder', 'base64', 'base64-to-image', 'url-decoder'],
  },
  'url-decoder': {
    seoTitle: 'URL Decoder — Decode Percent-Encoded URLs | NOVA Tools',
    description: 'Decode percent-encoded URL text and report broken % escapes with their position.',
    seoDescription: 'Decode percent-encoded URLs or components in your browser. Optional plus-to-space handling and clear errors for broken % escapes.',
    whatItDoes: [
      'Decodes percent escapes such as %20 and %2F back into readable URL text using decodeURIComponent().',
      'You can treat plus signs as spaces for form-encoded query strings, and broken % escapes are reported with the character position.',
    ],
    howToUse: ['Paste the encoded URL or component into the input box.', 'Enable “plus as space” if the value came from a form-encoded query string.', 'Copy or download the decoded result.'],
    example: { input: 'https%3A%2F%2Fnova-tools-dun.vercel.app%2Ftools%3Fq%3Dcsv', output: 'https://nova-tools-dun.vercel.app/tools?q=csv', note: 'Each %XX sequence is converted back to its character.' },
    howItWorks: 'Optionally replaces plus signs with spaces, validates that every % is followed by two hex digits, then decodes with decodeURIComponent().',
    privacyInfo: 'Decoding runs in your browser; the input is not sent to a server.',
    relatedSlugs: ['url-parser', 'url-encoder', 'base64-decoder'],
  },
  'jwt-decoder': {
    seoTitle: 'JWT Decoder — Inspect Token Header & Payload | NOVA Tools',
    description: 'Inspect a JSON Web Token header, payload and time claims without verifying its signature.',
    seoDescription: 'Decode a JWT header and payload in your browser and read exp and iat time claims. This inspector does not verify the signature.',
    whatItDoes: [
      'Splits a JSON Web Token into its header and payload segments and decodes the Base64URL JSON so you can read the claims.',
      'Shows the expiration time (exp) and issued-at time (iat) as readable dates when those claims are present. It does not verify the signature or trust the token.',
    ],
    howToUse: ['Paste a JWT into the input box.', 'Read the decoded header and payload in the output area.', 'To verify a token for authentication, use your server-side library and secret or public key instead.'],
    example: { input: 'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJOT1ZBLTciLCJleHAiOjE5MDAwMDAwMDB9.signature', output: '{"header":{"alg":"HS256"},"payload":{"sub":"NOVA-7","exp":1900000000},"expiresAt":"..."}', note: 'A decoded token is not proof that the token is valid or authentic.' },
    howItWorks: 'Converts each Base64URL segment to standard Base64, decodes it as UTF-8 and parses the JSON. The signature segment is ignored.',
    privacyInfo: 'Decoding happens locally in your browser, but avoid pasting live production credentials into any website. Prefer a short-lived test token when possible.',
    relatedSlugs: ['base64-decoder', 'base64-encoder', 'hash-generator'],
  },
  'html-entity-encoder': {
    seoTitle: 'HTML Entity Encoder — Escape Special Characters | NOVA Tools',
    description: 'Escape HTML-sensitive characters into entities so text displays safely inside markup.',
    seoDescription: 'Encode &, <, >, double quotes and apostrophes as HTML entities for safe text display in your browser.',
    whatItDoes: [
      'Replaces the five HTML-sensitive characters &, <, >, " and \' with their named or numeric entities.',
      'Useful when you need to show code or user text inside HTML without the browser interpreting it as tags or attributes.',
    ],
    howToUse: ['Paste the text or HTML snippet into the input area.', 'Review the encoded output where special characters became entities.', 'Copy the encoded text into your HTML source where it should display literally.'],
    example: { input: '<a href="x">Link & more</a>', output: '&lt;a href=&quot;x&quot;&gt;Link &amp; more&lt;/a&gt;', note: 'Tags display as readable text instead of rendering as elements.' },
    howItWorks: 'Applies ordered replacements for &, <, >, double quote and apostrophe with the matching HTML entity sequences.',
    privacyInfo: 'The conversion runs locally in your browser; pasted text is not uploaded.',
    relatedSlugs: ['html-entity-decoder', 'html-formatter', 'text-cleaner'],
  },
  'html-entity-decoder': {
    seoTitle: 'HTML Entity Decoder — Convert Entities to Text | NOVA Tools',
    description: 'Decode HTML character entities such as &amp; and &lt; into readable plain text in your browser.',
    seoDescription: 'Decode named and numeric HTML entities into readable text in your browser. See the result instantly without uploading your input.',
    whatItDoes: [
      'Converts HTML entities such as &amp;, &lt;, &gt; and numeric references into the characters they represent.',
      'Helpful when reading copied markup, RSS descriptions, CMS exports or JSON fields that store entity-escaped text.',
    ],
    howToUse: ['Paste the entity-escaped text into the input area.', 'Read the decoded plain text in the output panel.', 'Copy the result for your document or data file.'],
    example: { input: '&lt;p&gt;Hello &amp; welcome&lt;/p&gt;', output: '<p>Hello & welcome</p>', note: 'The output is plain text; tags are decoded rather than rendered.' },
    howItWorks: 'Uses the browser DOMParser in text/html mode to decode the entity string, then reads the decoded text content.',
    privacyInfo: 'Decoding happens in your browser; the markup is not sent to a server.',
    relatedSlugs: ['html-entity-encoder', 'text-cleaner', 'html-formatter'],
  },
  'random-string-generator': {
    seoTitle: 'Random String Generator — Secure Character Sets | NOVA Tools',
    description: 'Generate random strings from selected character sets using browser cryptographic randomness.',
    seoDescription: 'Generate random strings from 8 to 128 characters with upper, lower, number and symbol sets using crypto.getRandomValues in your browser.',
    whatItDoes: [
      'Creates a random string with a length from 8 to 128 characters using your chosen mix of uppercase, lowercase, numbers and symbols.',
      'Random values come from the browser’s crypto.getRandomValues() API rather than Math.random().',
    ],
    howToUse: ['Choose a length with the slider.', 'Select one or more character sets; if all are cleared, lowercase letters are used as a fallback.', 'Copy the generated string. Generate again for a new value.'],
    example: { input: 'Length: 16; Uppercase, lowercase, numbers', output: 'Example output (varies each time): 7Kp2mQ9xT4vR8sNz', note: 'Every run produces a new value, so the example is illustrative only.' },
    howItWorks: 'Builds a pool from the checked character sets, picks each character with a rejection-sampled crypto random index and joins the results.',
    privacyInfo: 'Strings are generated locally in your browser and are never transmitted or stored by NOVA Tools. For passwords, use the dedicated password generator with appropriate settings.',
    relatedSlugs: ['random-password', 'uuid-generator', 'password-strength-checker'],
  },
  'user-agent-parser': {
    seoTitle: 'User Agent Parser — View Browser & Device Info | NOVA Tools',
    description: 'View your current browser user-agent string, platform, language, CPU cores, screen size and online state.',
    seoDescription: 'Inspect your current browser environment: user agent, platform, language, hardwareConcurrency, screen resolution, colour depth and online status.',
    whatItDoes: [
      'Shows a JSON summary of the browser environment you are using right now: userAgent, platform, language, logical CPU cores, screen resolution, colour depth and online status.',
      'It reads live browser properties, so it describes the current device and browser rather than parsing an arbitrary pasted log line.',
    ],
    howToUse: ['Open the tool in the browser or device you want to check.', 'Read the generated JSON summary in the output panel.', 'Copy the values you need for a bug report or compatibility note.'],
    example: { input: 'Open the tool in your current browser', output: '{\n  "userAgent": "…",\n  "platform": "…",\n  "language": "en-US",\n  "cores": 8,\n  "screenResolution": "1920x1080",\n  "colorDepth": "24-bit",\n  "online": true\n}', note: 'Values depend on the browser and device that opens the page.' },
    howItWorks: 'Reads navigator.userAgent, navigator.platform, navigator.language, navigator.hardwareConcurrency, navigator.onLine and the screen dimensions, then formats them as JSON.',
    privacyInfo: 'The summary is built in your browser from standard navigator and screen properties. It is not uploaded unless you copy and share it yourself.',
    relatedSlugs: ['http-status-codes', 'url-parser', 'hash-generator'],
  },
  'regex-tester': {
    seoTitle: 'Regex Tester — Test Regular Expressions Online | NOVA Tools',
    seoDescription: 'Test regular expressions against sample text in your browser. See each match position, captured groups and optional replacement text.',
    howToUse: ['Enter the regular-expression pattern and any flags you need (g, i, m, s, u).', 'Paste or type sample text into the test area.', 'Review the highlighted matches, positions and captured groups, then add a replacement string to preview the result.'],
    relatedSlugs: ['find-and-replace', 'text-cleaner', 'json-validator'],
    whatItDoes: [
      'Tests a regular-expression pattern against sample text and highlights every match.',
      'Shows each match position and captured group, and previews replacement text when you supply a replacement.',
    ],
    example: { input: 'Pattern: support@[a-z.]+\nText: Contact support@nova.example for help.', output: '1 match: support@nova.example (index 8)', note: 'Enable the g flag to find every match instead of only the first.' },
    howItWorks: 'Builds a RegExp with the selected g, i, m, s and u flags, runs it over the sample text with a 500-match safety limit, then highlights matches and records their index and groups. Syntax errors are shown as an error message.',
    privacyInfo: 'The pattern and sample text stay in your browser; nothing is sent to a server.',
  },
  'cgpa-calculator': {
    seoTitle: 'CGPA Calculator — Credit-Weighted GPA (0–10) | NOVA Tools',
    seoDescription: 'Calculate a credit-weighted CGPA on a 0–10 scale from your course credits and grades. Runs locally in your browser with a worked formula.',
    howToUse: ['Add one row for each course and enter its credit value.', 'Enter the grade points on the 0–10 scale used by your institution.', 'Read the credit-weighted CGPA shown out of 10.0; adjust or remove rows as needed.'],
    relatedSlugs: ['gpa-calculator', 'percentage-calculator', 'scientific-calculator'],
    whatItDoes: [
      'Calculates a credit-weighted grade point average on a 0–10 scale from the courses you enter.',
      'Add or remove course rows, enter credits and grade points, and read the estimated GPA out of 10.0.',
    ],
    example: { input: 'Mathematics — 4 credits — grade 9\nPhysics — 3 credits — grade 8', output: '8.57 / 10.0', note: 'Calculation: (4×9 + 3×8) ÷ 7 credits = 60 ÷ 7 = 8.57.' },
    howItWorks: 'Adds credit × grade for every course, divides the total by the sum of credits and rounds the result to two decimals with toFixed(2).',
    privacyInfo: 'Course rows are stored only in page memory and are lost when you reload. Nothing is uploaded or saved to an account.',
  },
  'scientific-calculator': {
    seoTitle: 'Scientific Calculator — Trig, Logs & Powers | NOVA Tools',
    seoDescription: 'Evaluate powers, roots, logarithms, trigonometry, factorials and constants in DEG or RAD mode with memory keys and history.',
    howToUse: ['Type an expression such as sqrt(144) + 2^3 using the keypad or your physical keyboard.', 'Switch between DEG and RAD if you are working with angles.', 'Press = to calculate; use memory keys and Ans when you need to carry a value into the next expression.'],
    relatedSlugs: ['calculator', 'fraction-calculator', 'cgpa-calculator'],
    whatItDoes: [
      'Evaluates scientific expressions with powers, roots, logarithms, trigonometry, factorials and constants.',
      'Supports DEG and RAD angle modes, memory keys, a 12-entry history and physical-keyboard input.',
    ],
    example: { input: 'sqrt(144) + 2^3', output: '20', note: 'The expression preview shows the result before you press =; recent calculations remain in the history list.' },
    howItWorks: 'Parses the expression with a safe math evaluator, respects the selected DEG or RAD angle mode and rounds displayed results to 12 significant digits. The Ans key inserts the previous answer.',
    privacyInfo: 'Calculations run entirely in your browser. No expressions or history entries are sent to a server.',
  },
  'gradient-generator': {
    seoTitle: 'CSS Gradient Generator — Linear & Radial CSS | NOVA Tools',
    seoDescription: 'Create CSS linear or radial gradients from three colours and copy the ready-to-use background CSS with a live preview.',
    howToUse: ['Choose a linear or radial gradient.', 'Set the angle and pick the three colours.', 'Preview the result, then copy the generated CSS background declaration.'],
    relatedSlugs: ['box-shadow-generator', 'border-radius-generator', 'glassmorphism-generator'],
    whatItDoes: [
      'Builds CSS linear or radial gradients from three colours and an angle, with a live preview.',
      'Copies ready-to-paste background CSS for buttons, banners, cards and hero sections.',
    ],
    example: { input: 'Linear, 135°, #7657FF, #00D9FF, #FF6FD8', output: 'background: linear-gradient(135deg, #7657FF, #00D9FF, #FF6FD8);', note: 'Radial mode produces radial-gradient(circle at center, …) and hides the angle slider.' },
    howItWorks: 'Reads the gradient type, angle and three colour inputs, generates the matching CSS background declaration and updates the preview and code box as you change controls.',
    privacyInfo: 'The colours and CSS are generated locally in your browser; no design data is uploaded.',
  },
  'hash-generator': {
    seoTitle: 'Hash Generator — SHA-256, SHA-512 & SHA-1 | NOVA Tools',
    seoDescription: 'Generate SHA-256, SHA-384, SHA-512 and SHA-1 hex hashes from text in your browser using Web Crypto. Copy all digests at once.',
    howToUse: ['Type or paste the text you want to hash.', 'Read the SHA-256, SHA-384, SHA-512 and SHA-1 hex digests.', 'Copy an individual hash, or copy all four at once; toggle uppercase hex if needed.'],
    relatedSlugs: ['file-hash-checker', 'checksum-generator', 'base64-encoder'],
    whatItDoes: [
      'Computes SHA-256, SHA-384, SHA-512 and SHA-1 hexadecimal digests of typed text using Web Crypto.',
      'Lets you switch to uppercase hex and copy all four hashes at once. Empty text shows a prompt instead of hashes.',
    ],
    example: { input: 'hello', output: 'SHA-256: 2cf24dba5fb0a30e26e83b2ac5b9e29e1b161e5c1fa7425e73043362938b9824', note: 'SHA-1, SHA-384 and SHA-512 hashes are shown in the same panel; SHA-1 is included for legacy checksum checks, not security.' },
    howItWorks: 'Encodes the text as UTF-8 with TextEncoder, asks crypto.subtle.digest() for each algorithm and converts the bytes to lowercase hex, optionally uppercasing the display.',
    privacyInfo: 'Hashing is local and one-way. Your text is not transmitted or stored, but treat a hash of a short secret as sensitive because short inputs can be guessed.',
  },
  'csv-viewer': {
    seoTitle: 'CSV Viewer — Preview Delimited Data as a Table | NOVA Tools',
    seoDescription: 'Preview pasted CSV data as a searchable table in your browser. The first row becomes the header and each line becomes a row.',
    howToUse: ['Paste comma-separated text with a header row into the input box.', 'Browse the resulting table and use the search field to filter rows.', 'Keep in mind that fields containing commas are not combined; use a CSV parser for quoted fields.'],
    relatedSlugs: ['csv-to-json', 'json-to-csv', 'data-converter'],
    whatItDoes: [
      'Displays pasted CSV text as a table with a searchable list of rows.',
      'The viewer is intentionally simple: it splits rows on new lines and columns on commas, so quoted fields that contain commas are not combined into a single cell.',
    ],
    example: { input: 'name,role\nAda,Engineer\nGrace,Admiral', output: 'A table with columns name and role and two data rows: Ada / Engineer and Grace / Admiral.', note: 'The first line is always treated as the header row.' },
    howItWorks: 'Splits the input on newlines, uses the first line for headers, trims cells and strips surrounding double quotes, then renders the rows and filters them with the search box.',
    privacyInfo: 'CSV text is parsed in your browser and is not uploaded or saved.',
  },
  'readability-checker': {
    seoTitle: 'Readability Checker — Flesch Reading Ease Score | NOVA Tools',
    seoDescription: 'Score text with Flesch Reading Ease and an estimated US grade level, with word and sentence counts, all in your browser.',
    howToUse: ['Paste the text you want to review into the input area.', 'Read the Flesch Reading Ease score, difficulty label and estimated grade level.', 'Use the word and sentence counts to revise long or hard-to-read passages.'],
    relatedSlugs: ['word-counter', 'character-counter', 'text-cleaner'],
    whatItDoes: [
      'Scores pasted text with the Flesch Reading Ease formula and estimates a US school grade level.',
      'Shows a plain-language difficulty label and updates while you edit, alongside word and sentence counts.',
    ],
    example: { input: 'The cat sat on the mat. The dog ran fast.', output: 'Flesch Reading Ease: 100 / 100 — Very Easy (5th Grade)', note: 'Syllable counts are estimated from vowel groups, so treat the score as a guide rather than a precise editorial grade.' },
    howItWorks: 'Counts words, sentences and estimated syllables, then applies 206.835 − 1.015 × (words ÷ sentences) − 84.6 × (syllables ÷ words), clamps the result to 0–100 and maps it to a grade band.',
    privacyInfo: 'The text is analysed locally in your browser and is not sent to a server.',
  },
  'random-number': {
    seoTitle: 'Random Number Generator — Pick a Range | NOVA Tools',
    seoDescription: 'Generate up to 50 random whole numbers between a minimum and maximum value, inclusive. Each draw is independent and runs locally.',
    howToUse: ['Enter the minimum and maximum values for the range.', 'Set how many numbers you want, up to 50.', 'Generate the numbers and copy the result; each draw is independent, so repeats are possible.'],
    relatedSlugs: ['random-choice', 'random-string-generator', 'password-generator'],
    whatItDoes: [
      'Generates up to 50 whole numbers between a minimum and maximum value, inclusive.',
      'If you enter the minimum and maximum in reverse order, the tool swaps them before generating.',
    ],
    example: { input: 'Minimum: 1, Maximum: 6, Count: 3', output: 'Example output (varies): 4, 1, 6', note: 'Each draw is independent, so the same number can appear more than once.' },
    howItWorks: 'Uses Math.min and Math.max to order the bounds, then calls Math.floor(Math.random() × (max − min + 1)) + min for each requested number. Count is kept between 1 and 50.',
    privacyInfo: 'Numbers are generated locally using Math.random(). This is suitable for games, draws and sampling, but not for passwords, encryption keys or other security tokens.',
  },
  'jpg-to-pdf': {
    whatItDoes: [
      'Places one or more JPG, PNG, WebP, GIF, BMP or AVIF images into a single PDF, one image per page.',
      'JPG and PNG files are embedded directly; other browser-supported formats are decoded and embedded as PNG. Animated GIFs use the first frame.',
    ],
    example: { input: 'cover.jpg and page-2.png', output: 'A two-page PDF with cover.jpg first and page-2.png second.', note: 'You can reorder selected images before converting; each page uses the image dimensions at 72 dpi.' },
    howItWorks: 'Creates a new PDF with pdf-lib, embeds each JPG or PNG from its bytes, decodes other image formats through the browser canvas, adds a page per image and offers the finished PDF for download.',
    privacyInfo: 'Images are read and converted locally in your browser; they are never uploaded to a server.',
  },
  'pdf-page-rotator': {
    whatItDoes: [
      'Rotates selected pages of a PDF by 90, 180 or 270 degrees clockwise and saves a new copy.',
      'You can enter individual page numbers or ranges such as 1, 3, 5-8 while leaving all other pages unchanged.',
    ],
    example: { input: 'A 12-page PDF; pages 1, 3, 5-8; angle 90° clockwise', output: 'A new PDF where pages 1, 3, 5, 6, 7 and 8 are rotated 90° clockwise.', note: 'Page content is not rasterised; the page rotation value is changed and the rest of the document is preserved.' },
    howItWorks: 'Loads the PDF with pdf-lib, parses the page-range expression, adds the chosen rotation to each matching page and saves the updated document for download.',
    privacyInfo: 'PDF processing happens in your browser. Your file is not uploaded.',
  },
  'pdf-page-extractor': {
    whatItDoes: [
      'Extracts specific pages from a PDF into a new document using page numbers and ranges.',
      'Accepts entries such as 1, 3, 5-8 and validates them against the page count before building the output file.',
    ],
    example: { input: 'A 10-page PDF; extract pages 2-4', output: 'A 3-page PDF containing pages 2, 3 and 4.', note: 'Ranges include both ends, so 2-4 means pages 2, 3 and 4.' },
    howItWorks: 'Parses the range text, rejects invalid or out-of-range page numbers, copies the matching pages with pdf-lib into a new PDF and publishes the result for download.',
    privacyInfo: 'The PDF stays on your device. Extraction uses browser code and no upload is performed.',
  },
  'pdf-page-deleter': {
    whatItDoes: [
      'Removes one or more selected pages from a PDF and saves the remaining pages as a new file.',
      'Enter a page number, a list or a range. The tool rejects a request that would delete every page.',
    ],
    example: { input: 'An 8-page PDF; remove page 3', output: 'A 7-page PDF with page 3 removed and all other pages in their original order.', note: 'Page numbers refer to the original document before deletion.' },
    howItWorks: 'Loads the PDF with pdf-lib, parses the pages to remove, checks that at least one page remains, deletes the selected indices and saves the new document.',
    privacyInfo: 'Your PDF is processed locally in the browser and is not uploaded.',
  },
  'file-hash-checker': {
    whatItDoes: [
      'Calculates SHA-256, SHA-384 and SHA-1 fingerprints of a local file so you can compare it with a trusted checksum.',
      'The selected file is read on your device and the resulting hex digests can be copied individually.',
    ],
    example: { input: 'A local file whose contents are the text hello', output: 'SHA-256: 2cf24dba5fb0a30e26e83b2ac5b9e29e1b161e5c1fa7425e73043362938b9824', note: 'The same panel also shows SHA-384 and SHA-1; matching SHA-1 alone is not a strong security check.' },
    howItWorks: 'Reads the file into an ArrayBuffer, hashes it with crypto.subtle.digest() for SHA-256, SHA-384 and SHA-1, and converts each digest to hexadecimal.',
    privacyInfo: 'The file is read locally and never uploaded. Large files can take a moment because hashing uses your device CPU.',
  },
  'file-size-checker': {
    whatItDoes: [
      'Shows a file’s exact size in bytes, a readable size, reported MIME type and last-modified date.',
      'Reads metadata from the browser File API without uploading or parsing the file contents.',
    ],
    example: { input: 'A 1,536,000-byte PDF file', output: 'Raw Bytes: 1,536,000 bytes\nHuman Readable: 1.46 MB\nMIME Type: application/pdf\nLast Modified: file date', note: 'Readable sizes use 1024-based units and two decimal places.' },
    howItWorks: 'Reads size, type and lastModified from the selected File object and divides the byte count by powers of 1024 to produce the readable size.',
    privacyInfo: 'Only file metadata is read in your browser; file contents are not uploaded.',
  },
  'base64': {
    seoTitle: 'Base64 Encoder & Decoder – Text, URL-Safe & UTF-8 | NOVA Tools',
    description: 'Encode UTF-8 text to Base64 or decode Base64 back to readable text directly in your browser.',
    seoDescription: 'Encode text to Base64 or decode Base64 back to UTF-8 text in your browser. Supports emojis, accents and URL-safe Base64 with clear error messages.',
    whatItDoes: [
      'Encodes UTF-8 text as standard Base64, including accented letters, non-Latin scripts and emojis.',
      'Decodes standard or URL-safe Base64 back into readable text and reports a clear error when the input is malformed or not valid UTF-8.',
      'Includes a URL-safe option that replaces + and / with - and _ and removes trailing padding for URLs and tokens.',
    ],
    howToUse: [
      'Choose Encode to Base64 or Decode Base64 at the top of the tool.',
      'Paste the text or Base64 string into the input box; the result updates as you type.',
      'Turn on URL-safe Base64 when the encoded value will be used in a URL or token.',
      'Use the copy button to take the result, or read the error message if decoding fails.',
    ],
    example: { input: 'Text: “Simple tools. Done well.”', output: 'Base64: “U2ltcGxlIHRvb2xzLiBEb25lIHdlbGwu”', note: 'Text is encoded as UTF-8 bytes so accents such as café and emojis decode without corruption.' },
    howItWorks: 'Encoding converts text to UTF-8 bytes with TextEncoder, builds a binary string and applies btoa(). Decoding cleans whitespace and URL-safe characters, restores padding, then uses atob() with a fatal UTF-8 TextDecoder.',
    privacyInfo: 'Encoding and decoding run in your browser tab. Text and decoded values are not sent to or stored by NOVA Tools.',
    useCases: [
      'Preparing basic authentication headers, data URLs or API payloads that expect Base64 text.',
      'Reading Base64 values found in logs, configuration files or email headers.',
      'Testing whether UTF-8 text, accents and emojis survive an encode and decode round trip.',
    ],
    limitations: [
      'Base64 is reversible encoding, not encryption, and must not be used to protect secrets.',
      'The encoder accepts text, not file pickers. Use Image to Base64 for image files or Base64 to Image for image data URLs.',
      'Decoding rejects bytes that are not valid UTF-8 text, such as most image or PDF data.',
    ],
    faqs: [
      { question: 'Is Base64 encryption?', answer: 'No. Base64 is a reversible encoding that represents bytes as printable ASCII characters. It provides no confidentiality and needs no secret key.' },
      { question: 'Does the tool support emojis and accented letters?', answer: 'Yes. Text is converted to UTF-8 bytes before encoding, so emojis, accents and non-Latin scripts survive an encode and decode round trip.' },
      { question: 'What is URL-safe Base64?', answer: 'URL-safe Base64 replaces + with - and / with _, and removes trailing = padding so the value is safer to place in query strings, paths and tokens.' },
      { question: 'Why does decoding fail with an error?', answer: 'The string may contain characters outside the Base64 alphabet, or the decoded bytes may be binary data rather than readable UTF-8 text. Check the copied value or use Base64 to Image for images.' },
    ],
    guideSlugs: ['base64-is-encoding-not-encryption'],
    relatedSlugs: ['base64-decoder', 'base64-encoder', 'base64-to-image', 'url-encoder'],
  },
  'random-choice': {
    seoTitle: 'Random Choice Picker – Pick from a List at Random | NOVA Tools',
    description: 'Make a quick random pick from a custom list of options in your browser.',
    seoDescription: 'Paste a list of options and pick one at random in your browser. Each non-empty line has equal odds for names, meals, chores and quick decisions.',
    whatItDoes: [
      'Reads the options in the text area, one per line, and selects a single line at random when you press Pick a Random Item.',
      'Gives every non-empty line the same chance of being selected, so a simple list of meals, names, tasks or places is enough to make a decision.',
    ],
    howToUse: [
      'Type or paste one option per line in the text area; blank lines are ignored.',
      'Press Pick a Random Item to draw one option.',
      'Press the button again for a fresh pick, or edit the list and choose again.',
    ],
    example: { input: 'Pizza\nSushi\nTacos\nBurger', output: 'Selected Choice: Tacos', note: 'Each of the four lines has an equal 1-in-4 chance on every press.' },
    howItWorks: 'Splits the text area on line breaks, trims and removes empty lines, then selects one entry with Math.floor(Math.random() * options.length). Nothing is sent to a server.',
    privacyInfo: 'The list stays in this browser tab. It is not uploaded, saved or added to your history.',
    useCases: [
      'Choosing where to eat, what to watch or which task to do first from a shortlist.',
      'Picking a name, prize or participant from a small group for a casual draw.',
      'Breaking a tie between a few named options when any result is acceptable.',
    ],
    limitations: [
      'Uses Math.random(), not the Web Crypto API. Do not use it for security tokens, passwords, lotteries or anything that needs audited randomness.',
      'Every line has equal weight; there is no option to give one choice a higher chance, and repeated lines count as separate entries.',
      'Only the most recent pick is shown, and the list is not saved after you close or reload the page.',
    ],
    faqs: [
      { question: 'Does every option have the same chance?', answer: 'Yes. After blank lines are removed, each remaining line has equal probability on every press. If the same text appears twice, it counts as two entries.' },
      { question: 'Is this random picker suitable for prizes or security?', answer: 'No. It uses Math.random(), which is intended for ordinary selection, not cryptographic or audited draws. Use a verified random source for anything with legal or security value.' },
      { question: 'Are blank lines or extra spaces counted?', answer: 'Blank lines are ignored, and each line is trimmed before it is added to the pool of choices.' },
      { question: 'Is the list saved if I close the page?', answer: 'No. The options stay in the current tab only and are cleared when you leave or reload the page.' },
    ],
    guideSlugs: ['pick-a-random-choice-fairly'],
    relatedSlugs: ['random-number', 'random-question-picker', 'username-generator', 'pin-generator'],
  },
  'sql-formatter': {
    seoTitle: 'SQL Formatter – Format & Indent SQL Queries | NOVA Tools',
    description: 'Format SQL queries in your browser by capitalising common keywords and splitting main clauses onto new lines.',
    seoDescription: 'Format SQL queries in your browser by capitalising common keywords and splitting main clauses onto new lines. Check strings and comments afterwards.',
    whatItDoes: [
      'Rewrites common SQL keywords such as SELECT, FROM, WHERE, JOIN, GROUP BY and ORDER BY in uppercase so the structure of a query is easier to scan.',
      'Places main clauses on separate lines, including SELECT, FROM, WHERE, GROUP BY, HAVING, ORDER BY, LIMIT, JOIN variants, SET and VALUES.',
      'Trims leading and trailing whitespace and copies the formatted query for use in an editor, ticket or documentation.',
    ],
    howToUse: [
      'Paste the SQL query into the input area.',
      'Read the formatted query in the output panel.',
      'Check quoted strings, comments and identifier case before copying the result into your database tool.',
    ],
    example: { input: 'select id, name from users where active = 1 order by id desc;', output: 'SELECT id, name\nFROM users\nWHERE active = 1\nORDER BY id desc;', note: 'Main clauses move to new lines and the listed keywords become uppercase.' },
    howItWorks: 'Runs ordered regular-expression replacements for a fixed list of common SQL keywords and main clauses. It does not parse the SQL grammar, validate syntax or connect to a database.',
    privacyInfo: 'Formatting happens in your browser tab. The query text is not uploaded or saved by NOVA Tools.',
    useCases: [
      'Making a minified or single-line query easier to read during debugging or code review.',
      'Tidying a short SQL snippet before sharing it in documentation, a ticket or a message.',
      'Giving a query a consistent uppercase keyword style before pasting it into a database client.',
    ],
    limitations: [
      'Formatting is regex-based, not a full SQL parser. Keyword matching can change text inside quoted strings, comments or identifiers, so review the output carefully and keep a copy of the original.',
      'It does not validate SQL syntax, check table or column names, format every dialect-specific command or add indentation inside subqueries.',
      'Keywords that also appear as column names or string values may be uppercased unintentionally.',
    ],
    faqs: [
      { question: 'Which SQL dialects does the formatter support?', answer: 'It targets common ANSI-style keywords such as SELECT, FROM, WHERE, JOIN, GROUP BY and ORDER BY. Dialect-specific syntax is left as entered and is not parsed or validated.' },
      { question: 'Does the formatter check whether my query is valid SQL?', answer: 'No. It formats text with regular expressions and does not connect to a database or check the SQL grammar. Run the query in your database client to validate it.' },
      { question: 'Will formatting change text inside quotes or comments?', answer: 'It can. Keyword replacements are applied across the whole input, so words like SELECT inside a string literal or comment may be uppercased. Review the result before using it.' },
      { question: 'Does my query leave my browser?', answer: 'No. Formatting runs locally in your browser tab and the query is not uploaded or stored by NOVA Tools. Avoid pasting live credentials or private data.' },
    ],
    guideSlugs: ['format-sql-queries'],
    relatedSlugs: ['json-formatter', 'html-formatter', 'csv-to-sql', 'regex-tester'],
  },
  'http-status-codes': {
    seoTitle: 'HTTP Status Codes – 2xx to 5xx Reference | NOVA Tools',
    description: 'Search a quick reference of common HTTP response status codes and filter them by class.',
    seoDescription: 'Look up 18 common HTTP status codes from 200 to 504 by code number or name. Filter by 2xx, 3xx, 4xx or 5xx class and click a card to copy the code and title.',
    whatItDoes: [
      'Provides a quick reference of 18 common HTTP status codes, from 200 OK and 301 Moved Permanently to 404 Not Found and 504 Gateway Timeout.',
      'Searches by code number, status name or description, and filters the list by 2xx, 3xx, 4xx or 5xx class.',
      'Copies a status code and its title to the clipboard when you click a card.',
    ],
    howToUse: [
      'Type a code number or word such as 404, gateway or rate into the search box.',
      'Use the all, 2xx, 3xx, 4xx or 5xx buttons to narrow the list.',
      'Click a status card to copy the code and name, such as 429 Too Many Requests.',
    ],
    example: { input: 'Search: 429', output: '429 Too Many Requests — the client has sent too many requests in a given amount of time.', note: 'Clicking the card copies “429 Too Many Requests”.' },
    howItWorks: 'Uses a built-in list of 18 common HTTP status codes with short descriptions. It makes no network request and is a quick lookup aid, not a complete RFC or IANA registry.',
    privacyInfo: 'Search terms and copied codes stay in your browser tab. No lookup is sent to a server.',
    useCases: [
      'Remembering what a code from a browser DevTools Network panel or server log means.',
      'Telling 401 Unauthorized apart from 403 Forbidden, or 301 from 302, while debugging a request.',
      'Copying the correct status line into API notes, tests or documentation.',
    ],
    limitations: [
      'Covers 18 common codes only, not every registered HTTP status code or vendor-specific code.',
      'Descriptions are short plain-English summaries for quick reference, not official RFC specification text.',
      'The tool does not send requests, inspect headers or test a live endpoint.',
    ],
    faqs: [
      { question: 'What is the difference between 401 and 403?', answer: '401 Unauthorized means authentication is missing or has failed. 403 Forbidden means the server understood the request but refuses to allow access, often after authentication.' },
      { question: 'When should I use 301 instead of 302?', answer: 'Use 301 Moved Permanently when a resource has a new permanent address. Use 302 Found for a temporary redirect that may change later.' },
      { question: 'What does 429 Too Many Requests mean?', answer: 'The client has sent too many requests in a given time. The server is rate limiting the client and may include a Retry-After header.' },
      { question: 'Does the reference cover every HTTP status code?', answer: 'No. It lists 18 common codes for quick lookup. Check the IANA HTTP Status Code Registry or the relevant RFC for a complete list and formal definitions.' },
    ],
    guideSlugs: ['understand-http-status-codes'],
    relatedSlugs: ['http-header-analyzer', 'url-parser', 'meta-tag-generator', 'user-agent-parser'],
  },
  'code-playground': {
    seoTitle: 'HTML CSS JS Playground – Run Code Online | NOVA Tools',
    description: 'Write HTML, CSS and JavaScript in tabbed editors, run a sandboxed preview, inspect console logs and export a single HTML file.',
    seoDescription: 'Write HTML, CSS and JavaScript in separate tabs, run the page in a sandboxed preview, read console output and export one self-contained HTML file.',
    whatItDoes: [
      'Provides separate HTML, CSS and JavaScript editor tabs beside a preview pane that runs your page in a sandboxed iframe.',
      'Captures console.log, warnings and runtime errors in a Console tab, and stops the preview if the sandbox does not respond within about eight seconds.',
      'Loads three starter templates (Counter App, Neon Cyberpunk Card and 2D Particle Canvas) and exports your code as one self-contained HTML file.',
    ],
    howToUse: [
      'Switch between the HTML, CSS and JS tabs and enter your code, or load a starter template.',
      'Select Run Preview to execute the page; use Stop to end the preview.',
      'Open the Console tab to read logged messages and runtime errors.',
      'Select Export .HTML to download a single file containing your markup, styles and script.',
    ],
    example: { input: 'Load the Counter App template and select Run Preview', output: 'An interactive counter rendered inside the preview pane', note: 'Preview code executes inside a sandboxed iframe without same-origin access to NOVA Tools.' },
    howItWorks: 'Builds one HTML document with your CSS in a style element and your JavaScript in a script element, then sends it to a sandboxed iframe preview page. Console output returns through window.postMessage from that specific frame; exported files omit the console bridge.',
    privacyInfo: 'Editing and preview execution happen locally in your browser tab. The preview iframe has no same-origin access to NOVA Tools storage. Avoid pasting live secrets into any online editor.',
    useCases: [
      'Trying a small HTML, CSS or JavaScript idea without creating project files.',
      'Teaching or demonstrating a browser API and reading its console output in one place.',
      'Preparing a self-contained demo page that can be exported and opened locally or shared.',
    ],
    limitations: [
      'Each project is a single HTML document with inline CSS and JavaScript. There is no server runtime, build step, package manager or multi-file project support.',
      'The sandbox uses allow-scripts without allow-same-origin, so preview code cannot read NOVA Tools cookies or storage; sandbox storage may not persist between runs.',
      'The Console tab keeps the most recent 50 messages, and a preview that does not report readiness within about eight seconds is stopped.',
      'Browser APIs are supported as your browser allows; code that needs a backend, API keys or local files must be adapted or run elsewhere.',
    ],
    faqs: [
      { question: 'Does the preview run automatically as I type?', answer: 'No. Edit your code in the tabs, then select Run Preview to execute the current HTML, CSS and JavaScript together.' },
      { question: 'Is preview JavaScript isolated from NOVA Tools?', answer: 'Yes. The preview runs in a sandboxed iframe without allow-same-origin, so it cannot access NOVA Tools cookies or browser storage for the main site.' },
      { question: 'Can I use external libraries?', answer: 'You can reference a library with a script tag if the preview can load it, but there is no package manager or build pipeline. Exported files include only the code you entered.' },
      { question: 'What does Export .HTML download?', answer: 'A single HTML file containing your HTML, a style block for your CSS and a script block for your JavaScript, suitable for opening directly in a browser.' },
    ],
    guideSlugs: ['test-html-css-javascript-in-browser'],
    relatedSlugs: ['html-formatter', 'css-formatter', 'javascript-minifier', 'regex-tester'],
  },
  'checklist-maker': {
    seoTitle: 'Checklist Maker – Online Checklist with Progress | NOVA Tools',
    description: 'Make a simple checklist in your browser with a progress bar, saved on this device.',
    seoDescription: 'Make a simple checklist in your browser. Add items, tick them off, watch the progress bar update and delete or clear items. The list is saved on this device.',
    whatItDoes: [
      'Creates a simple checklist: type an item, add it to the list and tick it off when it is done.',
      'Shows a live count such as “2 of 5 done” with a percentage progress bar as items are completed.',
      'Lets you delete individual items or clear the whole list, and saves the current list in this browser between visits.',
    ],
    howToUse: [
      'Type a task into the Add a checklist item field and press Add or Enter.',
      'Tick the checkbox beside an item when it is finished; the progress bar updates immediately.',
      'Use the bin button to remove one item, or Clear checklist to empty the list.',
    ],
    example: { input: 'Pack passport, charger', output: '2 of 2 done · 100%', note: 'Completed items stay in the list with a strike-through until you delete or clear them.' },
    howItWorks: 'Keeps the checklist as a list of items with a done flag in this browser’s localStorage under the key nova_everyday_checklist. Every change is saved on the device and read back when the page opens.',
    privacyInfo: 'Your checklist is saved only in this browser on this device. It is not uploaded, linked to an account or synced to other devices.',
    useCases: [
      'Making a packing, shopping or travel checklist before leaving home.',
      'Tracking a short set of steps for a task, study session or weekly routine.',
      'Keeping a reusable opening or closing checklist for a small project.',
    ],
    limitations: [
      'Holds one checklist at a time. There are no multiple named lists, due dates, reminders, sharing or export options.',
      'Saved only in the current browser. It will not appear in another browser, on another device or in private windows after they close.',
      'Clearing this site’s browser data or using Clear checklist removes the saved items permanently.',
    ],
    faqs: [
      { question: 'Where is my checklist saved?', answer: 'In this browser’s local storage on the current device. It is not sent to a server and is not synced to other devices.' },
      { question: 'Can I make more than one checklist?', answer: 'No. The tool keeps a single checklist. Clear or edit the list when you want to reuse it for a new job.' },
      { question: 'Will my checklist still be here after I close the browser?', answer: 'It is restored when you return in the same browser, unless you cleared the list or cleared this site’s browser data.' },
      { question: 'Can I export or share the list?', answer: 'Not from this tool. You can copy item text manually if you need it elsewhere.' },
    ],
    guideSlugs: ['make-a-checklist-you-will-use'],
    relatedSlugs: ['daily-task-planner', 'pomodoro-timer', 'word-counter', 'text-diff'],
  },
  'file-type-detector': {
    description: 'Inspect the browser-reported MIME type, filename and size of a selected file as a quick hint.',
    seoDescription: 'Check the MIME type, name and size a browser reports for a local file. This metadata hint does not inspect magic bytes or guarantee file safety.',
    whatItDoes: [
      'Shows the MIME type, filename, raw byte size and last-modified date that the browser reports for a selected file.',
      'This is metadata only: the tool does not inspect magic bytes, so a misleading extension or missing MIME type is possible.',
    ],
    howToUse: ['Select or drop a file from your device.', 'Read the reported MIME type and file details in the breakdown panel.', 'Use the MIME value only as a hint and verify unknown files with a dedicated security scanner when needed.'],
    example: { input: 'photo.png with browser-reported MIME type image/png', output: 'MIME Type: image/png\nName: photo.png\nRaw Bytes: file size in bytes\nLast Modified: file date', note: 'If the browser cannot determine a type, the tool displays application/octet-stream.' },
    howItWorks: 'Reads File.name, File.type, File.size and File.lastModified from the browser File API. It does not open the file to read magic-byte signatures.',
    privacyInfo: 'The browser supplies the metadata locally; the file is not uploaded. Do not rely on this check alone to decide whether a file is safe.',
  },
};

/**
 * Contextual tool-to-guide links. Kept separate from the longer content
 * overrides so legacy registry entries can link to the most useful guides
 * without copying their whole record. Every slug must exist in GUIDES.
 */
export const TOOL_GUIDE_SLUGS: Record<string, string[]> = {
  'base64': ['base64-is-encoding-not-encryption'],
  'base64-decoder': ['base64-is-encoding-not-encryption'],
  'base64-encoder': ['base64-is-encoding-not-encryption'],
  'base64-to-image': ['base64-is-encoding-not-encryption'],
  'image-base64': ['base64-is-encoding-not-encryption'],
  'image-resizer': ['resize-images-without-distortion', 'compress-images-for-web', 'choose-jpeg-png-webp-avif'],
  'image-compressor': ['compress-images-for-web', 'choose-jpeg-png-webp-avif', 'resize-images-without-distortion'],
  'gradient-generator': ['build-css-gradients', 'check-colour-contrast'],
  'wcag-contrast-checker': ['check-colour-contrast', 'build-css-gradients'],
  'hex-color-tools': ['check-colour-contrast', 'build-css-gradients'],
  'random-choice': ['pick-a-random-choice-fairly'],
  'random-number': ['pick-a-random-choice-fairly'],
  'random-question-picker': ['pick-a-random-choice-fairly'],
  'sql-formatter': ['format-sql-queries'],
  'csv-to-sql': ['format-sql-queries'],
  'http-status-codes': ['understand-http-status-codes'],
  'code-playground': ['test-html-css-javascript-in-browser'],
  'checklist-maker': ['make-a-checklist-you-will-use'],
  'daily-task-planner': ['make-a-checklist-you-will-use'],
  'text-diff': ['compare-two-text-versions'],
};

/**
 * Priority B depth pass: use cases, limitations, authored FAQs, corrected
 * descriptions and contextual guide links for useful tools that still shipped
 * with generated FAQs or no guide links. Low-value and niche tools are left
 * unchanged on purpose.
 */
export const PRIORITY_B_ENHANCEMENTS: Record<string, Partial<ToolDefinition>> = {};

Object.assign(PRIORITY_B_ENHANCEMENTS, {
  'uppercase-converter': {
    useCases: [
      'Changing headings, labels or coupon codes to ALL CAPS before publishing.',
      'Checking how pasted copy, names or slogans read in uppercase.',
      'Normalising short codes or tags that must follow an uppercase convention.',
    ],
    limitations: [
      'Uses standard JavaScript toUpperCase(), so it does not apply locale-specific rules such as Turkish dotted and dotless i.',
      'Letters already in uppercase stay unchanged, and numbers, punctuation, spaces and line breaks are left as they are.',
      'It does not fix spacing or title style; use Text Cleaner or Title Case Converter for those jobs.',
    ],
    faqs: [
      { question: 'Does the Uppercase Converter change punctuation or line breaks?', answer: 'No. Only letters change. Numbers, spaces, punctuation and line breaks stay exactly where they were.' },
      { question: 'Will accented or non-English letters work?', answer: 'Letters with Unicode uppercase forms are converted, including common accented Latin letters. Locale-specific rules, such as Turkish i, are not applied.' },
      { question: 'Is my text sent to a server?', answer: 'No. The conversion runs in your browser tab and the text is not uploaded or saved.' },
    ],
    guideSlugs: ['change-text-case-and-clean-spacing'],
  },
  'lowercase-converter': {
    useCases: [
      'Normalising tags, email addresses, CSS class names or keywords to lowercase.',
      'Cleaning inconsistent capitalisation in notes or data lists.',
      'Comparing text that should match regardless of case.',
    ],
    limitations: [
      'Uses JavaScript toLowerCase(), so locale-specific rules such as Turkish capital İ are not applied.',
      'Digits, punctuation, spacing and line breaks are unchanged.',
      'It does not trim spaces or fix formatting; combine it with Remove Extra Spaces if needed.',
    ],
    faqs: [
      { question: 'Does the Lowercase Converter change numbers or punctuation?', answer: 'No. Only letters are lowercased. Numbers, punctuation, spaces and line breaks stay as they were.' },
      { question: 'Does it handle accented letters?', answer: 'Yes for letters with Unicode lowercase forms. Locale-specific rules, such as Turkish İ, are not applied.' },
      { question: 'Can I download the result?', answer: 'Yes. Use Copy or Download beside the output panel. Everything happens in your browser.' },
    ],
    guideSlugs: ['change-text-case-and-clean-spacing'],
  },
  'title-case-converter': {
    seoDescription: 'Convert text to Title Case for headings, slide titles and labels. Capitalises each Latin-script word and handles short quoted forms in your browser.',
    useCases: [
      'Formatting headings, article titles, slide titles or video titles.',
      'Tidying a list of names or labels that arrived in inconsistent case.',
      'Creating consistent title-style labels before pasting them into a document.',
    ],
    limitations: [
      'Capitalises every word, including short words such as a, of and the; it does not apply AP, Chicago or other style-guide rules.',
      'Only Latin-script words are matched, so other scripts keep their original casing.',
      'Acronyms and brand names may be lowercased (for example NASA becomes Nasa), so edit those by hand.',
    ],
    faqs: [
      { question: 'Does the Title Case Converter follow AP or Chicago style?', answer: 'No. It capitalises every Latin-script word. Edit short words such as a, of or the by hand if your style guide needs them lowercase.' },
      { question: 'What happens to acronyms such as NASA?', answer: 'The word is lowercased and then its first letter is capitalised, so NASA becomes Nasa. Change acronyms and brand names back after converting.' },
      { question: 'Does it work with accented letters?', answer: 'Yes for Latin-script letters such as é, ü and ñ. Words in other scripts are left as entered.' },
    ],
    guideSlugs: ['change-text-case-and-clean-spacing'],
  },
  'remove-duplicate-lines': {
    seoDescription: 'Remove duplicate lines from lists in your browser. Keep the first occurrence in order and choose case-insensitive matching, trimming or empty-line removal.',
    useCases: [
      'Removing repeated email addresses, SKUs, URLs or names from a pasted list.',
      'Combining two exported lists and keeping one copy of each line.',
      'Cleaning a log excerpt or survey list before counting or sorting.',
    ],
    limitations: [
      'Compares whole lines only; it does not split comma-separated items or check for near matches.',
      'Keeps the first occurrence and its original position; it does not sort the list.',
      'Matching is exact unless you turn on ignore case or trim; trailing spaces can create different keys when trim is off.',
    ],
    faqs: [
      { question: 'Does Remove Duplicate Lines keep the first or last copy?', answer: 'It keeps the first occurrence and drops later duplicates. The original order of the remaining lines is preserved.' },
      { question: 'Can it ignore capital letters or extra spaces?', answer: 'Yes. Turn on Ignore case to compare without letter case, and Trim lines to remove spaces from both ends before comparing.' },
      { question: 'Does it sort the list as well?', answer: 'No. It only removes duplicates. Use the Text Sorter when you also want alphabetical or length order.' },
    ],
    guideSlugs: ['clean-and-sort-text-lines', 'change-text-case-and-clean-spacing'],
  },
  'remove-extra-spaces': {
    useCases: [
      'Tidying text copied from PDFs, emails or web pages before pasting it into a document.',
      'Preparing lines for comparison or deduplication by trimming stray spaces.',
      'Reducing long blank gaps caused by copied page breaks.',
    ],
    limitations: [
      'Collapses runs of spaces and tabs inside each line to one space and trims each line; it does not reflow or wrap paragraphs.',
      'Reduces three or more line breaks to one blank line, but does not convert tabs into indentation or change non-breaking spaces inside a line (use Text Cleaner for those).',
      'Double spaces used deliberately for layout, such as in code or ASCII art, are also collapsed.',
    ],
    faqs: [
      { question: 'Does Remove Extra Spaces change blank lines?', answer: 'A single blank line stays. Runs of three or more line breaks are reduced to one blank line.' },
      { question: 'Will it fix non-breaking spaces copied from a website?', answer: 'Not inside a line. Use Text Cleaner, which converts non-breaking spaces to normal spaces.' },
      { question: 'Does it trim every line?', answer: 'Yes. Spaces and tabs at the start and end of each line are removed, and runs inside the line become one space.' },
    ],
    guideSlugs: ['clean-and-sort-text-lines', 'change-text-case-and-clean-spacing'],
  },
  'text-reverser': {
    seoDescription: 'Reverse text character by character in your browser. Handles single emoji and accented letters by code point, and leaves punctuation and spacing in place.',
    whatItDoes: [
      'Reverses the order of characters in the input, so the last character becomes the first.',
      'Works by Unicode code point rather than raw UTF-16 units. Single emoji and accented letters survive, but combined emoji sequences can reorder.',
    ],
    useCases: [
      'Solving word puzzles or creating reversed text for games and social posts.',
      'Checking whether a word or phrase reads the same in reverse.',
      'Creating simple mirrored labels for testing and design mock-ups.',
    ],
    limitations: [
      'Reverses by Unicode code point, not by visible character. Combined emoji, flags, skin-tone modifiers and letters with stacked accents can change order or break apart.',
      'Spaces, line breaks and letter case move with the text; there is no option to reverse word order only.',
      'Use it for display or tests, not for security or data encoding.',
    ],
    faqs: [
      { question: 'Does Text Reverser reverse word order too?', answer: 'No. The whole string is reversed character by character, so “NOVA Tools” becomes “slooN AVON”.' },
      { question: 'Why does an emoji look broken after reversing?', answer: 'Some emoji are made from several code points. Reversing code points can split those sequences.' },
      { question: 'Is the text uploaded?', answer: 'No. The reversal runs in your browser tab and the text is not saved.' },
    ],
    guideSlugs: ['change-text-case-and-clean-spacing'],
  },
  'text-cleaner': {
    seoDescription: 'Strip HTML tags, decode common entities and normalise curly quotes, dashes and non-breaking spaces in pasted text. Runs locally in your browser.',
    useCases: [
      'Turning copied HTML or CMS content into plain text.',
      'Decoding common HTML entities and normalising curly quotes before reuse.',
      'Tidying text copied from PDFs or web pages that contains non-breaking spaces and long dashes.',
    ],
    limitations: [
      'Decodes numeric entities and a small named set such as amp, lt, gt, quot, nbsp, copy, mdash and hellip; other named entities stay as written.',
      'Uses pattern replacement, not a full HTML parser or sanitiser. It removes tags, script blocks and style blocks, but it is not a security filter.',
      'Does not format Markdown, fix spelling or collapse every blank line.',
    ],
    faqs: [
      { question: 'Does Text Cleaner make pasted HTML safe to insert into a page?', answer: 'No. It strips tags and decodes entities for plain text. Treat the output as text, not as sanitised HTML.' },
      { question: 'Which HTML entities are decoded?', answer: 'Numeric entities and common named ones such as amp, lt, gt, quot, nbsp, copy, reg, trade, mdash, ndash and hellip. Unknown named entities stay as written.' },
      { question: 'Will it remove line breaks?', answer: 'No. It trims spaces at the start and end of the whole text. Use Remove Extra Spaces to tidy runs of spaces and blank lines.' },
    ],
    guideSlugs: ['clean-and-sort-text-lines', 'change-text-case-and-clean-spacing'],
  },
  'find-and-replace': {
    useCases: [
      'Renaming a word, label or identifier across a long block of text.',
      'Cleaning exported data by replacing placeholders or punctuation.',
      'Testing a JavaScript regular expression before using it in code.',
    ],
    limitations: [
      'Regular-expression mode uses JavaScript syntax and always replaces all matches; only ignore-case is offered as an extra option.',
      'In regex mode, and in case-insensitive mode, replacement text follows JavaScript replacement rules, where a dollar sign followed by an ampersand or a number has special meaning. Use literal case-sensitive mode for plain text replacement.',
      'Complex regular expressions can be slow on long text, and there is no undo history or saved replacement set.',
    ],
    faqs: [
      { question: 'Does Find and Replace replace every match or only the first?', answer: 'It replaces every match. Literal mode changes all exact occurrences, and regex mode uses the global flag.' },
      { question: 'Why did my replacement text disappear or change?', answer: 'In regex mode, and in case-insensitive mode, dollar signs have special meaning in replacement text: a dollar followed by an ampersand inserts the whole match, and a dollar followed by a number inserts a capture group. Write two dollar signs for a literal dollar, or use literal mode with matching case.' },
      { question: 'Is my text uploaded?', answer: 'No. Search and replacement happen in your browser and nothing is saved on a server.' },
    ],
    guideSlugs: ['use-regular-expressions-safely', 'change-text-case-and-clean-spacing'],
  },
  'json-validator': {
    useCases: [
      'Checking a pasted JSON payload before sending it to an API.',
      'Confirming whether a configuration snippet is valid JSON and what type it contains.',
      'Finding the line and column of a syntax error in a JSON file.',
    ],
    limitations: [
      'Reports only whether the JSON parses and its top-level type and count; it does not validate a JSON Schema or business rules.',
      'Accepts strict JSON only: comments, trailing commas and single-quoted keys are rejected.',
      'When an object repeats a key, JSON.parse keeps the last value, so earlier duplicates are not reported.',
    ],
    faqs: [
      { question: 'Does the JSON Validator check my schema or required fields?', answer: 'No. It checks JSON syntax and shows the top-level type and a short count. Schema and field rules need a schema validator.' },
      { question: 'Why is valid JavaScript object text rejected?', answer: 'JSON is stricter than JavaScript. Keys and strings need double quotes, comments are not allowed and trailing commas are invalid.' },
      { question: 'Where is the syntax error?', answer: 'The error message includes the line and column reported by the browser JSON parser, so you can jump to the problem.' },
    ],
    guideSlugs: ['format-and-validate-json'],
  },
  'json-minifier': {
    useCases: [
      'Shrinking formatted JSON before pasting it into an API request or config value.',
      'Putting a small JSON payload on one line for a log entry or note.',
      'Checking whether JSON is valid while removing indentation.',
    ],
    limitations: [
      'Requires strict valid JSON; comments, trailing commas and single quotes cause an error.',
      'Re-stringifies through JSON.parse and JSON.stringify, so duplicate keys keep only the last value and very large numbers may lose precision.',
      'Only removes formatting whitespace; spaces inside strings are preserved and the result is not compressed or encrypted.',
    ],
    faqs: [
      { question: 'Does JSON Minifier validate the input?', answer: 'Yes. It parses with JSON.parse first; invalid JSON shows a syntax error and no compact output.' },
      { question: 'Will it reduce numbers or change keys?', answer: 'It keeps the parsed value, but duplicate keys collapse to the last value and very large numbers may be reformatted by JavaScript.' },
      { question: 'Can I minify JSON with single quotes?', answer: 'No. Standard JSON needs double quotes. Replace single quotes before minifying.' },
    ],
    guideSlugs: ['format-and-validate-json'],
  },
  'json-to-csv': {
    useCases: [
      'Exporting an API response or JSON array into a spreadsheet.',
      'Combining a few JSON objects into one CSV table for review.',
      'Turning JSON logs or fixtures into rows for a quick check.',
    ],
    limitations: [
      'Expects an array of plain objects or one plain object; arrays of arrays, strings or nested-only values are rejected.',
      'The header is the union of keys in first-seen order; nested objects and arrays are written as JSON text, and missing fields become empty cells.',
      'Generates comma-separated output with standard quoting; very large inputs are limited by browser memory.',
    ],
    faqs: [
      { question: 'Can JSON to CSV convert nested objects?', answer: 'Nested objects and arrays are written as JSON text inside a cell. They are not flattened into separate columns.' },
      { question: 'What if objects have different keys?', answer: 'The header collects every key found, in first-seen order. Missing values in other objects become empty cells.' },
      { question: 'Does it accept one object instead of an array?', answer: 'Yes. A single plain object becomes one header row and one data row.' },
    ],
    guideSlugs: ['convert-csv-to-json'],
  },
  'csv-to-json': {
    useCases: [
      'Converting a spreadsheet export into a JSON array for an API or test fixture.',
      'Turning a small CSV table into objects with named fields.',
      'Preparing seed data before importing it into a database or script.',
    ],
    limitations: [
      'The first row must be a header with unique, non-empty names, and every row must fit the header width.',
      'Only simple numeric cells are converted to numbers; leading-zero codes such as 007, dates and true/false values stay as strings.',
      'Handles quoted fields, commas and line breaks inside quotes, but does not infer schemas or merge multiple files.',
    ],
    faqs: [
      { question: 'Which cells become numbers?', answer: 'Simple integers and decimals with an optional minus sign. Values such as 007, 1e3, dates and true or false stay as strings.' },
      { question: 'Why do I get a header error?', answer: 'The first row must have a name for every column and no repeated names. Empty names are rejected.' },
      { question: 'Does CSV to JSON handle quoted commas?', answer: 'Yes. Fields wrapped in double quotes can contain commas, doubled quotes and line breaks.' },
    ],
    guideSlugs: ['convert-csv-to-json'],
  },
  'url-decoder': {
    useCases: [
      'Reading percent-encoded URLs or query values copied from logs and analytics.',
      'Decoding a redirect target or form value before checking where it goes.',
      'Checking what text sits behind escapes such as %20, %2F and %C3%A9.',
    ],
    limitations: [
      'Does not split a URL into query parameters; use the URL Parser for that.',
      'Plus signs stay as plus unless you enable “Treat + as a space”; that option suits form-encoded query strings.',
      'Decodes the whole string with decodeURIComponent, so escaped separators such as %2F become /. Invalid % escapes stop with an error that shows the character position.',
    ],
    faqs: [
      { question: 'Should I enable “Treat + as a space”?', answer: 'Only for form-encoded values where plus means a space. In a normal URL path or query, a plus can be a literal plus sign.' },
      { question: 'Why does the URL Decoder show an error?', answer: 'A % must be followed by two hex digits. The error message gives the position of the broken escape.' },
      { question: 'Can it list query parameters separately?', answer: 'No. Use the URL Parser to break a URL into its parts and a key-value query table.' },
    ],
    guideSlugs: ['encode-urls-and-html-entities'],
  },
  'jwt-decoder': {
    useCases: [
      'Inspecting header and payload claims of a test or development JSON Web Token.',
      'Checking whether exp or iat times make sense when debugging an authentication error.',
      'Comparing alg and claim values between two tokens.',
    ],
    limitations: [
      'Does not verify the signature, issuer, audience or trust of the token. Treat every decoded claim as unverified until your server checks it.',
      'Supports compact tokens with two or three dot-separated parts whose header and payload are Base64URL JSON; encrypted JWE tokens with five parts are rejected.',
      'No token is stored, but avoid pasting live production credentials; use a short-lived test token when possible.',
    ],
    faqs: [
      { question: 'Does the JWT Decoder verify the signature?', answer: 'No. It only decodes the header and payload. Your server must verify the signature and claims before trusting a token.' },
      { question: 'Why does my token show “expired” or no expiry?', answer: 'The exp claim is compared with the current time when present. Tokens without exp are marked as having no expiry claim; that does not make them valid.' },
      { question: 'Does it support encrypted JWE tokens?', answer: 'No. It expects two or three parts with JSON in the header and payload. Encrypted tokens with five parts are rejected.' },
      { question: 'Is it safe to paste a real token?', answer: 'Avoid live production secrets. Prefer a short-lived test token, because anyone who holds a valid token may be able to use it.' },
    ],
    guideSlugs: ['base64-is-encoding-not-encryption'],
  },
  'html-entity-encoder': {
    seoDescription: 'Encode &, <, >, double quotes and apostrophes as HTML entities so tags, attributes and code display as literal text in your browser.',
    useCases: [
      'Showing HTML tags as literal text in a tutorial or documentation page.',
      'Escaping quotes inside text that will be placed in an HTML attribute.',
      'Displaying user-provided text without the browser treating it as markup.',
    ],
    limitations: [
      'Encodes only the five characters &, <, >, double quote and apostrophe; non-ASCII letters, emoji and other symbols are left as they are.',
      'Produces escaped text, not a complete HTML document or a security sanitiser.',
      'Encoding is not idempotent: encoding already-encoded text turns & in &amp; into &amp;amp;.',
    ],
    faqs: [
      { question: 'Which characters does the HTML Entity Encoder escape?', answer: 'Ampersand, less-than, greater-than, double quote and apostrophe. The apostrophe becomes &#039;.' },
      { question: 'Does it make text safe for an HTML attribute?', answer: 'Escaping quotes and angle brackets helps text display literally, but treat the output as escaped text and place it only where escaped text belongs.' },
      { question: 'Why did &amp; become &amp;amp;?', answer: 'The encoder escapes every ampersand, including the one in an existing entity. Decode first or avoid running it twice on the same text.' },
    ],
    guideSlugs: ['encode-urls-and-html-entities'],
  },
  'html-entity-decoder': {
    useCases: [
      'Reading text from CMS exports, RSS descriptions or JSON fields that store entity-escaped HTML.',
      'Turning &amp;, &lt;, &gt; and numeric references into plain text.',
      'Checking what a copied snippet will read as after decoding.',
    ],
    limitations: [
      'Uses the browser DOMParser, so literal HTML tags in the input are treated as markup and removed from the plain-text output; only escaped angle brackets survive as text.',
      'Returns decoded text, not sanitised HTML. Do not paste active or untrusted markup that you plan to insert into a page.',
      'Unknown or invalid entities stay as written; complex malformed markup may decode differently from what you expect.',
    ],
    faqs: [
      { question: 'Does the HTML Entity Decoder decode named and numeric entities?', answer: 'Yes. The browser parser converts named and numeric character references into their text characters.' },
      { question: 'Why did my HTML tags disappear?', answer: 'Literal tags in the input are parsed as markup, and the tool returns only the text content. To read escaped tags as text, paste entity-escaped markup such as &lt;p&gt;.' },
      { question: 'Can I put the output straight into a web page as HTML?', answer: 'No. The output is plain text. Sanitise HTML with a trusted library before inserting untrusted content into a page.' },
    ],
    guideSlugs: ['encode-urls-and-html-entities'],
  },
  'random-string-generator': {
    howToUse: [
      'Choose a length from 8 to 128 characters with the slider.',
      'Select at least one character set. If you clear all sets, the tool shows an error instead of generating a string.',
      'Copy the generated value and generate again when you need a fresh string.',
    ],
    useCases: [
      'Creating non-secret test IDs, placeholders or sample codes.',
      'Making random slugs or temporary labels for mock data.',
      'Producing short random values for ordinary, non-security experiments.',
    ],
    limitations: [
      'Uses crypto.getRandomValues() with rejection sampling, but the result is not guaranteed to include every selected type; a symbol may be absent by chance.',
      'Characters come from the four ASCII sets shown, and length is limited to 8–128. Non-ASCII characters are not available.',
      'For passwords, use the Password Generator with suitable settings and a password manager.',
    ],
    faqs: [
      { question: 'Does Random String Generator use secure randomness?', answer: 'Yes. It uses the browser crypto.getRandomValues() API with rejection sampling rather than Math.random().' },
      { question: 'Why is one selected character type missing?', answer: 'Each character is chosen independently from the combined pool, so a type can be absent by chance. Generate another string if every type must appear.' },
      { question: 'Why do I get an error when all sets are cleared?', answer: 'At least one character set is needed to build the pool. Tick uppercase, lowercase, numbers or symbols.' },
    ],
    guideSlugs: ['generate-uuids-and-timestamps', 'create-unique-passwords'],
  },
  'user-agent-parser': {
    useCases: [
      'Reading your browser’s user-agent string and basic environment values for a bug report.',
      'Checking how a pasted user-agent string is classified by a simple parser.',
      'Confirming your screen size, language and core count while debugging a layout.',
    ],
    limitations: [
      'Browser and OS detection is pattern-based for common browsers and platforms; unknown or unusual strings are reported as unknown.',
      'A pasted user-agent string is self-reported and can be spoofed. It is not proof of the device or browser.',
      'Platform, language, cores, screen resolution, colour depth and online status always describe the browser that is open, even when you paste a different user-agent string.',
    ],
    faqs: [
      { question: 'Does the User Agent Parser identify the device accurately?', answer: 'No. It applies simple patterns to common browser and OS strings. A user-agent string is self-reported and can be changed by the browser or user.' },
      { question: 'Why do screen size and language show my device when I paste a string?', answer: 'Only the browser, OS and engine fields come from the pasted string. The other values are read from the browser that is open.' },
      { question: 'Is the report uploaded?', answer: 'No. The summary is built in your browser and only leaves the page if you copy and share it.' },
    ],
    guideSlugs: ['understand-http-status-codes'],
  },
  'regex-tester': {
    useCases: [
      'Testing an email, code or whitespace pattern before using it in a script.',
      'Learning how flags and capture groups change matches.',
      'Previewing replacement text with a regular expression.',
    ],
    limitations: [
      'Uses JavaScript regular-expression syntax and supports only the g, i, m, s and u flags shown.',
      'Global matching stops after 500 matches, and the tester does not protect against catastrophic backtracking, so a very complex pattern can freeze the tab.',
      'The replacement preview uses JavaScript replacement rules, where a dollar sign followed by a number inserts a capture group.',
    ],
    faqs: [
      { question: 'Which regular expression syntax does Regex Tester use?', answer: 'JavaScript regular expressions. Use only the g, i, m, s and u flags for the same result in your code.' },
      { question: 'Why are some matches missing?', answer: 'Without the g flag only the first match is found. Even with g, the tester stops after 500 matches as a safety limit.' },
      { question: 'Why does a pattern freeze the page?', answer: 'Some patterns can backtrack heavily on certain text. The tester has no timeout for that, so simplify the pattern or test shorter text.' },
    ],
    guideSlugs: ['use-regular-expressions-safely'],
  },
  'cgpa-calculator': {
    useCases: [
      'Estimating a credit-weighted CGPA on a 0–10 scale before results are published.',
      'Testing how a higher grade in one course changes your average.',
      'Comparing planned course loads with different credit weights.',
    ],
    limitations: [
      'Uses a 0–10 grade-point scale; it does not convert 4.0-scale or letter grades and does not know your institution’s rules.',
      'Assumes a simple credit-weighted average; retakes, dropped courses, honours weights and rounding policies are not applied.',
      'Course rows stay in page memory only and are lost on reload. Check the result against your official transcript.',
    ],
    faqs: [
      { question: 'Can the CGPA Calculator convert a 4.0 GPA?', answer: 'No. It expects grade points on a 0–10 scale. Convert your grades or use the GPA & CGPA Calculator for other scales.' },
      { question: 'How is the CGPA calculated?', answer: 'Each course credit is multiplied by its grade point, the total is divided by the sum of credits and the result is shown to two decimals.' },
      { question: 'Are my course rows saved?', answer: 'No. Rows live in page memory and disappear when you reload or leave the page.' },
    ],
    guideSlugs: ['use-study-tools-for-grades-and-revision'],
  },
  'scientific-calculator': {
    useCases: [
      'Evaluating trigonometry, logarithms, powers, roots and factorials for homework or quick checks.',
      'Switching between degrees and radians for angle calculations.',
      'Reusing the previous answer and recent results during a multi-step problem.',
    ],
    limitations: [
      'Uses floating-point arithmetic shown to about 12 significant digits; tiny rounding differences are normal and it is not a symbolic algebra system.',
      'Supports the functions and constants exposed by the keypad and keyboard, including sin, cos, tan, log, ln, sqrt, factorial, π and e; it does not draw graphs or handle complex numbers or matrices.',
      'History holds the latest 12 entries and stays in the current tab only; expressions outside a function’s domain show an error.',
    ],
    faqs: [
      { question: 'Does the Scientific Calculator use degrees or radians?', answer: 'You choose DEG or RAD. The current mode applies to trigonometric functions, and you can switch before calculating.' },
      { question: 'Can I use my keyboard?', answer: 'Yes. Digits, operators, parentheses, Enter, Backspace, Escape and P for π work when you are not typing in another field.' },
      { question: 'Is the calculation history saved?', answer: 'No. The latest 12 entries stay in the current tab and are lost when you reload or close the page.' },
    ],
    guideSlugs: ['use-study-tools-for-grades-and-revision', 'plan-a-balanced-study-session'],
  },
  'gradient-generator': {
    seoDescription: 'Create CSS linear or radial gradients from three colours, preview the result and copy a ready-to-use background declaration in your browser.',
    useCases: [
      'Creating a reusable background for a hero section, card or button.',
      'Trying a linear or radial blend of three brand colours before adding it to CSS.',
      'Copying a ready-made background declaration for a prototype.',
    ],
    limitations: [
      'Always uses exactly three colour stops and supports linear or radial gradients only; conic, repeating gradients and custom stop positions are not available.',
      'Radial mode uses a circle at the centre and hides the angle control.',
      'Outputs a single background declaration without vendor prefixes, and does not check colour contrast; test readability separately.',
    ],
    faqs: [
      { question: 'Does the Gradient Generator support more than three colours?', answer: 'No. It builds a gradient from three colour stops. Add extra stops by editing the copied CSS by hand.' },
      { question: 'Why is the angle control hidden in radial mode?', answer: 'Radial gradients spread from a centre point rather than an angle. The tool uses a circle at the centre for radial output.' },
      { question: 'Does it check whether text will be readable on the gradient?', answer: 'No. Copy the colours into the WCAG Contrast Checker to test text contrast against each part of the background.' },
    ],
    guideSlugs: ['build-css-gradients', 'check-colour-contrast'],
  },
  'hash-generator': {
    useCases: [
      'Generating a SHA-256 digest of a short text value for comparison.',
      'Checking a pasted value against an expected checksum.',
      'Getting SHA-1, SHA-384 and SHA-512 values for legacy or test systems.',
    ],
    limitations: [
      'Hashes UTF-8 text only; use the File Hash Checker for files.',
      'SHA-1 is included for legacy checks and is not suitable for security decisions.',
      'These are single-pass, unsalted hashes. Do not use them to store passwords; use a password hashing scheme designed for that purpose.',
    ],
    faqs: [
      { question: 'Which hash algorithms does Hash Generator support?', answer: 'SHA-256, SHA-384, SHA-512 and SHA-1. You can copy one digest or copy all four, and toggle uppercase hex.' },
      { question: 'Can I hash a file here?', answer: 'No. This tool hashes typed text. Use the File Hash Checker to select a local file.' },
      { question: 'Is SHA-1 safe for security?', answer: 'No. SHA-1 is kept for legacy checksums only. Use SHA-256 or stronger for new work, and never use a plain hash to store passwords.' },
    ],
    guideSlugs: ['check-file-integrity-with-sha256'],
  },
  'csv-viewer': {
    seoDescription: 'Preview pasted CSV data as a searchable table in your browser. The first row becomes the header and quoted commas or line breaks stay in one cell.',
    whatItDoes: [
      'Displays pasted CSV text as a table with the first row used as column headers.',
      'Uses the same CSV parser as the converters, so quoted fields containing commas or line breaks stay in one cell.',
      'Lets you filter rows with a search box that checks every cell and shows how many rows match.',
    ],
    howToUse: [
      'Paste CSV text with a header row into the data box.',
      'Read any parsing error below the box and correct the quoted field or row width.',
      'Type in the search field to filter rows across all columns.',
    ],
    example: { input: 'name,role,note\nAda,Engineer,"Works on tools, APIs"\nGrace,Admiral,Plans tests', output: 'A table with columns name, role and note and two data rows; the comma inside quotes stays in the note cell.', note: 'The first line is the header row; an unclosed quote shows a line-numbered error.' },
    howItWorks: 'Parses the input with the shared CSV parser, uses the first row as headers, trims header names and renders matching rows as an HTML table. Quoted commas, doubled quotes and line breaks inside quoted fields are handled.',
    privacyInfo: 'CSV text is parsed in your browser and is not uploaded or saved.',
    useCases: [
      'Checking a CSV export before importing or converting it.',
      'Spotting a malformed quote or row width problem with the line-numbered error.',
      'Searching a pasted list for a value without opening a spreadsheet.',
    ],
    limitations: [
      'First row is always the header; header names must be non-empty, and rows cannot have more columns than the header.',
      'The table is read-only: there is no sorting, column filter, editing or export, and the whole input is kept in page memory.',
      'Wide tables scroll horizontally, and the search is a simple case-insensitive substring match across all cells.',
    ],
    faqs: [
      { question: 'Does CSV Viewer handle fields with commas inside quotes?', answer: 'Yes. Quoted fields can contain commas, doubled quotes and line breaks, and they stay in one cell.' },
      { question: 'Why does CSV Viewer show a header error?', answer: 'The first row must contain a unique name for every column. Empty or repeated header names are rejected.' },
      { question: 'Can I edit or export the table?', answer: 'No. The viewer is read-only. Use the CSV converters or edit the text in your spreadsheet instead.' },
    ],
    guideSlugs: ['convert-csv-to-json', 'turn-csv-data-into-a-chart'],
  },
  'readability-checker': {
    useCases: [
      'Checking whether a draft is likely to be easy or difficult for a general reader.',
      'Comparing an earlier and a revised version of a paragraph.',
      'Spotting long sentences and dense wording during editing.',
    ],
    limitations: [
      'Flesch Reading Ease is designed for English prose; scores for other languages, code, lists or tables are not meaningful.',
      'Syllables are estimated from vowel groups, not from a dictionary, so individual scores can be off by a few points.',
      'A high score does not prove the content is accurate, useful or well organised.',
    ],
    faqs: [
      { question: 'How is the Flesch Reading Ease score calculated?', answer: 'The tool estimates syllables and sentences, then applies 206.835 − 1.015 × words per sentence − 84.6 × syllables per word, clamped to 0–100.' },
      { question: 'Is the grade level exact?', answer: 'No. Syllable counts are approximate and the grade band is a rough guide for English prose, not a formal reading assessment.' },
      { question: 'Does the Readability Checker work for other languages?', answer: 'The formula is designed for English. Other languages use different word and syllable rules, so treat the score as unreliable.' },
      { question: 'Is my draft uploaded?', answer: 'No. The analysis runs in your browser and the text is not saved or sent to a server.' },
    ],
    guideSlugs: ['edit-markdown-and-check-readability', 'count-words-and-characters'],
  },
  'random-number': {
    useCases: [
      'Drawing a quick number for a game, classroom activity or casual giveaway.',
      'Sampling a few values from a small range for testing.',
      'Generating quick placeholder numbers for a mock-up or spreadsheet.',
    ],
    limitations: [
      'Uses Math.random(), not the Web Crypto API. Do not use it for passwords, security tokens, lotteries or audited draws.',
      'Every draw is independent, so the same number can appear more than once; whole numbers only, inclusive of both bounds, with a count of 1–50.',
      'If the minimum is greater than the maximum, the values are swapped automatically. Results stay in the tab only.',
    ],
    faqs: [
      { question: 'Does Random Number Generator include the minimum and maximum?', answer: 'Yes. Both bounds are included, and each draw is a whole number. Repeats are possible because draws are independent.' },
      { question: 'Is the output suitable for a lottery or security token?', answer: 'No. It uses Math.random(), which is not cryptographically secure. Use a verified random source for anything with legal or security value.' },
      { question: 'What if I enter the maximum before the minimum?', answer: 'The tool swaps the bounds automatically before drawing numbers.' },
    ],
    guideSlugs: ['pick-a-random-choice-fairly'],
  },
  'jpg-to-pdf': {
    useCases: [
      'Combining phone photos or scanned receipts into one PDF for sharing.',
      'Turning a set of screenshots or image pages into a single document.',
      'Preparing a simple image-only PDF without uploading files.',
    ],
    limitations: [
      'Places one image per page at the image’s own pixel size (72 dpi); there are no page size, margin, orientation or fit controls.',
      'JPG and PNG are embedded directly; WebP, GIF, BMP and AVIF are decoded in the browser and embedded as PNG. Animated GIFs use the first frame.',
      'Does not add text or OCR and does not compress image detail; very large batches can use substantial browser memory.',
    ],
    faqs: [
      { question: 'Which image formats can Image to PDF use?', answer: 'JPG, PNG, WebP, GIF, BMP and AVIF. JPG and PNG are embedded directly; the other formats are decoded and embedded as PNG.' },
      { question: 'Can I change page order before converting?', answer: 'Yes. Use the move up and move down buttons in the loaded file list before you convert; each image becomes one page.' },
      { question: 'Can I choose A4 size or add margins?', answer: 'No. Each PDF page uses the image’s own pixel dimensions at 72 dpi. Resize or add margins to the images first if you need a fixed page size.' },
    ],
    guideSlugs: ['convert-images-to-pdf'],
  },
  'pdf-page-rotator': {
    seoDescription: 'Rotate selected pages in a PDF locally by 90, 180 or 270 degrees clockwise. Enter pages or ranges and download a new copy without uploading the file.',
    useCases: [
      'Straightening sideways scans or photos without re-exporting the PDF.',
      'Rotating only selected pages while leaving the rest unchanged.',
      'Fixing pages that were saved upside down.',
    ],
    limitations: [
      'Works on one PDF at a time and changes the page rotation value; it does not reorder pages or rasterise content.',
      'Angles are 90, 180 or 270 degrees clockwise and are added to each page’s existing rotation; enter 1-based pages or ranges such as 1, 3, 5-8.',
      'Password-protected or damaged PDFs may not open, and the original file is never changed.',
    ],
    faqs: [
      { question: 'Can I rotate only some pages?', answer: 'Yes. Enter individual page numbers or ranges such as 1, 3, 5-8. Other pages keep their current rotation.' },
      { question: 'Does rotating a page reduce its quality?', answer: 'No. The tool changes the page rotation value without rasterising the page, so its content is preserved.' },
      { question: 'Is the angle added to the current rotation?', answer: 'Yes. A 90-degree rotation is added to each selected page’s existing rotation, and the total wraps within 360 degrees.' },
    ],
    guideSlugs: ['split-rotate-and-remove-pdf-pages'],
  },
  'pdf-page-extractor': {
    seoDescription: 'Extract selected pages from a PDF by page number or range in your browser. Page ranges are checked before a new PDF is created and the source stays unchanged.',
    useCases: [
      'Pulling one chapter, invoice or form out of a larger PDF.',
      'Sharing a small set of pages without sending the whole document.',
      'Combining page numbers and ranges into one extracted copy.',
    ],
    limitations: [
      'Works on one PDF; selected pages are kept in their original ascending order, not the order typed.',
      'Page numbers are 1-based and ranges include both ends; an invalid or out-of-range token stops the operation instead of being skipped.',
      'Creates a new PDF and leaves the source unchanged; password-protected or damaged files may fail, and no OCR is performed.',
    ],
    faqs: [
      { question: 'Can I extract non-adjacent pages?', answer: 'Yes. Combine single pages and ranges with commas, such as 1, 3, 5-8. Pages are placed in their original document order.' },
      { question: 'What happens if one page number is outside the PDF?', answer: 'The tool rejects the whole selection with a message showing the valid page range, so it does not produce a partial file by mistake.' },
      { question: 'Does extraction change my original PDF?', answer: 'No. It creates a new PDF for download and leaves the source file unchanged.' },
    ],
    guideSlugs: ['extract-pages-from-pdf', 'split-rotate-and-remove-pdf-pages'],
  },
  'pdf-page-deleter': {
    seoDescription: 'Remove selected pages from a PDF in your browser. Enter single pages or ranges, keep at least one page and download a new copy without uploading the file.',
    useCases: [
      'Removing a cover page, blank scan or unwanted appendix before sharing.',
      'Dropping a few pages from a draft copy without editing the source file.',
      'Tidying a scanned bundle while keeping the remaining pages in order.',
    ],
    limitations: [
      'Works on one PDF and requires at least one page to remain; deleting every page is rejected.',
      'Page numbers refer to the original document and can be single pages or ranges; selected pages are removed from highest to lowest index.',
      'Creates a new file and leaves the original unchanged; password-protected or damaged PDFs may fail.',
    ],
    faqs: [
      { question: 'Can I delete several pages at once?', answer: 'Yes. Enter single pages or ranges such as 1, 3, 5-8. All matching pages are removed from the new copy.' },
      { question: 'Why can I not delete every page?', answer: 'A PDF must keep at least one page. If you want to remove everything, delete the file instead of processing it here.' },
      { question: 'Do the page numbers change after deletion?', answer: 'The numbers you type refer to the original PDF. The tool removes pages from the end first so earlier selections stay correct.' },
    ],
    guideSlugs: ['split-rotate-and-remove-pdf-pages'],
  },
  'file-hash-checker': {
    seoDescription: 'Calculate SHA-256 and SHA-1 fingerprints of a local file in your browser. Compare downloads with a trusted checksum without uploading the file.',
    whatItDoes: [
      'Calculates SHA-256 and SHA-1 fingerprints of a local file so you can compare them with a trusted checksum.',
      'Reads the selected file on your device and shows each hex digest with a copy button.',
    ],
    example: { input: 'A local file whose contents are the text hello', output: 'SHA-256: 2cf24dba… | SHA-1: aaf4c61d…', note: 'Match a download against the checksum published by its source; matching SHA-1 alone is not a strong security check.' },
    howItWorks: 'Reads the selected file into an ArrayBuffer and hashes it with crypto.subtle.digest() for SHA-256 and SHA-1, then converts each digest to hexadecimal. The cryptographic hashes panel shows SHA-256 and SHA-1.',
    useCases: [
      'Checking a downloaded installer against the checksum on the publisher’s site.',
      'Confirming that a copied file matches the expected SHA-256 value.',
      'Getting a file fingerprint before and after a transfer.',
    ],
    limitations: [
      'The panel shows SHA-256 and SHA-1; SHA-1 is for legacy comparison only and should not be trusted for security decisions.',
      'Reads the whole file on your device, so very large files can take a while; the file is not uploaded.',
      'A matching hash only proves the bytes match the expected value. It does not prove a file is safe or malware-free.',
    ],
    faqs: [
      { question: 'Which hashes does File Hash Checker show?', answer: 'It shows SHA-256 and SHA-1 hex fingerprints for the selected file. Use SHA-256 when comparing modern checksums.' },
      { question: 'Is my file uploaded?', answer: 'No. The file is read and hashed on your device, and only you can copy the digest.' },
      { question: 'Does a matching hash mean the file is safe?', answer: 'No. It means the bytes match the expected hash. Only compare against a checksum you trust, and use a security scanner for unknown files.' },
    ],
    guideSlugs: ['check-file-integrity-with-sha256', 'check-files-before-sharing'],
  },
  'file-size-checker': {
    seoDescription: 'Inspect a local file’s exact byte size, readable size, browser-reported MIME type and last-modified date without uploading the file.',
    useCases: [
      'Checking whether a file fits an email attachment or upload size limit.',
      'Comparing the size of an export with the source file.',
      'Reading a file’s byte count and browser-reported type before sharing it.',
    ],
    limitations: [
      'Reads only metadata from the File API; it does not open or parse the file contents.',
      'The MIME type is whatever the browser reports and can be empty or wrong; use File Type Inspector with caution and a security scanner for unknown files.',
      'Human-readable sizes use 1024-based units and two decimals, and the last-modified value comes from the file’s local metadata.',
    ],
    faqs: [
      { question: 'Does File Size Inspector read the file contents?', answer: 'No. It reads size, name, type and last-modified values from the browser File API without opening the contents.' },
      { question: 'Why is KB calculated as 1024 bytes?', answer: 'The readable size uses 1024-based units (KB, MB, GB) with two decimals. Raw bytes are shown alongside so there is no ambiguity.' },
      { question: 'Is the file uploaded?', answer: 'No. Only local metadata is read in your browser.' },
    ],
    guideSlugs: ['check-files-before-sharing'],
  },
  'file-type-detector': {
    useCases: [
      'Checking the MIME type a browser reports for a selected file.',
      'Debugging why an upload form rejects a file with an unexpected type.',
      'Reading the filename, size and last-modified date before sharing.',
    ],
    limitations: [
      'Metadata only: it does not inspect magic bytes, so a renamed file or missing MIME type can give a misleading result.',
      'The reported type is a browser hint, not proof of the file’s true format or safety.',
      'Not a virus or security scan; verify unknown or untrusted files with dedicated tools.',
    ],
    faqs: [
      { question: 'Does File Type Inspector check the real file format?', answer: 'No. It shows the MIME type the browser reports from the filename or OS, not magic-byte signatures inside the file.' },
      { question: 'Why is the MIME type empty or application/octet-stream?', answer: 'The browser or operating system may not know the type. A missing or generic type does not prove the file is dangerous or safe.' },
      { question: 'Is the file uploaded?', answer: 'No. The browser supplies the metadata locally and the file is not sent anywhere.' },
    ],
    guideSlugs: ['check-files-before-sharing'],
  },
});

Object.assign(PRIORITY_B_ENHANCEMENTS, {
  'percentage-calculator': {
    useCases: [
      'Working out a sale price or tip when you know the percentage.',
      'Finding what percentage one number is of another, such as a test score or budget share.',
      'Checking the percentage increase or decrease between two values.',
    ],
    limitations: [
      'Has four fixed modes: X% of Y, X is what % of Y, % increase/decrease from X to Y, and % difference; it is not a general equation solver.',
      'In increase/decrease mode, X is the starting value and cannot be zero. Difference mode divides by the average of the absolute values.',
      'Mode one shows the raw result; the other modes round to two decimals, and no currency, tax or rounding rules are applied.',
    ],
    faqs: [
      { question: 'What is the difference between percentage change and percentage difference?', answer: 'Percentage change compares Y with the starting value X. Percentage difference compares the gap with the average of the two absolute values, so neither value is treated as the starting point.' },
      { question: 'Why do I get “N/A” in increase/decrease mode?', answer: 'The starting value X is zero, so percentage change cannot be calculated. Use difference mode instead.' },
      { question: 'Does Percentage Calculator round the result?', answer: 'Mode one shows the raw result; the other modes round to two decimals.' },
    ],
    guideSlugs: ['calculate-percentages-ages-and-discounts'],
  },
  'age-calculator': {
    seoDescription: 'Calculate exact age in years, months and days between a birth date and an as-of date. See total days, hours, minutes and days until the next birthday.',
    whatItDoes: [
      'Calculates exact age in years, months and days between a date of birth and an as-of date.',
      'Also shows total days, hours and minutes, the weekday of birth and the number of days until the next birthday.',
    ],
    howToUse: [
      'Choose the date of birth.',
      'Set the “Age as of Date” field; it defaults to today in your local timezone.',
      'Read the age breakdown and statistics cards; an as-of date before the birth date shows a message instead of a result.',
    ],
    example: { input: 'Date of birth: 2000-01-15; age as of 2026-06-21', output: '26 years, 5 months, 6 days; 9,654 total days; born on a Saturday.', note: 'In non-leap years, a 29 February birthday rolls to 1 March for the next-birthday count.' },
    useCases: [
      'Finding exact age in years, months and days for a form or record.',
      'Checking total days alive or the weekday someone was born.',
      'Finding how many days remain until a next birthday.',
    ],
    limitations: [
      'Accepts any valid birth date and as-of date on or after it; the as-of date defaults to today in your local timezone.',
      'For a 29 February birthday, the next-birthday count rolls to 1 March in non-leap years.',
      'Shows years, months, days, total days, hours and minutes and days until the next birthday; it does not produce a months-and-days countdown to the birthday or account for time zones at birth.',
    ],
    faqs: [
      { question: 'Does Age Calculator handle leap-year birthdays?', answer: 'Yes for the age in years, months and days. In non-leap years, the next-birthday date for 29 February becomes 1 March.' },
      { question: 'What is the difference between the as-of date and today?', answer: 'You choose the as-of date. Set it to a past or future date to find age at that point; it cannot be before the birth date.' },
      { question: 'Does it count months and days until my next birthday?', answer: 'No. It shows days until the next birthday only.' },
    ],
    guideSlugs: ['calculate-percentages-ages-and-discounts'],
  },
  'discount-calculator': {
    seoDescription: 'Calculate a discounted price, the amount saved and sales tax from an original price and discount percentage. Tax applies after discount, in your browser.',
    whatItDoes: [
      'Calculates the discount amount and sale price from an original price and a percentage discount.',
      'Adds optional sales tax on the discounted price and shows savings, tax and final total.',
    ],
    howToUse: [
      'Enter the original price, the discount percentage and the sales tax percentage.',
      'Read the total savings, tax amount and final price; results update as you type.',
    ],
    example: { input: 'Original price: $120, discount: 20%, sales tax: 8%', output: 'Savings: $24.00 | Tax: $7.68 | Final price: $103.68', note: 'Tax is charged on the discounted price of $96.00, not the original $120.00.' },
    useCases: [
      'Checking the real price of a sale item once tax is added.',
      'Comparing a percentage discount with the amount saved.',
      'Estimating the final total before paying at the till or online checkout.',
    ],
    limitations: [
      'Supports a percentage discount only; there is no fixed-amount (“$ off”) option, no stacked discounts and no quick preset buttons.',
      'Applies sales tax after the discount, on the reduced price, and always labels values with a dollar sign rather than another currency.',
      'Does not round to the nearest cent until display, check regional tax rules or include shipping and other fees.',
    ],
    faqs: [
      { question: 'Is sales tax applied before or after the discount?', answer: 'After. Tax is calculated on the discounted price, then added to give the final total.' },
      { question: 'Can I enter a fixed dollar discount?', answer: 'No. Discount is a percentage of the original price. Convert a fixed amount to a percentage first if needed.' },
      { question: 'Can I stack two discounts?', answer: 'No. The tool handles one percentage discount at a time. Apply the second discount to the final price in a second calculation.' },
    ],
    guideSlugs: ['calculate-percentages-ages-and-discounts'],
  },
  'bmi-calculator': {
    seoDescription: 'Calculate adult Body Mass Index from weight and height in kg/cm or lbs/inches. Shows the BMI value and adult weight category in your browser.',
    whatItDoes: [
      'Calculates BMI from a weight and height in either metric (kg, cm) or imperial (lbs, inches) units.',
      'Shows the BMI to one decimal place and an adult category: underweight, normal, overweight or obese.',
    ],
    howToUse: [
      'Choose Metric or Imperial.',
      'Enter weight and height in the units shown. For imperial, enter total inches, not feet and inches separately.',
      'Read the BMI score and category; the note explains that BMI is a screening measure, not a diagnosis.',
    ],
    example: { input: 'Weight: 70 kg, height: 175 cm', output: 'BMI 22.9 — Normal Weight', note: 'Imperial mode uses pounds and total inches with a factor of 703.' },
    useCases: [
      'Getting a quick adult BMI screening value after measuring height and weight.',
      'Placing a measurement in the standard adult BMI categories for a general health check.',
      'Comparing BMI values over time at the same height.',
    ],
    limitations: [
      'Uses metric kg/cm or imperial lbs/total inches only; it has no separate feet-plus-inches fields, no healthy-weight range, no chart and no child or teen percentiles.',
      'Adult categories only: under 18.5 is underweight, 18.5–24.9 normal, 25–29.9 overweight and 30 or above obese; athletes, pregnancy and some health conditions need different assessment.',
      'BMI is a rough screening measure, not a diagnosis or medical advice.',
    ],
    faqs: [
      { question: 'How do I enter height in feet and inches?', answer: 'Convert to total inches first (for example, 5 ft 9 in = 69 in) and use Imperial (lbs, in). Separate feet and inches fields are not available.' },
      { question: 'Does BMI Calculator show a healthy weight range or growth chart?', answer: 'No. It shows only the BMI score and category for the entered height and weight.' },
      { question: 'Is the BMI result suitable for children?', answer: 'No. These categories are for adults. Children and teenagers need age- and sex-specific assessment by a health professional.' },
      { question: 'Is BMI a diagnosis?', answer: 'No. It is a quick screening estimate that does not measure body fat directly.' },
    ],
    guideSlugs: ['how-bmi-is-calculated'],
  },
  'case-converter': {
    seoDescription: 'Convert text with one-click presets for UPPERCASE, lowercase, Title Case, camelCase, snake_case and kebab-case. Runs locally in your browser.',
    useCases: [
      'Changing a heading or label to uppercase or Title Case.',
      'Turning a phrase into a camelCase, snake_case or kebab-case identifier.',
      'Cleaning a pasted list into one consistent case before using it in code or filenames.',
    ],
    limitations: [
      'Offers six presets only: UPPERCASE, lowercase, Title Case, camelCase, snake_case and kebab-case. Sentence case and CONSTANT_CASE are separate tools.',
      'Each preset rewrites the input box in place, so there is no undo button; paste a fresh copy if you want to keep the original.',
      'snake_case and kebab-case replace spaces, then strip punctuation other than the target separator; camelCase works best on plain Latin-script words.',
    ],
    faqs: [
      { question: 'Does Case Converter include Sentence case or CONSTANT_CASE?', answer: 'No. This page has six presets: UPPERCASE, lowercase, Title Case, camelCase, snake_case and kebab-case. Use the dedicated converter tools for other styles.' },
      { question: 'Can I undo a preset?', answer: 'No. Each preset replaces the text in the input box. Keep a copy of the original or paste it again if you need to compare.' },
      { question: 'How do I save the converted text?', answer: 'After applying a preset, use Copy or Download under the editor panel to save the text shown there.' },
    ],
    guideSlugs: ['change-text-case-and-clean-spacing'],
  },
  'json-formatter': {
    seoDescription: 'Format pasted JSON with two-space indentation or minify it in your browser. Optionally sort keys A–Z and see line and column errors.',
    whatItDoes: [
      'Formats valid JSON with two-space indentation, or minifies it to one line.',
      'Optionally sorts object keys A–Z and reports a line-and-column error when the JSON does not parse.',
    ],
    howToUse: [
      'Paste JSON into the input box.',
      'Use “Minify instead of indent” for one-line output, and tick “Sort keys A–Z” if you want object keys ordered.',
      'Copy or download the formatted result; invalid JSON shows an error instead of output.',
    ],
    example: { input: '{"b":2,"a":1}', output: '{\n  "a": 1,\n  "b": 2\n}', note: 'Shown with Sort keys A–Z enabled; otherwise the original key order is kept.' },
    useCases: [
      'Reading a compact API response or log line as indented JSON.',
      'Sorting object keys alphabetically before comparing two JSON files.',
      'Minifying formatted JSON for a request body or config value.',
    ],
    limitations: [
      'Uses JSON.parse and JSON.stringify: strict JSON only, and duplicate keys keep the last value.',
      'Indentation is fixed at two spaces; there is no 4-space or tab option and no separate Format and Minify buttons — use the checkbox.',
      'Sorting is recursive for nested objects but does not reorder array items, and very large numbers may lose precision.',
    ],
    faqs: [
      { question: 'Can I choose 4 spaces or tabs?', answer: 'No. Indentation is two spaces. Tick the minify checkbox to get a single-line result instead.' },
      { question: 'Does it validate JSON before formatting?', answer: 'Yes. The input is parsed with JSON.parse, and syntax errors show a line and column instead of formatted output.' },
      { question: 'Does Sort keys A–Z change array order?', answer: 'No. Object keys are sorted recursively; array items keep their original order.' },
    ],
    guideSlugs: ['format-and-validate-json'],
  },
  'uuid-generator': {
    seoDescription: 'Generate cryptographically random UUID v4 identifiers in your browser. Choose a batch of 1 to 50 and copy lowercase hyphenated values.',
    whatItDoes: [
      'Generates version 4 UUIDs with the browser crypto.randomUUID() API.',
      'Shows a batch of up to 50 lowercase, hyphenated values in one output box.',
    ],
    howToUse: [
      'Set the batch count from 1 to 50.',
      'Use Re-Generate UUIDs for a new batch.',
      'Copy the values from the output panel; each UUID is on its own line.',
    ],
    example: { input: 'Batch count: 3', output: 'Three UUID v4 strings, one per line.', note: 'Each value uses the canonical 8-4-4-4-12 lowercase hex pattern with version 4 in the third group.' },
    useCases: [
      'Creating unique IDs for test records, fixtures or database seeds.',
      'Labelling objects in a local prototype or JSON sample.',
      'Getting a random v4 identifier without a server round trip.',
    ],
    limitations: [
      'Always outputs canonical lowercase hyphenated UUID v4 strings; there are no uppercase, no-hyphen or brace options and no file export.',
      'Batch count is limited to 1–50, and a new batch replaces the previous output, so copy any values you want to keep.',
      'UUIDs are random identifiers, not secrets. Do not use them as authentication tokens or passwords.',
    ],
    faqs: [
      { question: 'Is UUID Generator random and secure?', answer: 'Yes. It calls crypto.randomUUID(), which uses the browser cryptographic random generator. A UUID identifies data; it is not a secret token.' },
      { question: 'Can I generate UUIDs without hyphens or in uppercase?', answer: 'No. Output is the standard lowercase 8-4-4-4-12 hyphenated form. Convert the text afterwards if another format is required.' },
      { question: 'How many UUIDs can I generate at once?', answer: 'From 1 to 50 per batch. Re-Generate replaces the batch, and there is no file export.' },
    ],
    guideSlugs: ['generate-uuids-and-timestamps'],
  },
  'timestamp-converter': {
    seoDescription: 'Convert Unix timestamps in seconds or milliseconds to UTC, local and ISO dates, and turn a local date and time into epoch values in your browser.',
    whatItDoes: [
      'Converts a whole-number Unix timestamp in seconds or milliseconds into Unix seconds, milliseconds, UTC, local time, ISO 8601 and a relative-time label.',
      'Converts a date and time chosen in your local timezone back into Unix seconds and milliseconds.',
    ],
    howToUse: [
      'Type a whole-number timestamp, or press Current Epoch Time to fill the current value.',
      'Read the unit and date cards; values with an absolute value of 1e12 or more are treated as milliseconds.',
      'For the reverse direction, pick a local date and time in the second panel to get epoch seconds and milliseconds.',
    ],
    example: { input: '1767225600', output: 'Read as seconds; Unix milliseconds 1767225600000; 2026-01-01T00:00:00.000Z', note: 'The date-time picker interprets the entered time in your browser’s local timezone, not UTC.' },
    useCases: [
      'Reading an exp, iat or database timestamp from an API log in UTC and local time.',
      'Getting the current Unix time to paste into a request or config.',
      'Converting a local date and time into epoch seconds for a script or test fixture.',
    ],
    limitations: [
      'Input must be a whole number; free-form date strings are not accepted in the timestamp box.',
      'Milliseconds are assumed when the absolute value is at least 1e12, so very large seconds values would be read as milliseconds; values outside the valid date range show an error.',
      'No live ticking clock or pause control: use Current Epoch Time to fill a fresh value, and the date picker uses your local timezone.',
    ],
    faqs: [
      { question: 'Does Timestamp Converter show a live ticking clock?', answer: 'No. It converts the value you enter or fill with Current Epoch Time. There is no ticking clock or pause control.' },
      { question: 'How does it decide between seconds and milliseconds?', answer: 'If the absolute value is 1e12 or more (13 or more digits), it is treated as milliseconds; smaller values are treated as seconds.' },
      { question: 'Which timezone does the date picker use?', answer: 'Your browser’s local timezone. The result cards also show UTC and ISO 8601 so you can compare.' },
    ],
    guideSlugs: ['generate-uuids-and-timestamps'],
  },
  'url-encoder': {
    seoDescription: 'Encode text for URLs in your browser. Component mode escapes separators such as / and ?, while full-URL mode keeps URL structure characters.',
    whatItDoes: [
      'Percent-encodes text with encodeURIComponent by default, or with encodeURI when “Keep URL structure” is enabled.',
      'Shows the encoded string immediately so you can copy it into a URL, query value or link.',
    ],
    howToUse: [
      'Paste text or a full URL into the input box.',
      'Leave “Keep URL structure” off to encode a single component such as a query value; turn it on to keep :, /, ? and # unchanged.',
      'Copy the encoded output. To reverse an encoded string, use the URL Decoder.',
    ],
    example: { input: 'hello world / search?q=1', output: 'Component mode: hello%20world%20%2F%20search%3Fq%3D1', note: 'Full-URL mode uses encodeURI and leaves URL structure characters intact.' },
    useCases: [
      'Encoding a search term, filename or redirect value for a query parameter.',
      'Encoding spaces and non-ASCII text for a URL path segment.',
      'Checking the exact percent-encoded form of a URL or parameter value.',
    ],
    limitations: [
      'Encoding only: this page has no decode mode, no query-parameter table and no URL cleanup. Use URL Decoder or URL Parser for those tasks.',
      'Component mode encodes separators such as /, ? and #; full-URL mode keeps them and other characters allowed by encodeURI, so it is not suitable for a single query value that contains & or #.',
      'Output is percent-encoded text, not a shortened link or security guarantee; validate URLs before using user input.',
    ],
    faqs: [
      { question: 'What is the difference between the two modes?', answer: 'Component mode uses encodeURIComponent and escapes separators such as / ? & and #. Full-URL mode uses encodeURI and keeps URL structure characters.' },
      { question: 'Can I decode an encoded URL here?', answer: 'No. This page only encodes. Use the URL Decoder to decode percent-encoded text.' },
      { question: 'Does it split query parameters into a table?', answer: 'No. Use the URL Parser for a component breakdown and query key-value table.' },
    ],
    guideSlugs: ['encode-urls-and-html-entities'],
  },
  'password-strength-checker': {
    seoDescription: 'Check a password’s estimated entropy, strength rating and common weaknesses in your browser. The password stays in the tab and is never uploaded.',
    whatItDoes: [
      'Evaluates a password typed into the field using its length, character types, repeated runs and common patterns.',
      'Shows a strength rating, an entropy upper bound, an offline guess band and a checklist of weaknesses.',
    ],
    howToUse: [
      'Type or paste a password into the masked field. It is not stored or sent anywhere.',
      'Read the rating, entropy upper bound and guess estimate.',
      'Review the pass/fail checklist and warnings, such as common-password matches or simple sequences.',
    ],
    example: { input: 'A long password with upper and lower case, numbers and symbols', output: 'A rating such as Strong or Very Strong, with entropy in bits and a coarse guess band.', note: 'The estimate is an upper bound from length and pool size, not a guarantee of crack resistance.' },
    useCases: [
      'Reviewing whether a new password is long and varied enough.',
      'Spotting obvious weaknesses such as a common password, repeated characters or a simple sequence.',
      'Teaching the difference between length, character variety and entropy.',
    ],
    limitations: [
      'Entropy is an upper bound from length and character pool, then reduced for very few unique characters or a common-password match; it is not a Shannon entropy calculation or a real crack-time test.',
      'Checks cover 12+ characters, upper and lower case, numbers, symbols, no spaces, common passwords, triple repeats and simple sequences; it cannot detect all patterns, names or breached passwords.',
      'The guess estimate is a coarse band, from seconds or less to centuries, and should not be quoted as a precise cracking time.',
    ],
    faqs: [
      { question: 'Does Password Strength Checker send my password anywhere?', answer: 'No. The check runs in your browser tab, the field is masked and nothing is stored or uploaded. For real accounts, still use a password manager.' },
      { question: 'Is the entropy score exact?', answer: 'No. It is an upper bound based on length and the character sets used, with reductions for a few weak patterns. It can overestimate unusual or predictable passwords.' },
      { question: 'What weaknesses does the checklist look for?', answer: 'At least 12 characters, upper and lower case, numbers, symbols, no spaces, common-password matches, runs of the same character three times and simple sequences such as 1234, abcd or qwerty.' },
    ],
    guideSlugs: ['create-unique-passwords'],
  },
  'image-compressor': {
    seoDescription: 'Compress JPG, PNG and WebP images in your browser by quality or target size. Compare sizes and download the result locally without uploading.',
    whatItDoes: [
      'Re-encodes one image through a canvas as JPEG, PNG or WebP.',
      'Lets you set quality from 10 to 100 or a target size in KB or MB; to reach a target it may also reduce dimensions.',
    ],
    howToUse: [
      'Choose or drop an image, then pick JPEG, PNG or WebP as the target format.',
      'Set the quality slider. For a size limit, enter a target and unit; the tool tries lower quality and smaller scales until it meets the target or finds the smallest result.',
      'Compare the original and output sizes, preview the result and download it. The original file is kept if it is already below target or the result would be larger.',
    ],
    example: { input: 'A 2.4 MB JPEG, target 400 KB, JPEG format', output: 'A smaller JPEG, possibly with reduced dimensions; the status line reports the achieved size.', note: 'The tool never calls the original file “compressed” if the result would be larger; it returns the original in that case.' },
    useCases: [
      'Reducing a photo to fit an upload or email size limit.',
      'Converting a large PNG to WebP or JPEG for a faster page load.',
      'Testing a target size before deciding on dimensions and quality.',
    ],
    limitations: [
      'One image at a time, and output formats are JPEG, PNG and WebP only; SVG or AVIF output is not available.',
      'PNG is lossless, so a KB/MB target may not be reachable; JPEG output fills transparent areas with white, and re-encoding can lose detail.',
      'Target-size mode reduces quality and may shrink dimensions in steps; if the original is already under target, it is kept unchanged, and if no result is smaller than the original, the original is returned.',
    ],
    faqs: [
      { question: 'Can Image Compressor hit an exact target size?', answer: 'It tries lower quality levels and smaller scales and stops at the first result at or below the target. If none reaches it, you get the smallest result it found and a message saying so. PNG is lossless and may not get small enough.' },
      { question: 'Why did the output keep the original image dimensions?', answer: 'Quality alone was enough to reach the target, or the target was met without reducing size. The status line tells you whether dimensions were reduced.' },
      { question: 'What happens to transparent areas in JPEG output?', answer: 'JPEG does not support transparency, so transparent areas are filled with white. Choose PNG or WebP to keep transparency.' },
    ],
    guideSlugs: ['compress-images-for-web', 'resize-images-without-distortion'],
  },
  'image-resizer': {
    whatItDoes: [
      'Resizes one image to a width and height in pixels between 1 and 20,000, optionally keeping the aspect ratio.',
      'Outputs the resized image as JPEG, PNG or WebP and lets you compare dimensions and file size.',
    ],
    howToUse: [
      'Choose or drop an image; the current pixel dimensions appear in the owner bar.',
      'Enter width and height, or keep Maintain aspect ratio ticked and change one side.',
      'Choose an output format, check the preview and size, then download.',
    ],
    example: { input: 'A 4000 × 3000 JPEG, width set to 1200 px with aspect ratio locked', output: 'A 1200 × 900 image in the selected output format.', note: 'Scaling up is allowed but cannot add real detail, and the tool shows a warning when the entered size exceeds the original.' },
    useCases: [
      'Making a photo fit a website column or upload limit.',
      'Creating a smaller version for email or a slide deck.',
      'Scaling an image down while preserving its proportions.',
    ],
    limitations: [
      'One image at a time, output in JPEG, PNG or WebP; there is no crop, rotate or batch resize on this page.',
      'Width and height are clamped to 1–20,000 pixels. Upscaling works but does not add detail, and the browser interpolates pixels.',
      'JPEG output fills transparency with white, and PNG output can be much larger than the source; check the reported output size before downloading.',
    ],
    faqs: [
      { question: 'Does Image Resizer keep the aspect ratio?', answer: 'Yes when Maintain aspect ratio is ticked: changing width updates height, and changing height updates width. Untick it to set both independently.' },
      { question: 'Can I resize an image larger than the original?', answer: 'Yes, up to 20,000 pixels on each side, but the browser only interpolates pixels and cannot add real detail. A warning appears when the size exceeds the original.' },
      { question: 'Can I crop or rotate the image here?', answer: 'No. This page resizes only. Use the separate image crop or rotate tools for those changes.' },
    ],
    guideSlugs: ['resize-images-without-distortion', 'compress-images-for-web'],
  },
  'pdf-merger': {
    whatItDoes: [
      'Combines two or more PDF files into one document in the order shown in the file list.',
      'Copies pages from each source into a new PDF, then lets you preview and download the merged result.',
    ],
    howToUse: [
      'Choose or drop at least two PDF files.',
      'Use the up and down arrows to arrange the order; page counts appear beside each file.',
      'Run Merge PDFs, check the combined preview and download. Encrypted or damaged PDFs stop with an error.',
    ],
    example: { input: 'cover.pdf (1 page), report.pdf (4 pages), appendix.pdf (2 pages)', output: 'A 7-page merged-document.pdf in that file order.', note: 'Each file’s pages are copied in their original order; use the arrows to change which file comes first.' },
    useCases: [
      'Combining a cover letter, resume and portfolio into one application PDF.',
      'Joining scanned chapters or receipts into one file.',
      'Merging reports from several people into a single pack before sharing.',
    ],
    limitations: [
      'Needs at least two PDFs; use PDF Splitter or page tools for a single file.',
      'Password-protected, corrupted or zero-page files cause the merge to stop with an error, and the whole file is read into browser memory.',
      'Copies pages into a new PDF; outlines, forms, attachments, tags and some metadata may not survive the copy, and the originals are unchanged.',
    ],
    faqs: [
      { question: 'Can I change the order of files before merging?', answer: 'Yes. Use the up and down arrows beside each loaded file. Pages are merged in the order shown in the list.' },
      { question: 'Why does PDF Merger say I need two files?', answer: 'Merging joins two or more PDFs. For a single document, use PDF Splitter, Extract Pages or Remove Pages instead.' },
      { question: 'Are bookmarks and forms preserved?', answer: 'Not guaranteed. The tool copies pages into a new PDF, so outlines, form fields, attachments or tags may be lost. Check the merged result before sharing.' },
    ],
    guideSlugs: ['merge-pdf-files-in-order'],
  },
  'pdf-splitter': {
    whatItDoes: [
      'Extracts selected pages from one PDF into either a single PDF or a separate PDF per selected page.',
      'Validates 1-based page numbers and ranges before creating any output.',
    ],
    howToUse: [
      'Choose one PDF. The page count appears beside it.',
      'Enter pages or ranges such as 1, 3, 5-8.',
      'Choose “One PDF with the selected pages” or “Separate PDF for each page”, then split, preview and download.',
    ],
    example: { input: 'A 10-page PDF, pages 1, 3, 5-7, separate mode', output: 'Five files: page-1.pdf, page-3.pdf, page-5.pdf, page-6.pdf and page-7.pdf.', note: 'In combined mode the same selection produces one file named selected-pages.pdf; output pages follow ascending document order.' },
    useCases: [
      'Pulling a single page or a few pages out of a long PDF to share.',
      'Splitting a scanned batch into one file per page.',
      'Creating a smaller selection of pages without changing the source document.',
    ],
    limitations: [
      'One PDF at a time; encrypted, damaged or empty PDFs may fail to open.',
      'Page numbers are 1-based and ranges include both ends; duplicated or out-of-range selections are rejected rather than skipped, and output order is ascending, not the order typed.',
      'Separate mode creates one file per selected page, so choosing many pages creates many downloads; the source file is never changed.',
    ],
    faqs: [
      { question: 'What is the difference between the two split modes?', answer: 'Combined mode puts all selected pages into one PDF. Separate mode creates one PDF for each selected page, each with its own download button.' },
      { question: 'Can I split pages into two-chunk files?', answer: 'Not in one step. This splitter either keeps all selected pages together or makes one file per page. Select the pages for one chunk, download it, then process the other chunk.' },
      { question: 'Does PDF Splitter upload my file?', answer: 'No. Pages are read and written in your browser, and the source document is not uploaded or changed.' },
    ],
    guideSlugs: ['extract-pages-from-pdf', 'split-rotate-and-remove-pdf-pages'],
  },
  'jpg-to-png': {
    seoDescription: 'Convert a JPG or JPEG image to PNG in your browser. The browser re-encodes the image, so lost JPEG detail is not restored and the PNG may be larger.',
    whatItDoes: [
      'Loads a JPG or JPEG image, draws it on a canvas and encodes the result as PNG in your browser.',
      'Shows the converted dimensions and file size so you can download the PNG locally.',
    ],
    howToUse: [
      'Choose or drop a JPG file.',
      'Keep the target format on PNG. The quality slider does not apply to lossless PNG; JPEG, PNG and WebP buttons are shown for other conversions.',
      'Compare the original and output size, preview the result, then download.',
    ],
    example: { input: 'A 1600 × 1200 JPG photo', output: 'A 1600 × 1200 PNG, usually larger than the original JPG.', note: 'Decoding the JPG and encoding it as PNG does not restore detail that the JPG compression already removed.' },
    useCases: [
      'Putting a JPG screenshot or photo into a document or workflow that expects PNG.',
      'Keeping a JPEG in a lossless container for later editing without adding another lossy step.',
      'Converting a JPEG for a tool that asks for PNG input.',
    ],
    limitations: [
      'Re-encodes through the browser canvas, so it cannot restore detail lost in the original JPEG; the PNG often comes out much larger.',
      'Does not add transparency; the JPEG’s pixels are encoded as they are. The quality slider has no effect on PNG output.',
      'One image at a time, and the format buttons also allow JPEG or WebP if you change the target; pick PNG for an actual PNG file.',
    ],
    faqs: [
      { question: 'Does JPG to PNG improve image quality?', answer: 'No. It preserves the decoded pixels in a lossless PNG, but detail already lost to JPEG compression cannot be recovered.' },
      { question: 'Will the PNG file be smaller than the JPG?', answer: 'Usually not. PNG is lossless, so photos often become much larger. Keep the JPG when file size matters.' },
      { question: 'Does converting to PNG add transparency?', answer: 'No. Opaque JPEG pixels stay opaque. Remove or mask the background with an image editor if you need transparency.' },
    ],
    guideSlugs: ['choose-jpeg-png-webp-avif', 'compress-images-for-web'],
  },
  'png-to-jpg': {
    seoDescription: 'Convert a PNG image to JPEG in your browser. Choose output quality, with transparent areas filled white; file size is not guaranteed to be smaller.',
    whatItDoes: [
      'Converts a PNG image to JPEG through the browser canvas and encodes it at the chosen quality.',
      'Fills transparent areas with white before encoding, because JPEG does not support transparency.',
    ],
    howToUse: [
      'Choose or drop a PNG image.',
      'Keep the target format on JPEG and adjust the quality slider (10–100) if needed.',
      'Check the output size and preview, then download the JPG.',
    ],
    example: { input: 'A transparent 1200 × 800 PNG logo', output: 'A 1200 × 800 JPEG at the selected quality, with white behind the transparent areas.', note: 'Photos often shrink as JPEG; flat graphics with sharp edges may look worse or grow larger.' },
    useCases: [
      'Reducing a photographic PNG for an upload that accepts only JPEG.',
      'Flattening a screenshot or transparent image onto a white background as JPG.',
      'Getting a JPEG at a chosen quality for printing or a web form.',
    ],
    limitations: [
      'Lossy conversion: text, sharp edges and fine gradients can show JPEG artifacts, and re-encoding cannot add detail.',
      'Transparency is flattened onto white, so transparent logos or cut-outs lose their alpha channel.',
      'Output is not guaranteed to be smaller than the PNG; the quality slider affects JPEG and WebP but not PNG.',
    ],
    faqs: [
      { question: 'What happens to transparent parts of my PNG?', answer: 'They are filled with white before JPEG encoding, because JPEG has no transparency. Choose JPEG or flatten onto a different colour in an editor if you need another background.' },
      { question: 'Will PNG to JPG always reduce file size?', answer: 'No. Photos usually shrink at moderate quality, but flat graphics, screenshots and sharp text can look worse or even become larger. Check the reported output size.' },
      { question: 'Which quality setting should I use?', answer: 'Around 80–90 keeps good visual quality for most photos. Lower values shrink the file further but add visible artifacts.' },
    ],
    guideSlugs: ['choose-jpeg-png-webp-avif', 'compress-images-for-web'],
  },
  'pdf-compressor': {
    seoDescription: 'Compress a PDF in your browser by targeting a size, with preserved-text or rasterized modes. Keeps the original if no smaller result is found.',
    whatItDoes: [
      'Tries to reduce one PDF toward a target size in KB or MB, in preserve-text mode or rasterized mode.',
      'Reports the original and output size, and keeps the original file if compression would make it larger or the target is already met.',
    ],
    howToUse: [
      'Choose one PDF and enter a target size in KB or MB.',
      'Leave “Rasterize pages” off to keep text and vector content; turn it on for scanned or photo PDFs (up to 80 pages), knowing text will no longer be selectable.',
      'Run Compress PDF, read the status message and size change, preview the result and download.',
    ],
    example: { input: 'A 5 MB scanned PDF, target 1 MB, rasterize enabled', output: 'The smallest rasterized PDF found, with page images at lower quality and scale; download it if it is smaller than the source.', note: 'If no attempt is smaller than the original, NOVA returns the original and says so.' },
    useCases: [
      'Trying to fit a PDF under an upload or email size limit.',
      'Shrinking a scanned document where page images dominate the size.',
      'Saving a little space on a simple PDF without converting its pages to images.',
    ],
    limitations: [
      'Preserve-text mode resaves object streams only and often gives little or no reduction; rasterized mode renders each page as JPEG, so text and links stop being selectable and searchable and output is capped at 80 pages.',
      'A target may not be reached; when no result is smaller than the source, the original file is returned and the status explains why.',
      'One PDF at a time, and encrypted or damaged PDFs may not open. Rasterized output can look softer at the lowest quality levels.',
    ],
    faqs: [
      { question: 'What does preserve-text mode do?', answer: 'It resaves the PDF with object streams and keeps text and vector content intact. Size savings are usually modest; if the result is not smaller, the original is kept.' },
      { question: 'What is rasterized compression?', answer: 'Each page is rendered to an image at decreasing quality and resolution, then rebuilt as a PDF. It can shrink scanned files much more, but text becomes unselectable and it supports up to 80 pages.' },
      { question: 'Why did my PDF come back unchanged?', answer: 'The result was not smaller than the original, or the original already met your target. NOVA returns the original and says so instead of giving you a larger file.' },
    ],
    guideSlugs: ['reduce-pdf-file-size'],
  },
  'meta-tag-generator': {
    seoDescription: 'Generate HTML title, meta description, Open Graph and Twitter Card tags from page fields. Copy the escaped snippet in your browser.',
    whatItDoes: [
      'Builds a ready-to-paste block of HTML meta tags from a page title, description, canonical URL and image URL.',
      'Outputs a <title> element, meta title and description, Open Graph tags and Twitter Card tags with HTML-escaped values.',
    ],
    howToUse: [
      'Fill in the page title, description, canonical URL and Open Graph image URL; counters warn above 60 title and 160 description characters.',
      'Copy the generated HTML from the output box and paste it into your page’s <head>.',
      'Edit the tags by hand if you need a canonical link, robots directives or other metadata.',
    ],
    example: { input: 'Title, description, canonical URL and Open Graph image URL', output: 'A block starting with <title> and meta description, then Open Graph and Twitter meta tags.', note: 'The Canonical URL field fills og:url and twitter:url; no <link rel="canonical"> is generated.' },
    useCases: [
      'Writing basic title, description and social sharing tags for a new page.',
      'Checking how a title and description look in a share preview before publishing.',
      'Getting a consistent escaped tag block for a static HTML page or template.',
    ],
    limitations: [
      'Does not output a <link rel="canonical"> tag even though the field is labelled Canonical URL: that value only fills og:url and twitter:url.',
      'Does not generate JSON-LD, robots directives, favicons or other structured data, and shows no live search or social preview.',
      'Only warns about length; it does not validate URLs, check duplicate tags or verify the snippet after you paste it.',
    ],
    faqs: [
      { question: 'Does Meta Tag Generator create a canonical link tag?', answer: 'No. The Canonical URL field fills og:url and twitter:url. Add <link rel="canonical" href="…"> to your <head> yourself.' },
      { question: 'Which social platforms do the tags cover?', answer: 'Open Graph tags (og:type, og:url, og:title, og:description, og:image) and Twitter Card tags using summary_large_image.' },
      { question: 'Does it show a live Google or Facebook preview?', answer: 'No. It shows the generated HTML and character counters. Preview the result in the platform’s own debugger after publishing.' },
    ],
    guideSlugs: ['write-meta-tags-and-robots-txt'],
  },
  'robots-txt-generator': {
    seoDescription: 'Build a robots.txt file with one User-agent group, Disallow paths and an optional Sitemap URL. Copy the plain-text output in your browser.',
    whatItDoes: [
      'Builds a robots.txt text file from a user-agent value, one Disallow path per line and an optional Sitemap URL.',
      'Normalises paths to start with a slash and outputs a single User-agent group with a trailing newline.',
    ],
    howToUse: [
      'Enter the crawler user agent, such as * or Googlebot.',
      'List paths to disallow, one per line. Blank lines are ignored; if the list is empty the output contains “Disallow:”.',
      'Optionally enter a full Sitemap URL, copy the output and upload it as /robots.txt on your site.',
    ],
    example: { input: 'User-agent: *, Disallow: /admin/ and /private/, Sitemap: https://example.com/sitemap.xml', output: 'User-agent: *\nDisallow: /admin/\nDisallow: /private/\n\nSitemap: https://example.com/sitemap.xml', note: 'A blank Disallow list emits an empty “Disallow:” line, which allows crawling.' },
    useCases: [
      'Asking crawlers to stay out of admin, account or staging paths.',
      'Pointing crawlers to your XML sitemap.',
      'Teaching how User-agent and Disallow lines are structured.',
    ],
    limitations: [
      'Generates one User-agent group with Disallow lines and an optional Sitemap only; there are no Allow rules, multiple groups or crawl-delay directives.',
      'If the Disallow list is empty, it writes a bare “Disallow:” line, which allows all paths rather than blocking them.',
      'robots.txt is a crawl hint, not access control or a noindex directive. It does not hide pages from search results if other sites link to them.',
    ],
    faqs: [
      { question: 'Does robots.txt stop a page from appearing in Google?', answer: 'No. It guides crawlers. Use a noindex directive on the page itself to keep it out of search results, and do not rely on robots.txt for privacy.' },
      { question: 'Can I add Allow rules or multiple user-agent groups?', answer: 'Not in this generator. It outputs one User-agent group with Disallow lines and an optional Sitemap line. Edit the copied text by hand for other directives.' },
      { question: 'What happens if I leave the disallow list empty?', answer: 'The output includes a bare “Disallow:” line, which allows crawlers to access the site.' },
    ],
    guideSlugs: ['write-meta-tags-and-robots-txt'],
  },
  'markdown-editor': {
    seoDescription: 'Write Markdown and see a sanitised live preview in your browser. Supports headings, quotes, bold, italics, inline code and lists; copy the HTML.',
    whatItDoes: [
      'Shows a Markdown text area next to a live preview rendered by a lightweight pattern-based converter.',
      'Sanitises the preview with DOMPurify and lets you copy the resulting HTML.',
    ],
    howToUse: [
      'Type or paste Markdown in the editor; the preview updates as you type.',
      'Use the bold, italic, blockquote and inline-code buttons to append a short sample snippet to the end of the document.',
      'Review the sanitised preview and use Copy HTML to copy the rendered markup.',
    ],
    example: { input: '# Title\n\n- **Bold** and *italic* with `code`\n\n> A quote', output: 'A heading, a list item with bold, italic and code styling, and a blockquote in the preview.', note: 'The editor inserts sample text rather than wrapping your current selection.' },
    useCases: [
      'Drafting README notes or simple documentation with a quick preview.',
      'Checking how basic Markdown headings, lists, quotes and emphasis render.',
      'Copying clean HTML from a short Markdown snippet for a CMS or email.',
    ],
    limitations: [
      'Lightweight regex renderer only: supports #, ## and ### headings, > blockquotes, **bold**, *italic*, `inline code`, “- ” list items and blank-line paragraphs.',
      'Does not support Markdown tables, images, links, fenced code blocks, numbered lists, nested lists or reference-style links; link and table syntax stays as plain text.',
      'Toolbar buttons append sample text at the end instead of formatting a selection, and the document is not saved — reloading loses your text.',
    ],
    faqs: [
      { question: 'Which Markdown syntax is supported?', answer: 'Headings (#, ##, ###), blockquotes, bold, italics, inline code, unordered list items starting with “- ” and paragraphs separated by blank lines.' },
      { question: 'Can I insert links, images or tables?', answer: 'No. Those Markdown features are not parsed and stay as plain text. Use a full Markdown editor if you need them.' },
      { question: 'Do the toolbar buttons wrap my selected text?', answer: 'No. Each button appends a short sample snippet such as **sample** to the end of the document for you to edit.' },
      { question: 'Is the Markdown saved?', answer: 'No. The editor keeps your text in the tab only; reload or close loses it. Use Copy HTML or copy the Markdown before leaving.' },
    ],
    guideSlugs: ['edit-markdown-and-check-readability'],
  },
  'chart-generator': {
    whatItDoes: [
      'Builds a bar, line, area or donut chart from two-column CSV data with a first column for labels and a second for numeric values.',
      'Lets you set the chart title and choose from five preset colours, then export the chart as SVG or PNG.',
    ],
    howToUse: [
      'Paste CSV with a header row and two columns: label first, numeric value second.',
      'Pick Bar, Line, Area or Donut, edit the title and choose a colour. Donut charts use their own generated slice colours.',
      'Download the chart as SVG (vector) or PNG (920 × 520 white-background image).',
    ],
    example: { input: 'Month,Revenue\nJan,42000\nFeb,58000\nMar,74000', output: 'A bar chart of revenue by month with the chosen title and colour.', note: 'Only the first column is used for labels and the second for values; extra columns are ignored.' },
    useCases: [
      'Turning a small monthly sales table into a quick bar or line chart.',
      'Creating a simple share-of-total chart from categories and counts.',
      'Exporting a clean SVG chart for a slide, report or mock-up.',
    ],
    limitations: [
      'Uses only the first two CSV columns: column one for labels, column two for numeric values. Extra columns are ignored and empty labels are skipped.',
      'Values are parsed with parseFloat and clamped at 0, so negative or non-numeric entries become 0; donut charts drop zero-value slices and do not use the colour palette.',
      'Single series only, no axis labels, and the chart title and colour choice are not saved. PNG export is fixed at 920 × 520 with a white background.',
    ],
    faqs: [
      { question: 'Which CSV format does Chart Generator expect?', answer: 'A header row plus two columns: label in the first column and a number in the second. Extra columns are ignored.' },
      { question: 'Can I use negative numbers?', answer: 'No. Values below zero are shown as zero, and non-numeric cells are also treated as zero.' },
      { question: 'What is the difference between SVG and PNG export?', answer: 'SVG is scalable vector markup; PNG is a 920 × 520 raster image with a white background. Use SVG for crisp scaling and PNG for places that need a bitmap.' },
    ],
    guideSlugs: ['turn-csv-data-into-a-chart', 'convert-csv-to-json'],
  },
  'file-inspector': {
    whatItDoes: [
      'Reads a local file to show its name, byte size, browser-reported MIME type and last-modified date.',
      'Computes SHA-256, SHA-384 and SHA-1 checksums and renders a paginated hex and ASCII dump of the first 4 KB.',
    ],
    howToUse: [
      'Choose or drop any file; processing stays in the browser.',
      'Read the metadata cards and copy any checksum with its Copy button.',
      'Page through the hex dump 16 lines at a time to inspect the file header bytes.',
    ],
    useCases: [
      'Checking the first bytes of a file to confirm its real format alongside the browser-reported MIME type.',
      'Getting SHA-256, SHA-384 or SHA-1 fingerprints without uploading a sensitive file.',
      'Comparing sizes and checksums of two versions of a binary, archive or document.',
    ],
    limitations: [
      'The hex/ASCII dump covers only the first 4,096 bytes of the file, shown 16 bytes per row and 16 rows per page.',
      'Checksums are computed over the whole file; SHA-1 is for legacy comparison only, and the browser-reported MIME type is a hint, not magic-byte detection.',
      'Very large files must be read into memory for hashing, which can take time or fail on low-memory devices. A matching hash does not prove a file is safe.',
    ],
    faqs: [
      { question: 'How much of the file is shown in the hex dump?', answer: 'The first 4,096 bytes (4 KB), formatted as 16 bytes per row. The viewer shows 16 rows per page with previous and next controls.' },
      { question: 'Which checksums does File Inspector compute?', answer: 'SHA-256, SHA-384 and SHA-1 over the whole file. Use SHA-256 or SHA-384 for integrity checks and treat SHA-1 as legacy only.' },
      { question: 'Does File Inspector upload my file?', answer: 'No. The file is read, hashed and displayed in your browser and is never sent to a server.' },
    ],
    guideSlugs: ['check-file-integrity-with-sha256', 'check-files-before-sharing'],
  },
  'periodic-table': {
    whatItDoes: [
      'Shows all 118 chemical elements in a periodic table grid, with search and category filters.',
      'Lets you select an element to view details such as atomic number, category, electron configuration, group and period, standard phase, electronegativity and discovery year.',
    ],
    howToUse: [
      'Use the grid or search by element name, symbol or atomic number.',
      'Filter by category chips such as alkali metals or noble gases.',
      'Select an element tile to update the detail card, then copy its summary if needed.',
    ],
    useCases: [
      'Looking up an element’s symbol, atomic number, mass or category while studying chemistry.',
      'Checking electron configuration, standard phase, electronegativity or discovery year for a specific element.',
      'Filtering groups such as alkali metals or noble gases for revision.',
    ],
    limitations: [
      'Reference grid only: 118 elements with search and category filtering plus a detail card; there are no quizzes, trend graphs or isotope lists.',
      'Values are standard reference data for mass, electron configuration, phase, electronegativity and discovery year; some synthetic or radioactive elements have approximate or unavailable values.',
      'Search matches element name, symbol or atomic number only, not category text or electron configuration.',
    ],
    faqs: [
      { question: 'How many elements does the Periodic Table include?', answer: 'All 118 confirmed elements, from hydrogen to oganesson, arranged in the standard 18-column layout with the lanthanides and actinides set below.' },
      { question: 'What can I search for?', answer: 'Element name, chemical symbol or atomic number, for example “iron”, “Fe” or “26”. Category filters are separate chips.' },
      { question: 'Are the element values suitable for exams?', answer: 'They are standard reference values for general study. For precise calculations, check the data sheet or textbook specified by your course.' },
    ],
    guideSlugs: ['use-study-tools-for-grades-and-revision'],
  },
});
