import { defineFaqs } from './defineFaqs';

export const DEVELOPER_FAQS = defineFaqs({
  'json-formatter': [
    [
      'Can I format and minify JSON on the same page?',
      'Yes. Paste JSON into the input box and leave the minify checkbox off for two-space indentation, or tick it to collapse the output to one line. There is no four-space or tab indentation option.',
    ],
    [
      'What does Sort keys A–Z change?',
      'It sorts object keys alphabetically at every nesting level while keeping array order unchanged. Leave it off to preserve the original key order from your input.',
    ],
    [
      'Why does it reject JSON with comments or trailing commas?',
      'It uses the browser’s strict JSON.parse parser, so comments, trailing commas, single-quoted keys and undefined values are syntax errors. Duplicate keys are accepted silently and the last value wins, and numbers beyond safe precision can lose digits.',
    ],
    [
      'Is my JSON sent to a server when formatting?',
      'No. Parsing, sorting and re-serialising happen in local browser memory, so your data is not uploaded to NOVA Tools.',
    ],
  ],
  'base64': [
    [
      'Is Base64 encoding a form of encryption?',
      'No. Base64 is a reversible encoding that turns bytes into readable ASCII characters; anyone can decode it without a key. Do not use it to protect passwords, tokens or confidential data.',
    ],
    [
      'Does the tool handle emojis and non-English text?',
      'Yes. Text is encoded as UTF-8 bytes before Base64 conversion, so accents, non-Latin scripts and emoji round-trip correctly. Decoding uses a strict UTF-8 decoder and reports an error for bytes that are not valid text, such as image data.',
    ],
    [
      'What is URL-safe Base64 and when should I use it?',
      'URL-safe mode replaces + and / with - and _ and strips trailing padding so the value fits safely in URLs, query strings and token segments. Leave it off for standard Base64 formats such as email bodies and data payloads.',
    ],
    [
      'Can I encode or decode a file with this tool?',
      'No, the input is text only. Use Base64 to Image for image data or Image to Base64 to encode an image file; decoding binary Base64 as text is rejected.',
    ],
  ],
  'uuid-generator': [
    [
      'Which UUID version does this generator produce?',
      'It generates Version 4 UUIDs using the browser’s crypto.randomUUID() API, with version and variant bits set according to the UUID specification. Output is always 36-character lowercase hyphenated text.',
    ],
    [
      'Can I get uppercase UUIDs or remove the hyphens?',
      'No. The generator has no casing, no-hyphen or brace options; copy the value and transform it elsewhere if a system requires another format.',
    ],
    [
      'How many UUIDs can I generate at once?',
      'You can request a batch from 1 to 50. Press Re-Generate UUIDs for a fresh batch; the new output replaces the old one, so copy any values you want to keep.',
    ],
    [
      'Are UUIDs suitable as passwords or secret tokens?',
      'No. They are random identifiers with about 122 bits of randomness, not secrets designed for authentication. Use a password or token generator for credentials.',
    ],
  ],
  'timestamp-converter': [
    [
      'How does Timestamp Converter decide between seconds and milliseconds?',
      'It treats an input with an absolute value of 1e12 or more as milliseconds and smaller values as seconds. That works for current dates, but very large second-based values would be misread as milliseconds.',
    ],
    [
      'Does the page show a live ticking clock?',
      'No. It converts the value in the box, and the Current Epoch Time button fills the current Unix time when clicked. You can also pick a local date and time in the second panel to get its epoch seconds and milliseconds.',
    ],
    [
      'Which time zone does the date picker use?',
      'The date and time picker interprets what you enter in your browser’s local time zone. The result panel shows UTC, local time, ISO 8601 and a relative-time label so you can compare them.',
    ],
    [
      'Can I paste a date string like "next Friday" into the timestamp box?',
      'No. The timestamp field accepts whole numbers only; free-form date text is rejected, and dates outside the valid JavaScript Date range show an error. Use the date-time picker for calendar dates.',
    ],
  ],
  'url-encoder': [
    [
      'What is the difference between component mode and Keep URL structure?',
      'Component mode uses encodeURIComponent and encodes separators such as /, ?, & and #, which is right for a single query value or path segment. Keeping URL structure uses encodeURI and leaves those separators intact so a complete URL stays usable.',
    ],
    [
      'Can I decode an encoded URL here?',
      'No, this page encodes only. Use the URL Decoder to reverse percent encoding, or the URL Parser to break a URL into its parts and tracking-free query parameters.',
    ],
    [
      'Why does component mode encode a full URL so heavily?',
      'Because a full URL passed as a single query value must have its own ?, =, / and & escaped so the outer URL does not treat them as separate parameters. Use Keep URL structure when you want to encode a link for display or redirection as a whole.',
    ],
    [
      'Does the encoded output clean up or shorten a URL?',
      'No. It only percent-encodes text; it does not remove tracking parameters, shorten links or validate that a URL is safe to visit. Encoding is reversible, not a security guarantee.',
    ],
  ],
  'regex-tester': [
    [
      'Which regular expression flavour and flags are supported?',
      'It uses JavaScript RegExp syntax with the g, i, m, s and u flags, toggled individually. Other flags such as y, d or v are not available.',
    ],
    [
      'Why does only the first match appear?',
      'Without the g flag, JavaScript regex returns only the first match. Enable g to highlight every match in the sample text, up to a safety limit of 500 matches.',
    ],
    [
      'How do I preview a replacement string?',
      'Enter a replacement pattern in the replacement field and the page runs JavaScript String.replace rules on the sample text. Use $1, $2 and so on to insert captured groups; leave the field blank and no replacement preview is produced.',
    ],
    [
      'Why can a complex pattern freeze the tab?',
      'The tester runs JavaScript’s regex engine directly and does not guard against catastrophic backtracking, so nested quantifiers on long input can take a very long time. Simplify the pattern or test on shorter text; the 500-match cap limits match count but not backtracking.',
    ],
  ],
  'hash-generator': [
    [
      'Which algorithms are available and is SHA-1 safe?',
      'It computes SHA-256, SHA-384, SHA-512 and SHA-1 hex digests with Web Crypto. SHA-1 is included for legacy checksum comparison only and is not collision-resistant enough for security decisions.',
    ],
    [
      'Can I hash a file here?',
      'No, the input is typed text. Use the File Hash Checker to compute checksums of a local file without uploading it.',
    ],
    [
      'Why shouldn’t I use these hashes to store passwords?',
      'These are single-pass, unsalted hashes designed for fast verification, which makes them easy to brute-force. Password storage needs a slow, salted scheme such as Argon2, scrypt or bcrypt implemented on the server.',
    ],
    [
      'Does uppercase hex change the hash value?',
      'No. Uppercase hex only changes how the digest is displayed; the underlying bytes are identical. Hashing runs locally and the text is not transmitted or stored.',
    ],
  ],
  'json-validator': [
    [
      'Does JSON Validator check my schema or required fields?',
      'No. It checks only whether the text parses as strict JSON and then reports the top-level type and a short content count. Use the JSON Schema Generator or a dedicated schema validator for structural rules.',
    ],
    [
      'Why is a JavaScript object with single quotes or comments rejected?',
      'JSON is stricter than JavaScript literal syntax: keys and strings need double quotes, comments are not allowed and trailing commas are invalid. The validator enforces those standard JSON rules.',
    ],
    [
      'Where is the syntax error in invalid JSON?',
      'The page shows the browser parser’s error message instead of a summary, which usually includes the line and column position. Check that area for a missing quote, comma or bracket; if the same object key appears twice JSON keeps the last value and does not flag it.',
    ],
    [
      'Is JSON Validator private?',
      'Yes. Validation runs in your browser with JSON.parse and nothing is sent to a server.',
    ],
  ],
  'json-minifier': [
    [
      'Does JSON Minifier validate the input first?',
      'Yes. It parses the text before re-serialising it, so comments, trailing commas, single quotes or other syntax mistakes show an error instead of a minified result.',
    ],
    [
      'Will it change keys, numbers or values?',
      'It preserves values and key order as long as the data survives JSON.parse and stringify. Duplicate keys collapse to the last value, numbers beyond safe precision can lose digits, and nothing is compressed or encrypted; only formatting whitespace is removed.',
    ],
    [
      'Are spaces inside quoted strings removed?',
      'No. Whitespace inside strings is part of the data and is kept. Only indentation, line breaks and spacing between tokens are removed, producing a single-line compact value.',
    ],
    [
      'Can I minify JSON with single quotes or a trailing semicolon?',
      'No. The input must be strict valid JSON, so single-quoted keys and trailing semicolons cause an error. Fix the syntax or use the JSON Formatter to inspect it first.',
    ],
  ],
  'json-to-csv': [
    [
      'What JSON shape does JSON to CSV expect?',
      'Paste an array of plain objects or one plain object. Arrays of strings, numbers or arrays are rejected because there are no object keys to turn into column headers.',
    ],
    [
      'What happens when objects have different keys?',
      'The header is the union of all keys in first-seen order. A row missing a field gets an empty cell, and nested objects or arrays are serialised as JSON text inside the cell rather than flattened.',
    ],
    [
      'How are commas and quotes inside values handled?',
      'CSV fields are quoted according to standard rules so commas, quotes and line breaks stay inside their cells. The first row is the generated header.',
    ],
    [
      'Can I convert one object instead of an array?',
      'Yes. A single plain object produces one header row and one data row. Copy or download the CSV and open it in a spreadsheet.',
    ],
  ],
  'csv-to-json': [
    [
      'Which CSV cells become JSON numbers?',
      'Only cells that look like simple decimal numbers are converted to numbers. Leading-zero codes such as 007, dates, booleans and empty cells stay as strings so identifiers and formatting are not lost.',
    ],
    [
      'Why do I get a header or row-width error?',
      'The first row is treated as the header and must contain unique, non-empty column names. Every data row must have the same number of columns as the header, or the conversion stops with an error rather than guessing a fix.',
    ],
    [
      'Does CSV to JSON handle quoted commas and newlines?',
      'Yes. The parser understands quoted fields, escaped quotes, commas inside quotes and line breaks inside quoted cells. That makes spreadsheet exports safer to convert than a simple split on commas.',
    ],
    [
      'Is my spreadsheet data uploaded?',
      'No. CSV parsing and JSON output are generated in your browser; no row data leaves the page.',
    ],
  ],
  'base64-encoder': [
    [
      'Does the Base64 Encoder encrypt my text?',
      'No. It encodes UTF-8 text into standard Base64 characters, which is reversible by anyone. It is not encryption and gives no confidentiality.',
    ],
    [
      'What does the URL-safe option change?',
      'It replaces + with - and / with _, and removes trailing = padding so the output can be used in query strings and JWT-style segments without extra escaping. Standard Base64 is kept when the option is off.',
    ],
    [
      'Can I encode emojis and non-English text?',
      'Yes. The tool encodes the UTF-8 bytes of the text, so emoji, accents and non-Latin scripts survive the round trip. The result is longer than the text because Base64 expands the data by about a third.',
    ],
    [
      'Can I encode an image file here?',
      'No, this page takes text input only. Use Image to Base64 for image files; it reads the file locally and returns a Base64 string or data URL.',
    ],
  ],
  'base64-decoder': [
    [
      'Can this tool decode URL-safe Base64?',
      'Yes. It accepts - and _ characters, ignores whitespace and restores missing padding before decoding, so standard and URL-safe strings both work.',
    ],
    [
      'Why do I get an error for valid-looking Base64?',
      'The string may contain characters outside the Base64 alphabet or have invalid padding, or the decoded bytes may not be valid UTF-8 text. Base64 for images, PDFs and other binary files usually fails for the second reason; use Base64 to Image for image data.',
    ],
    [
      'Is Base64 decoding the same as decryption?',
      'No. There is no key or secret involved; decoding only reverses the character encoding. If the decoded text looks sensitive, handle it with the same care as the original.',
    ],
    [
      'Does my Base64 string leave my device?',
      'No. Decoding runs entirely in local browser memory and the input is not uploaded or stored.',
    ],
  ],
  'url-decoder': [
    [
      'When should I enable Treat + as a space?',
      'Enable it for values from application/x-www-form-urlencoded data, such as HTML form submissions, where spaces are encoded as plus signs. In ordinary URL paths and many APIs plus signs are literal plus signs, so leave it off unless you know the source uses form encoding.',
    ],
    [
      'Why does the URL Decoder show an error with a position?',
      'Every % must be followed by two hexadecimal digits. A stray % or truncated escape such as %2 makes decoding invalid, so the tool stops and reports the character position of the problem.',
    ],
    [
      'Does URL Decoder split a URL into query parameters?',
      'No. It decodes the whole pasted string, and escaped separators such as %2F become /. Use the URL Parser to break a URL into scheme, host, path and query parameters.',
    ],
    [
      'Can decoding create a link I should trust?',
      'No. Decoding is not sanitisation: dangerous characters, javascript: URLs or markup can appear after decoding. Treat decoded text as untrusted and check it before using it in a page or redirect.',
    ],
  ],
  'jwt-decoder': [
    [
      'Does the JWT Decoder verify the token signature?',
      'No. It Base64URL-decodes the header and payload so you can read the claims, and shows exp/iat as dates, but it does not check the signature, issuer, audience or trust. Use your server-side library with the key to verify a token before relying on it.',
    ],
    [
      'What do “Expired” and “Valid for” mean?',
      'When the payload has a numeric exp claim, the tool compares it with your device’s clock and labels the token as expired for some duration or valid for some duration. A token without exp shows no expiration claim; a valid duration says nothing about whether the signature or claims are trustworthy.',
    ],
    [
      'Does it support encrypted JWE tokens or arbitrary tokens?',
      'No. It expects compact header.payload or header.payload.signature segments whose header and payload are Base64URL-encoded JSON. Encrypted JWE tokens and malformed segments fail to decode, and missing iat shows Unknown.',
    ],
    [
      'Is it safe to paste a real production token?',
      'Decoding happens locally in your browser and nothing is uploaded by NOVA Tools, but a live token is a credential that grants access until it expires. Prefer a short-lived test token, and never share a decoded production token.',
    ],
  ],
  'html-entity-encoder': [
    [
      'Which characters does the HTML Entity Encoder escape?',
      'It replaces the five HTML-sensitive characters: & becomes &amp;, < becomes &lt;, > becomes &gt;, double quote becomes &quot; and apostrophe becomes &#039;. Letters, emoji and other symbols are left unchanged.',
    ],
    [
      'Why did &amp; become &amp;amp; after a second pass?',
      'Encoding is not idempotent: the ampersand in an existing entity is itself escaped. Encode plain text once, or decode first if you need to re-encode already-escaped content.',
    ],
    [
      'Can I use the output as a complete HTML sanitiser?',
      'No. It is an escaping helper for the five special characters, not an HTML parser or sanitiser. For user-authored HTML in a page, use a proper allow-list sanitiser or render it as text; attribute contexts also need correct quoting.',
    ],
    [
      'Does the encoder change non-English letters or emoji?',
      'No. Accented characters, non-Latin scripts and emoji are passed through as Unicode text. Encode them as numeric references separately if a target system requires ASCII-only output.',
    ],
  ],
  'html-entity-decoder': [
    [
      'Does the HTML Entity Decoder handle named and numeric entities?',
      'Yes. It parses the input as HTML, so named entities such as &amp; and &lt; and numeric references are decoded to their characters. Unknown or malformed entities are typically left as written.',
    ],
    [
      'Why did my HTML tags disappear from the output?',
      'The decoder uses the browser’s HTML parser and reads the resulting text content, so literal tags such as <b> are treated as markup and removed. Only escaped angle brackets such as &lt;b&gt; survive as literal text in the result.',
    ],
    [
      'Can I put the decoded output straight into a web page as HTML?',
      'No. The result is plain text, not sanitised HTML. If you insert it into a page, escape it again or sanitise it properly; decoding can reveal script tags or other active content that should not be trusted.',
    ],
    [
      'Is decoding performed locally?',
      'Yes. The markup is parsed in your browser with DOMParser and nothing is sent to a server or stored.',
    ],
  ],
  'random-string-generator': [
    [
      'Does Random String Generator use secure randomness?',
      'Yes. Characters are picked with the browser’s crypto.getRandomValues() random source and rejection sampling to avoid modulo bias, not with Math.random(). That makes the output suitable for tokens and test IDs, though for passwords the dedicated Password Generator is a better choice.',
    ],
    [
      'Why is a selected character type missing from my string?',
      'Each character is chosen independently at random from the combined pool, so a short string may happen to contain no symbols or no digits. The tool does not force at least one character from each selected set; generate again or lengthen the string if that matters.',
    ],
    [
      'How long can the generated string be?',
      'Use the length slider to choose from 8 to 128 characters. You can mix uppercase, lowercase, numbers and symbols; clearing all four sets shows an error because there is no character pool to draw from.',
    ],
    [
      'Can I include non-English characters?',
      'No. The pool uses the four ASCII character sets shown. For passphrases with words, use the Passphrase Generator; for a custom alphabet, a dedicated library is more flexible.',
    ],
  ],
  'user-agent-parser': [
    [
      'Does the User Agent Parser identify my device accurately?',
      'It classifies the user-agent string with a simple pattern parser and labels unknown or unusual browsers as unknown. User-agent strings are self-reported and can be spoofed, so treat the browser, OS and device fields as hints for debugging, not proof of identity.',
    ],
    [
      'Why do screen size, language and cores show my device when I paste another user-agent string?',
      'Only the user-agent string is parsed from your input. Platform, language, CPU cores, screen resolution, colour depth and online status are read from the browser you are using, and a source field tells you whether the UA string came from input or from this browser.',
    ],
    [
      'Is the environment report uploaded?',
      'No. The values are assembled from standard navigator and screen properties in your browser and are only shared if you copy the JSON yourself.',
    ],
    [
      'Can it detect bots or crawlers?',
      'It only shows the browser classification from its simple parser; it is not a bot-detection service and does not verify a claimed crawler. For real bot filtering, validate behaviour and known IP ranges on the server.',
    ],
  ],
  'html-formatter': [
    [
      'How does HTML Formatter indent nested tags?',
      'It uses a lightweight tokeniser to add two spaces per nesting level and puts each tag and text run on its own line, moving closing tags back one level. Void elements such as br, img, input and meta are kept on a single line without increasing indent.',
    ],
    [
      'Does it validate or repair broken HTML?',
      'No. It is a formatting pass, not an HTML validator or parser; mismatched or malformed tags can produce odd indentation. Use a validator if you need to check document structure.',
    ],
    [
      'Can it reformat script or style blocks?',
      'It does not understand the contents of script or style elements, so code containing < or > characters can confuse the tag tokeniser. Format those blocks with dedicated JS/CSS formatters or leave them out of the pass.',
    ],
    [
      'Is there a tab-width or attribute-wrap option?',
      'No. Indentation is fixed at two spaces, text nodes are trimmed and attributes are not wrapped or reordered. Paste your markup and copy the formatted result.',
    ],
  ],
  'css-formatter': [
    [
      'Can CSS Formatter beautify minified CSS?',
      'Yes. It adds a space before {, line breaks after {, ; and }, and indents declarations so compact or minified rules are easier to read. It is a punctuation-and-whitespace pass, not a full CSS parser.',
    ],
    [
      'Why might it alter strings or data URLs?',
      'Because it inserts spaces and line breaks around punctuation such as colons, commas, semicolons and braces without understanding quoted strings. A data URI or font name containing those characters can be split or changed; review the output before using it.',
    ],
    [
      'Does it validate CSS or add missing semicolons?',
      'No. It does not parse selector validity, check property names or fix errors. It only normalises spacing, and it has no indent-width or selector-line options.',
    ],
    [
      'Is my stylesheet kept private?',
      'Yes. Formatting happens in local browser memory and no CSS is uploaded or stored.',
    ],
  ],
  'sql-formatter': [
    [
      'Which SQL dialects does the formatter support?',
      'It is dialect-agnostic and uses a fixed keyword list, so it has no PostgreSQL, MySQL or SQL Server modes. Common clauses such as SELECT, FROM, WHERE, JOIN variants, GROUP BY and ORDER BY are uppercased and moved onto new lines.',
    ],
    [
      'Does the formatter check whether my query is valid SQL?',
      'No. It never parses SQL grammar, validates table or column names or connects to a database. It only applies keyword and newline substitutions, so syntax errors pass through unchanged.',
    ],
    [
      'Will formatting change text inside quotes or comments?',
      'Yes, potentially. Keyword matching is regex-based and does not skip string literals, comments or identifiers, so words such as FROM or ORDER inside quotes can be uppercased and line breaks added. Review the output and keep a copy of the original.',
    ],
    [
      'Is my query uploaded?',
      'No. The formatting runs in your browser tab and the query is not sent to a server.',
    ],
  ],
  'http-status-codes': [
    [
      'What is the difference between 401 and 403?',
      '401 Unauthorized means the request lacks valid authentication credentials; 403 Forbidden means the server understood the request but refuses to authorise it, even with valid credentials. The reference card summarises both so you can pick the right one.',
    ],
    [
      'When should I use 301 instead of 302?',
      'Use 301 Moved Permanently when a resource has a new permanent URL and you want clients and search engines to update, and 302 Found for a temporary redirect. For temporary redirects that preserve the HTTP method, 307 or 308 may be relevant in your server documentation.',
    ],
    [
      'Does the reference cover every HTTP status code?',
      'No. It includes 18 common codes with short plain-English descriptions, not the full IANA registry or vendor-specific codes, and the entries are not official RFC text. Click a card to copy its code and title.',
    ],
    [
      'Can I test a live URL with this tool?',
      'No. It is a static reference that runs no network requests and inspects no headers. Use your browser DevTools or a command-line client to test a real endpoint.',
    ],
  ],
  'code-playground': [
    [
      'Does the preview run automatically as I type?',
      'No. Select Run Preview to execute the current HTML, CSS and JavaScript, and Stop to end it. A preview that does not signal readiness within about eight seconds is stopped automatically.',
    ],
    [
      'Is preview JavaScript isolated from NOVA Tools?',
      'The preview runs in a sandboxed iframe with scripts allowed but without same-origin access, so your code cannot read NOVA Tools cookies or storage. It can still make network requests from your browser and use ordinary web APIs, so do not paste live secrets.',
    ],
    [
      'Can I use external libraries or a backend?',
      'There is no npm install, bundler, server runtime or multi-file project support. Each project is one HTML document with inline CSS and JavaScript, so Node packages and server code need another environment; browser APIs work as your browser allows.',
    ],
    [
      'What does Export .HTML download?',
      'It downloads one self-contained HTML file containing your markup, a style block and your script, without the console bridge used inside the preview. The Console tab keeps only the most recent 50 messages and logs clear when you stop or rerun the preview.',
    ],
  ],
  'file-inspector': [
    [
      'How much of the file is shown in the hex dump?',
      'The hex and ASCII view covers only the first 4,096 bytes of the file, shown as 16 bytes per row and 16 rows per page. Use the pager to step through that header area; the checksums, by contrast, cover the entire file.',
    ],
    [
      'Which checksums does File Inspector compute?',
      'It computes SHA-256, SHA-384 and SHA-1 over the whole file with Web Crypto and lets you copy each digest. SHA-1 is for legacy comparison only, and a matching hash confirms content identity, not that a file is safe.',
    ],
    [
      'Does File Inspector upload my file?',
      'No. The file is read into local browser memory; nothing is sent to a server. Very large files must be loaded for hashing and can take time or fail on low-memory devices.',
    ],
    [
      'Is the MIME type shown the file’s true format?',
      'The MIME type is a hint reported by the browser, usually from the file extension, not magic-byte detection. Check the hex dump header bytes if you need to confirm the real signature of a renamed or unusual file.',
    ],
  ],
  'css-minifier': [
    [
      'How much does CSS Minifier shrink a stylesheet?',
      'It removes comments and unnecessary whitespace, then reports how many characters were saved and the percentage reduction. Compacting with shorter whitespace helps transfer size, but it is a simple textual minifier rather than a full CSS optimiser.',
    ],
    [
      'Does CSS Minifier validate my CSS?',
      'No. It does not parse the stylesheet, check syntax or fix errors; malformed rules are passed through. Review the output and use a dedicated CSS linter before shipping production styles.',
    ],
    [
      'Will minification break strings or calc() expressions?',
      'Whitespace around operators can matter in some CSS values, so review calc() expressions, custom properties and quoted strings after minifying. A production build pipeline with a parser-aware minifier is safer for complex stylesheets.',
    ],
    [
      'Is my CSS uploaded?',
      'No. Minification is done locally in your browser and the stylesheet is not sent or stored.',
    ],
  ],
  'javascript-minifier': [
    [
      'Does JavaScript Minifier rename variables or optimise code?',
      'No. It is a basic comment and whitespace minifier that keeps identifiers and code structure intact. It does not perform dead-code elimination, tree shaking or variable mangling.',
    ],
    [
      'Why should I review the minified JavaScript before using it?',
      'The scanner preserves strings while stripping comments and whitespace, but regular-expression literals and some edge cases can confuse comment detection. Test the result; for production, a parser-based bundler like esbuild, terser or a framework build is more reliable.',
    ],
    [
      'Does it add source maps?',
      'No. The tool only returns compact code with a size-saved figure. Generate source maps from your build tool if you need to debug minified output.',
    ],
    [
      'Is my source code sent anywhere?',
      'No. Your code stays in the browser tab and is not uploaded.',
    ],
  ],
  'xml-formatter': [
    [
      'Does XML Formatter validate my document?',
      'Yes, it parses the input with the browser’s XML parser and reports an error for unclosed tags, bad quotes or stray characters. It checks well-formedness only, not XSD or schema validity.',
    ],
    [
      'Which indentation options are available?',
      'Choose 2 spaces or 4 spaces from the Indent menu, then press Format XML. Elements are nested by depth, empty elements are printed as self-closing tags, and comments are kept.',
    ],
    [
      'Is the XML declaration preserved in the output?',
      'The formatter walks elements, comments and text nodes, so the XML declaration or processing instructions at the top are not reproduced. Add the declaration back if your consumer requires it.',
    ],
    [
      'How is mixed text inside elements formatted?',
      'Text nodes are trimmed and placed on their own indented line, so inline mixed content can be split across lines. Review the output if whitespace inside text matters, and note that formatting happens locally in your browser.',
    ],
  ],
  'html-to-text': [
    [
      'How does HTML to Text break up blocks and lists?',
      'It parses the markup in the browser, turns <br> into a line break and adds a newline after p, div, li, tr and heading elements so blocks stay on separate lines. It trims the result and collapses runs of blank lines.',
    ],
    [
      'Are scripts or hidden elements executed or removed?',
      'Scripts are not executed, but this tool reads the document’s text content, so text inside script or style elements and visually hidden elements can still appear. Use HTML to Plain Text if you need a regex pass that strips script and style blocks.',
    ],
    [
      'Does it preserve table columns or formatting?',
      'It only inserts line breaks around table rows, not cells, so columns may run together as plain text. Bold, links and other inline styling are dropped to text only.',
    ],
    [
      'Is the HTML uploaded for conversion?',
      'No. Parsing happens locally with DOMParser and the extracted text is not sent to a server.',
    ],
  ],
  'csv-to-sql': [
    [
      'What SQL does CSV to SQL Insert generate?',
      'It writes one INSERT INTO table (columns) VALUES (...); statement per CSV data row. The first CSV row becomes the column list, and the table name and column names must be valid SQL identifiers using letters, digits and underscores.',
    ],
    [
      'How are empty, numeric and quoted CSV values written?',
      'Empty cells become NULL, simple integer or decimal values are written without quotes, and other text is single-quoted with embedded apostrophes doubled. CSV rows with a different column count from the header cause an error.',
    ],
    [
      'Does it create the table or handle SQL dialects?',
      'No. It produces INSERT statements only and does not generate CREATE TABLE, indexes or dialect-specific quoting. Check that the syntax matches your database before running it.',
    ],
    [
      'Is my CSV uploaded when generating SQL?',
      'No. Parsing and statement generation run in your browser and no data is sent to a server.',
    ],
  ],
  'json-to-sql': [
    [
      'How does JSON to SQL Insert choose columns?',
      'It expects a JSON array of objects and uses the union of all keys in first-seen order as the column list. A row missing a key gets NULL for that column, and keys and the table name must be valid SQL identifiers.',
    ],
    [
      'How are JSON types mapped to SQL literals?',
      'Null and missing values become NULL, finite numbers are written unquoted, booleans become TRUE or FALSE, and strings are single-quoted with quotes doubled. Nested objects and arrays are written as JSON text inside a quoted string.',
    ],
    [
      'Does it support nested arrays or generate a schema?',
      'Nested values are not flattened into extra tables or columns; they stay as serialised JSON strings. The tool outputs INSERT statements only, with no CREATE TABLE, indexes or dialect options.',
    ],
    [
      'Why might a key or table name be rejected?',
      'Identifiers must begin with a letter or underscore and contain only letters, digits and underscores. Spaces, dashes or other characters in JSON keys or the table name trigger an error instead of being silently rewritten.',
    ],
  ],
  'markdown-to-html': [
    [
      'Which Markdown features does the converter support?',
      'It handles ATX headings (# to ######), bold, italic, inline code, links, ordered and unordered lists, fenced code blocks and paragraphs. Single line breaks inside a paragraph become <br />, and blocks must be separated by a blank line.',
    ],
    [
      'Can I paste raw HTML inside my Markdown?',
      'Raw HTML is escaped and shown as literal text, not passed through as markup. That prevents unexpected tags but means you cannot embed HTML widgets directly; add them after conversion if you control the output.',
    ],
    [
      'Does it support tables, images or nested lists?',
      'No. Tables, images, blockquotes, footnotes, task lists and nested lists are not parsed, and a fenced code language hint is ignored. Use a full CommonMark implementation with extensions if you need those features.',
    ],
    [
      'How are ordered and unordered lists decided?',
      'A list block is treated as ordered if its first line starts with a number and a period, otherwise as unordered; the block is not split into mixed list types. For example, # Title followed by **bold** becomes heading and strong markup.',
    ],
  ],
  'html-to-markdown': [
    [
      'Which HTML elements turn into Markdown here?',
      'The converter handles h1–h6, paragraphs, br, strong/b, em/i, inline code, pre code blocks, links with a double-quoted href, and list items. Unknown tags are removed while their text content is kept.',
    ],
    [
      'Are ordered lists converted with numbers?',
      'No. Both ul and ol list items become dash bullets, so list numbering is not preserved. Tables, images, blockquotes and nested structures are also not converted to Markdown syntax; their text is flattened.',
    ],
    [
      'Why did spaces in my inline HTML collapse?',
      'Inline content is whitespace-collapsed to keep output tidy, and only basic HTML entities are decoded. Preformatted text is kept in a code fence, though tags inside pre are stripped.',
    ],
    [
      'Does HTML to Markdown send my HTML to a server?',
      'No. It uses a lightweight regex-based converter in local page memory, with no uploads or stored documents.'
    ],
  ],
  'csv-to-html-table': [
    [
      'What HTML structure does CSV to HTML Table produce?',
      'It returns a <table> element with a <thead> row of <th> cells from the first CSV row and a <tbody> of <td> cells from the remaining rows. Cells are HTML-escaped, and at least one data row plus matching column counts are required.',
    ],
    [
      'Can I add classes, captions or merged cells?',
      'No. The output is plain semantic table markup with no styling, class names, caption, scope attributes or rowspan/colspan support. Wrap or style it in your own page or stylesheet after copying.',
    ],
    [
      'Does it convert numbers or dates automatically?',
      'No. Every cell is emitted as text exactly as parsed, and leading zeros or date strings are preserved. The browser displays it as text rather than typed spreadsheet data.',
    ],
    [
      'How does CSV to HTML Table handle commas and quoted fields?',
      'The CSV parser understands quoted fields, commas and line breaks inside quotes, so those values stay in one cell and are escaped for the HTML table output. Processing happens locally in your browser.'
    ],
  ],
  'html-table-to-csv': [
    [
      'Does it read only the first table in the HTML?',
      'It scans every <tr> row it finds in the pasted HTML, so multiple tables are combined into one CSV rather than only the first table. Rows with no td or th cells are skipped.',
    ],
    [
      'How are merged cells and nested tags handled?',
      'The parser is regex-based and does not expand colspan or rowspan, so merged cells are not repeated across columns. Nested tags are stripped and basic entities decoded, while short rows are padded with empty cells to the widest row.',
    ],
    [
      'What if my table HTML has no <table> tag?',
      'The tool requires a <table> element somewhere in the input; otherwise it shows an error. A fragment with rows but no table wrapper is rejected.',
    ],
    [
      'Does HTML Table to CSV upload the pasted table?',
      'No. The extraction happens in local browser memory and no HTML or CSV data is transmitted.'
    ],
  ],
  'json-schema-generator': [
    [
      'Which JSON Schema version does it generate?',
      'It outputs a JSON Schema draft-07 document with the schema URL, top-level type and properties inferred from your sample. It does not generate later draft features such as prefixItems or unevaluatedProperties.',
    ],
    [
      'How are arrays and mixed item types handled?',
      'An array’s items schema is based on its first element only; later elements are not merged or compared. An empty array produces a bare array schema without items, so review the output if your sample is not representative.',
    ],
    [
      'Are all object keys marked as required?',
      'Yes, every key in each sampled object is listed in required, including nested objects. There is no optional-property inference, enum, format or additionalProperties rule; edit the generated schema to reflect optional or constrained fields.',
    ],
    [
      'What types can be inferred?',
      'It infers object, array, string, number, boolean and null. Integers are typed as number rather than integer, and dates remain strings; the schema is a starting point, not a full validator.',
    ],
  ],
  'json-to-typescript': [
    [
      'What TypeScript does JSON to TypeScript generate?',
      'Given a JSON sample and a root interface name, it writes export interface declarations for nested objects and the root, with primitive fields typed as string, number, boolean or null. Arrays become T[] based on the first element.',
    ],
    [
      'Does it create union types for mixed arrays or optional fields?',
      'No. Arrays use only the first item’s type, with no union of later types, and every property is required with no optional flags. Empty arrays become unknown[] and empty objects become Record<string, unknown>.',
    ],
    [
      'How are nested objects and unusual keys named?',
      'Each nested object becomes an interface named from the root plus the capitalised key path, and a top-level array or primitive produces a type alias instead of an interface. Keys that are not valid identifiers are quoted in the output.',
    ],
    [
      'Why is my root interface name rejected?',
      'The root name must start with a letter, underscore or dollar sign and contain only letters, digits, underscores or dollar signs. Enter a valid identifier and rerun; generation is local and nothing is uploaded.',
    ],
  ],
  'html-to-plain-text': [
    [
      'How does HTML to Plain Text remove markup?',
      'It strips script and style blocks, turns <br> into newlines, puts double newlines after closing block tags, turns <li> into a dash item, removes remaining tags and decodes a small set of named entities. It is a regex pass, not a DOM parser.',
    ],
    [
      'Which entities are decoded?',
      'Only &nbsp;, &lt;, &gt;, &quot;, &#39; and &amp; are decoded. Numeric entities such as &#169; and other named entities stay written as-is, so convert them separately if your text needs full entity support.',
    ],
    [
      'Can it handle malformed HTML or preserve tables?',
      'Malformed markup, attributes containing > and complex tables can fool the regex approach, and table cells are not separated into columns. Use HTML to Text with a real browser parser when structure matters.',
    ],
    [
      'Is my HTML sent to a server?',
      'No. Tag stripping and cleanup run locally in your browser; nothing is uploaded or stored.',
    ],
  ],
  'toml-formatter': [
    [
      'What TOML features does the formatter understand?',
      'It reads table headers, array tables, keys, dotted keys, strings, numbers, booleans, dates, arrays and inline tables, and normalises spacing around keys, values and headers. Comments are preserved in place.',
    ],
    [
      'Which errors does TOML Formatter report?',
      'It reports duplicate table or key definitions, unclosed strings or brackets, invalid table headers and unsupported values, with the line number so you can fix the source. It validates common TOML rather than guaranteeing every TOML 1.0 feature.',
    ],
    [
      'Does it convert TOML to JSON?',
      'No. It only formats and validates TOML text. Use a dedicated converter if you need a JSON representation, and note that this page is a formatter rather than a full TOML library.',
    ],
    [
      'Is my configuration file uploaded?',
      'No. Parsing and formatting run in your browser and the TOML content is not sent or stored.',
    ],
  ],
  'open-graph-preview': [
    [
      'Which fields are required to build Open Graph tags?',
      'Title, description, page URL and image URL are required, and both URLs must use http or https. Site name is optional, while type and Twitter card are chosen from preset menus.',
    ],
    [
      'Which meta tags does it generate?',
      'It generates og:title, og:description, og:type, og:url, og:image, optional og:site_name, plus twitter:card, twitter:title, twitter:description and twitter:image. Attribute values are HTML-escaped, and you copy the tags into your page’s head yourself.',
    ],
    [
      'Does the preview load my actual image?',
      'No. The card preview is a local mock-up with a placeholder image area; it does not fetch the image URL, check that it resolves or verify dimensions. Platforms may crop or ignore the image, so test with a real share debugger after publishing.',
    ],
    [
      'Does it test how a social platform will render my link?',
      'No. It only builds tags and a generic card layout with your text values. Different platforms apply their own caching and cropping rules, and this tool does not contact any social network.',
    ],
  ],
  'http-header-analyzer': [
    [
      'What does HTTP Header Analyzer check?',
      'It parses pasted response headers and reports findings for common security headers such as Strict-Transport-Security, Content-Security-Policy, X-Content-Type-Options, X-Frame-Options, Referrer-Policy and Permissions-Policy, plus cookie flags. Each finding is marked as OK, CHECK or MISSING.',
    ],
    [
      'Does it send a request to the URL or server?',
      'No. It only analyses the text you paste, so it never contacts the server and cannot see headers added or changed by a CDN or browser. Copy the response headers from DevTools or a command-line client for a real check.',
    ],
    [
      'Can I paste only header lines without the status line?',
      'Yes. The HTTP status line is optional; header lines use Name: value format, and continuation lines beginning with whitespace are folded into the previous header. Duplicate header names are comma-joined, while unparseable lines are listed with their line numbers.',
    ],
    [
      'Do the findings guarantee my site is secure?',
      'No. It is a static checklist of common headers and cookie attributes, not a penetration test or standards-compliant evaluator. Use the results as prompts to review your actual server and application configuration.',
    ],
  ],
});
