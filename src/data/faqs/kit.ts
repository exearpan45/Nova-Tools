import { defineFaqs } from './defineFaqs';

export const KIT_FAQS = defineFaqs({
  'remove-line-breaks': [
    [
      'What happens to blank lines and extra spaces?',
      'Each line is trimmed and empty or whitespace-only lines are dropped, then the remaining non-empty lines are joined with your chosen separator. Spaces inside a line are left as they are, so double spaces within a line are not collapsed.',
    ],
    [
      'Which separators can I join lines with?',
      'Choose a space, nothing, or a comma followed by a space. Joining with nothing is useful for stitching broken words, while a space works for turning wrapped paragraphs into one block.',
    ],
    [
      'Does it remove line breaks inside paragraphs without merging words?',
      'It always joins with the separator you pick and does not inspect hyphenation or sentence endings, so hyphenated line breaks become “word- word” with a space unless you choose nothing. Review the joined text for those edge cases.',
    ],
    [
      'Is my text stored after joining?',
      'No. The lines are processed in local browser memory and the text is not uploaded or saved.',
    ],
  ],
  'reverse-lines': [
    [
      'How are blank lines handled when reversing?',
      'The text is split on line breaks and every line, including blank ones, is kept in the list before the order is reversed. Trailing newlines can therefore appear as blank lines near the top of the result.',
    ],
    [
      'Does Reverse Lines change the words inside each line?',
      'No. It only flips the order of whole lines; characters and spacing within each line stay exactly as entered. To reverse characters inside words, use a different tool.',
    ],
    [
      'Does it work with Windows-style line endings?',
      'Windows CRLF and old Mac CR line endings are normalised to newlines before splitting, so pasted lists from different systems reverse cleanly.',
    ],
    [
      'Can I reverse a numbered list and keep the numbers?',
      'Yes, but the numbers are part of each line and stay attached as text, so a list numbered 1, 2, 3 will show 3, 2, 1 in the output. Remove or regenerate numbering afterward if you need ascending order.',
    ],
  ],
  'sort-lines-by-length': [
    [
      'How are line lengths compared?',
      'Each line is measured after trimming leading and trailing whitespace, and lines are sorted from shortest to longest (or reversed for longest first). JavaScript’s stable sort keeps the original relative order when trimmed lengths tie.',
    ],
    [
      'How does Remove duplicate lines decide what is a duplicate?',
      'Duplicates are matched on the exact line text before sorting, case-sensitively, so “Apple” and “apple” are both kept and the first occurrence wins. Empty lines are dropped, and the order of equal-length unique lines is otherwise preserved.',
    ],
    [
      'Does “Shortest first” mean ascending by length?',
      'Yes. Choose Shortest first for a, bb, ccc and Longest first for ccc, bb, a. The direction menu simply reverses the ascending sorted list.',
    ],
    [
      'Does Sort Lines by Length upload the lines I paste?',
      'No. Sorting happens in the browser and the list stays on your device.'
    ],
  ],
  'extract-numbers': [
    [
      'Does Extract Numbers find negative numbers?',
      'No. The pattern matches digits, comma-grouped numbers and decimals, but does not include a leading minus sign, so text like -300 is extracted as 300. Add the sign back yourself if you need negative values.',
    ],
    [
      'How are numbers formatted and how is the sum calculated?',
      'Comma thousands separators are removed before each match becomes a number, and decimals are preserved. The output lists the values, their count and their sum to up to six decimal places; when Keep unique values only is on, duplicates are removed before the sum, so the sum covers unique values only.',
    ],
    [
      'Will dates or version numbers be extracted?',
      'Numbers embedded in dates, times, version strings and identifiers are all matched separately, so 2026-01-05 produces 2026, 01 and 05. Review the output if you only wanted standalone quantities.',
    ],
    [
      'Can I choose how the values are separated?',
      'Yes. Pick new line, comma or space as the separator between extracted values. If no numbers are found, the tool reports an error instead of a list.',
    ],
  ],
  'extract-hashtags': [
    [
      'How does Extract Hashtags handle uppercase and duplicate tags?',
      'Tags are matched with a leading # followed by Unicode letters, digits or underscores, then lowercased. The output keeps one copy of each unique tag, so #NOVA and #nova count once, and reports how many unique tags were found.',
    ],
    [
      'Are hashtags without letters or with punctuation handled?',
      'Only # plus letters, digits or underscores is matched. A hash followed by punctuation or emoji is ignored, and the match stops at the first punctuation mark. Plain hash symbols used as numbers are not treated as hashtags unless digits follow.',
    ],
    [
      'Why did my URL fragment appear as a hashtag?',
      'A URL fragment such as #section also fits the hashtag pattern, because the tool has no way to tell it from a caption tag. Remove URLs first if you only want social hashtags.',
    ],
    [
      'Is my caption uploaded?',
      'No. Hashtags are extracted locally in your browser and nothing is sent to a server.',
    ],
  ],
  'duplicate-word-remover': [
    [
      'Which repeated words does Duplicate Word Remover collapse?',
      'It collapses a word that appears directly after itself when separated only by whitespace, comparing case-insensitively. “This is is a test test” becomes “This is a test”, keeping the first spelling and reporting how many repeats were removed.',
    ],
    [
      'Does it remove repeated words that are not next to each other?',
      'No. It only targets adjacent duplicates such as “the the”. Intentional repetition across a sentence or paragraph is left untouched, and words are matched as whole words so “is” inside “this” is not affected.',
    ],
    [
      'Does it work across line breaks or with apostrophes?',
      'Whitespace between repeats includes spaces, tabs and newlines, so a word repeated across a line break is also collapsed. Apostrophes inside words such as don’t are part of the word token and are compared as such.',
    ],
    [
      'Is the cleaned text private?',
      'Yes. Cleaning runs in local browser memory and the input is not stored or uploaded.',
    ],
  ],
  'vowel-consonant-counter': [
    [
      'What does Vowel and Consonant Counter report?',
      'It counts vowels (A, E, I, O, U, with a separate count for each), consonants, digits, whitespace characters and other characters. Case is ignored, so uppercase vowels are included.',
    ],
    [
      'How are accented letters such as é or ü counted?',
      'Only the plain ASCII vowels a, e, i, o, u and letters a–z are classified as vowels or consonants. Accented letters and non-Latin characters fall into the Other characters category.',
    ],
    [
      'Does the counter include spaces and punctuation?',
      'Yes. Spaces, tabs and newlines are counted as whitespace, digits are counted separately, and punctuation such as commas and apostrophes appears under Other characters. The totals therefore cover the whole text.',
    ],
    [
      'Is the text kept on my device?',
      'Yes. The counts update locally as you type and no text is uploaded.',
    ],
  ],
  'palindrome-checker': [
    [
      'Which characters are ignored when checking a palindrome?',
      'Spaces, punctuation and symbols are removed, and the remaining Unicode letters and numbers are lowercased before comparing forward and reversed order. Accented letters are kept as they are, so “Never odd or even” is a palindrome.',
    ],
    [
      'Why does the tool show normalised and reversed text?',
      'The normalised line is what is actually compared, and the reversed line makes it easy to see why a phrase passes or fails. The character count is the length of that normalised string, not the original typed text.',
    ],
    [
      'What happens if I enter only punctuation or nothing?',
      'The checker needs at least one letter or number after normalisation; otherwise it shows an error instead of calling empty text a palindrome.',
    ],
    [
      'Does it determine whether words are real or meaningful?',
      'No. It is a character-order check only and has no dictionary. That is why phrases like “Never odd or even” pass even though the characters are not a single word.',
    ],
  ],
  'leetspeak-converter': [
    [
      'What is the difference between Basic and Full leetspeak?',
      'Basic maps a→4, e→3, i→1, o→0, s→5 and t→7. Full adds b→8, g→6, l→1 and z→2, so more letters turn into digits. The conversion applies to both uppercase and lowercase input by lowercasing before mapping.',
    ],
    [
      'Can Leetspeak Converter translate leetspeak back to text?',
      'Yes. Choose the direction “Leetspeak to text” and the same symbol map is reversed. Because 1 maps to i before l in Full mode, a 1 always decodes to i, and characters not in the map are left unchanged; original capitalisation is not restored.',
    ],
    [
      'Why do some letters stay as letters?',
      'Letters not in the chosen map (such as c, d, f or n) have no leetspeak substitute in this fixed table, so they pass through unchanged. There are also no multi-character substitutions.',
    ],
    [
      'Is the conversion done locally?',
      'Yes. The substitution runs in your browser and no text is uploaded or stored.',
    ],
  ],
  'nato-alphabet-converter': [
    [
      'Does the NATO converter spell every letter and digit?',
      'Yes. A–Z become standard NATO code words (Alfa through Zulu) and 0–9 become Zero through Nine, in uppercase-to-code matching. Whitespace is ignored between tokens.',
    ],
    [
      'What happens to punctuation and symbols?',
      'Characters that are neither letters, digits nor whitespace are passed through as separate tokens in the output, so punctuation appears rather than being dropped or given a spoken name.',
    ],
    [
      'Why does the output say “Alfa” and “Juliett”?',
      'Those are the official ICAO/NATO spellings used to avoid confusion in radio traffic. The converter follows the standard list, including X-ray with its hyphen.',
    ],
    [
      'Is the spelling uploaded anywhere?',
      'No. Conversion happens locally in your browser and the input is not stored.',
    ],
  ],
  'tabs-to-spaces': [
    [
      'How many spaces replace each tab?',
      'You choose a width from 1 to 8, with 4 as the default, and every tab character becomes exactly that many spaces. Widths above the limit are rejected by the number input.',
    ],
    [
      'Does it align to tab stops?',
      'No. Each tab is replaced by a fixed run of spaces regardless of the column it starts at, so mixed text before a tab may not align exactly as it did in an editor with tab stops.',
    ],
    [
      'Does it convert spaces back to tabs?',
      'No, conversion is one-way from tabs to spaces. It also leaves existing spaces, line endings and other characters untouched.',
    ],
    [
      'Is my code uploaded?',
      'No. The replacement runs in your browser and the text is not sent to a server.',
    ],
  ],
  'text-to-json-array': [
    [
      'How are lines converted into the JSON array?',
      'Each line is trimmed, blank lines are skipped, and the remaining lines become string elements in a pretty-printed JSON array with two-space indentation. All entries are strings, so numbers and booleans stay as text.',
    ],
    [
      'Which JSON characters are escaped?',
      'The array is built with JSON.stringify, so quotes, backslashes, tabs and control characters inside lines are escaped correctly. You do not need to add quotes around lines yourself.',
    ],
    [
      'What if I paste an empty textarea?',
      'With no non-empty lines the tool shows an error asking for at least one line, rather than returning an empty array.',
    ],
    [
      'Can I use the result as configuration?',
      'Yes. Copy the JSON array into your config or script; the conversion happens locally and nothing is uploaded.',
    ],
  ],
  'emoji-remover': [
    [
      'Which characters does Emoji Remover strip?',
      'It removes Unicode pictographic emoji, regional indicator flags, variation selectors and zero-width joiners used to build emoji sequences. Ordinary letters, digits, punctuation and non-emoji symbols remain.',
    ],
    [
      'What does Tidy leftover spaces do?',
      'When enabled, multiple spaces or tabs left behind by removed emoji are collapsed to one space and trailing spaces are trimmed from each line. It does not add or remove line breaks or punctuation.',
    ],
    [
      'Will it remove text emoticons such as :) or (y)?',
      'No. Emoji removal is based on Unicode emoji properties, not punctuation patterns, so ASCII emoticons and kaomoji built from ordinary characters stay in the text.',
    ],
    [
      'Is the text stored anywhere?',
      'No. Emoji filtering and cleanup run in local browser memory and nothing is uploaded.',
    ],
  ],
  'camel-case-converter': [
    [
      'How does Camel Case Converter split words?',
      'It splits on spaces, underscores, dashes and other non-alphanumeric separators, and also at lower-to-upper and acronym-to-word boundaries in existing camelCase or PascalCase input. “user profile name” becomes userProfileName.',
    ],
    [
      'Are accented or non-Latin characters supported?',
      'No. Words are built from ASCII letters and digits only, so accented letters and non-Latin scripts are discarded as separators rather than transliterated. Use ASCII input for predictable identifiers.',
    ],
    [
      'How are numbers and capital letters treated?',
      'Digits stay attached to their words, and the first word is lowercased while each later word has only its first letter capitalised. Acronyms are normalised this way too, so “API base URL” becomes apiBaseUrl.',
    ],
    [
      'Is the converted name stored anywhere?',
      'No. Conversion happens in local browser memory and the input is not uploaded.',
    ],
  ],
  'snake-case-converter': [
    [
      'How does Snake Case Converter handle existing camelCase?',
      'It splits camelCase and acronym boundaries before lowercasing, so “userProfileName” and “User Profile Name” both become user_profile_name. Spaces, dashes and punctuation act as word separators.',
    ],
    [
      'Does it support Unicode letters or accented names?',
      'No. Only ASCII letters and digits survive in the output; other characters are treated as separators and removed. Transliterate names first if you need Unicode-safe identifiers.',
    ],
    [
      'Can I control capitalisation or leading underscores?',
      'No. The output is always lowercase words joined by single underscores, with no options for uppercase, trailing underscore or prefix characters.',
    ],
    [
      'Is conversion private?',
      'Yes. It runs in your browser and nothing is uploaded or stored.',
    ],
  ],
  'kebab-case-converter': [
    [
      'Where is kebab-case useful?',
      'Kebab-case joins lowercase words with hyphens and is commonly used for URL slugs, CSS class names and HTML attributes. “Main Card Title” becomes main-card-title with no spaces or capitals.',
    ],
    [
      'How are punctuation and repeated separators treated?',
      'Runs of spaces, dashes, underscores and punctuation are collapsed into a single hyphen, so you never get double hyphens from separators. Leading and trailing separators are trimmed.',
    ],
    [
      'Does it remove accents or handle non-English words?',
      'Accented and non-Latin characters are removed, not converted to ASCII equivalents, so paste a transliterated version if you need slugs from such text.',
    ],
    [
      'Does it check that the slug is unique?',
      'No. It only formats the name you give it; it does not know your site’s routes or check for duplicate slugs. The conversion runs locally with no upload.',
    ],
  ],
  'pascal-case-converter': [
    [
      'How does Pascal Case Converter capitalise each word?',
      'It lowercases each word and then capitalises its first letter, joining the words without spaces. “user profile card” becomes UserProfileCard, the usual style for classes and React components.',
    ],
    [
      'How are existing acronyms such as API handled?',
      'Word boundaries are split before acronyms are normalised, so “API base URL” becomes ApiBaseUrl rather than APIBaseURL. Edit the output if your code style requires preserved all-caps acronyms.',
    ],
    [
      'Which characters can be in the input?',
      'ASCII letters, digits and any separators are accepted, with separators discarded and digits kept with their words. Accented and non-Latin characters are removed rather than transliterated.',
    ],
    [
      'Does Pascal Case Converter keep my input on my device?',
      'Yes. The conversion is local in your browser and nothing is sent to a server or saved.'
    ],
  ],
  'constant-case-converter': [
    [
      'What is CONSTANT_CASE used for?',
      'CONSTANT_CASE uses uppercase words joined by underscores, the common convention for environment variable keys and constants. “api base url” becomes API_BASE_URL.',
    ],
    [
      'Does the converter validate environment variable names?',
      'No. It only formats the name; it does not check your operating system’s rules, reserved names or whether the variable already exists. Leading digits remain if present in the input.',
    ],
    [
      'How does it split words that are already camelCase or kebab-case?',
      'Spaces, underscores, hyphens and case transitions are used as boundaries, then every word is uppercased and joined with one underscore. Punctuation and non-ASCII characters are dropped.',
    ],
    [
      'Does the text leave my device?',
      'No. Formatting happens in local browser memory with no upload or storage.',
    ],
  ],
  'html-minifier': [
    [
      'Which HTML blocks are protected from minification?',
      'Content inside pre, textarea, script and style elements is left unchanged so spacing and code stay intact. Outside those blocks, comments are removed, whitespace runs collapse to one space and spaces between tags are removed.',
    ],
    [
      'Does HTML Minifier shorten attributes or remove quotes?',
      'No. It only removes comments and whitespace; attribute names, values, quotes and tag structure stay as written. It is a whitespace minifier, not a full optimiser.',
    ],
    [
      'How is the saved-character figure calculated?',
      'After minifying, it compares the new length with the original and reports characters saved and the percentage reduction. Conditional comments containing square brackets are not matched by the comment removal pattern and may remain.',
    ],
    [
      'Can it break HTML if I have unusual markup?',
      'Inline elements separated by meaningful spaces can lose that spacing because whitespace between tags is removed. Check inline links, buttons and text spacing in a browser, and note the markup is processed locally.',
    ],
  ],
  'xml-to-json': [
    [
      'How are XML attributes and text represented in the JSON?',
      'Attributes become keys prefixed with @, and text content becomes a string when an element has no attributes or children. If an element has both attributes or children and text, that text is stored under #text, and repeated child element names become arrays.',
    ],
    [
      'Are numbers and booleans converted to JSON types?',
      'No. Element text and attribute values remain strings, so “42” and “true” stay quoted text. Convert fields in your code after parsing if you need typed values.',
    ],
    [
      'Which XML features does it support?',
      'It uses a strict built-in parser with line-numbered errors for malformed tags, unclosed comments and unknown entities. It handles XML declarations, comments, CDATA and the five predefined entities plus numeric references; comments are not included in the JSON output.',
    ],
    [
      'Is my XML uploaded?',
      'No. Parsing and conversion happen in local browser memory.',
    ],
  ],
  'json-to-xml': [
    [
      'What JSON shape can be converted to XML?',
      'The top level must be a JSON object, placed inside the root element name you provide. An array cannot be the top level; wrap it in an object such as {"items": [...]} so the array gets an element name.',
    ],
    [
      'How are arrays and attributes written in XML?',
      'Each array item repeats the same element tag, and an empty array produces one self-closing element. Inside an object, keys beginning with @ become attributes on that element and all other keys become child elements.',
    ],
    [
      'Are element names changed if my keys contain spaces or symbols?',
      'Yes. Keys are sanitised into XML-safe names by replacing unsupported characters with underscores and prefixing an underscore if the name does not start with a letter or underscore. The root name is validated instead and must be a valid XML name.',
    ],
    [
      'Does it validate against an XSD schema?',
      'No. It builds well-formed XML with an XML declaration and escapes &, < and > in text and quotes in attributes, but it does not check business rules or a schema. Conversion is local and nothing is uploaded.',
    ],
  ],
  'json-escape-unescape': [
    [
      'Why does the escaped output include outer double quotes?',
      'It runs JSON.stringify on the string, so the result is a complete JSON string literal with surrounding double quotes and escaped characters inside. Paste that literal into a JSON file or API payload directly.',
    ],
    [
      'How do I unescape text back to normal?',
      'Choose Unescape JSON string. It accepts either a quoted JSON string literal or raw escaped content, wraps the latter in quotes, parses it and returns the plain text; invalid escapes or a non-string result show an error.',
    ],
    [
      'Does unescaping evaluate code or decode HTML entities?',
      'No. It only uses JSON.parse to resolve JSON escapes such as \" and \n; it does not evaluate JavaScript or decode HTML entities like &amp;. Those need a separate decoder.',
    ],
    [
      'Is my text sent anywhere while escaping JSON?',
      'No. Escape and unescape operations run locally in the tab, and nothing is transmitted or stored.'
    ],
  ],
  'query-string-to-json': [
    [
      'How are repeated query parameters represented?',
      'Keys that appear more than once are grouped into an array in order, while single keys map to a single string. For example ?tag=free&tag=new becomes { "tag": ["free", "new"] }.',
    ],
    [
      'Are percent escapes and plus signs decoded?',
      'Yes. URLSearchParams handles percent-decoding and treats + as a space, so q=nova+tools and q=nova%20tools both become “nova tools”. Every value stays a string, with no number or boolean conversion.',
    ],
    [
      'Can I paste a full URL instead of just the query?',
      'Yes. If the input contains ?, only the part after the first question mark is parsed. Be aware that a #fragment after the query is not stripped by this step, so remove fragments first if present.',
    ],
    [
      'What if there are no parameters?',
      'Empty input or a query with no key-value pairs shows an error. Nested bracket syntax such as a[b]=1 is not expanded into nested objects; it stays a flat key.',
    ],
  ],
  'json-to-query-string': [
    [
      'Which JSON values can I turn into a query string?',
      'Use a JSON object at the top level. String, number and boolean values become text parameters, arrays repeat the key once per item, and null becomes an empty value; nested objects or array items that are objects are serialised as JSON text.',
    ],
    [
      'How are spaces and special characters encoded?',
      'The tool uses URLSearchParams, so spaces become + signs and characters are percent-encoded as needed for a URL query string. If you need %20 for spaces, replace + signs after copying.',
    ],
    [
      'Why does the Full URL show example.com?',
      'The page does not know your site’s address, so it prefixes the generated query with a placeholder https://example.com/ for illustration. Replace the domain with your own before using the link.',
    ],
    [
      'Does it handle nested query structures?',
      'No nested bracket encoding is generated; nested values are JSON-stringified into a single parameter value. The conversion runs locally and nothing is uploaded.',
    ],
  ],
  'cron-expression-helper': [
    [
      'Which cron syntax does Cron Expression Helper accept?',
      'It accepts standard five-field expressions (minute, hour, day of month, month, day of week) with *, lists, ranges and steps, plus three-letter month names JAN–DEC and weekday names SUN–SAT. Seconds, years, @reboot shortcuts and L/W/# modifiers are not supported.',
    ],
    [
      'How are the next run times chosen?',
      'The helper searches minute by minute from the next minute onward in your browser’s local time zone and lists up to five matching runs, stopping after a two-year search window if none are found. It does not change any server schedule.',
    ],
    [
      'How are day-of-month and day-of-week combined?',
      'When both fields are restricted, a date matches if either the day-of-month or the day-of-week matches, following traditional cron behaviour. If both are *, every day is allowed.',
    ],
    [
      'Why does my expression show a range error?',
      'Values must fall in each field’s normal range (minutes 0–59, hours 0–23, day 1–31, month 1–12, weekday 0–7) and step values must be whole numbers of 1 or more. Day 7 is treated as Sunday, and an out-of-range value or reversed range stops the parse with an error.',
    ],
  ],
  'css-specificity-calculator': [
    [
      'How does CSS Specificity Calculator score a selector?',
      'It counts IDs, then classes, attributes and pseudo-classes, then elements and pseudo-elements, showing the tuple (ids, classes, elements) plus a rough numeric score of ids × 100 + classes × 10 + elements. The numeric score is a convenience and assumes each column has fewer than ten items.',
    ],
    [
      'How is :not() handled?',
      'The selector inside :not() contributes to the score as if it were written separately, matching CSS specificity rules. Pseudo-elements count in the elements column and other pseudo-classes count with classes.',
    ],
    [
      'Does the score include inline styles or !important?',
      'No. Both are outside this (a, b, c) model and the page notes that inline styles and !important are not included. When those are present in real CSS they override selector specificity.',
    ],
    [
      'Can I paste a comma-separated selector list?',
      'Enter one selector per line. A comma-separated list on one line is not split into separate selectors and its parts are counted together, so split lists onto separate lines for accurate comparisons.',
    ],
  ],
  'mime-type-lookup': [
    [
      'Is MIME Type Lookup a complete registry?',
      'No. It searches a built-in reference table of common document, image, audio, video, font and archive types, and reports when no match is found. It is a quick lookup, not the full IANA registry.',
    ],
    [
      'How does it match partial queries?',
      'The query is lowercased and a leading dot is removed, then rows match an exact extension or MIME value, an extension starting with the query, or a MIME type containing it. Short queries such as “web” can therefore return several image and video types.',
    ],
    [
      'Does it inspect my file to find its MIME type?',
      'No. It only matches the text you type against the table; it does not read a file’s bytes or extension. Servers and browsers may also use different types, so treat the result as reference only.',
    ],
    [
      'Is the lookup local?',
      'Yes. Searching the table happens in your browser and nothing is sent to a server.',
    ],
  ],
  'regex-escape': [
    [
      'Which characters does Regex Escape protect?',
      'It puts a backslash before standard regular-expression metacharacters: . * + ? ^ $ { } ( ) | [ ] and the backslash itself. Ordinary letters, digits, spaces and most punctuation are left unchanged.',
    ],
    [
      'Does it add regex delimiters or flags?',
      'No. It returns only the escaped pattern body, without surrounding slashes or flags. Add those yourself for the language or function you use, such as new RegExp(escaped, "g") in JavaScript.',
    ],
    [
      'Is the escaped output guaranteed to match the original text?',
      'Yes for standard regex syntax: escaping every metacharacter makes the pattern match the literal input. It does not test the pattern or guarantee compatibility with non-JavaScript regex dialects that treat different characters specially.',
    ],
    [
      'Is my literal text uploaded?',
      'No. Escaping happens locally in your browser and no text or pattern is sent to a server.',
    ],
  ],
  'json-to-markdown-table': [
    [
      'What JSON input does JSON to Markdown Table accept?',
      'Paste a JSON array of objects, or a single object. Each object becomes a row, and the header is the union of all keys in first-seen order; empty arrays, arrays without keys and non-object items show an error.',
    ],
    [
      'How are missing fields and special characters handled?',
      'A missing key becomes an empty cell, and pipe characters in values are escaped so they do not break the table structure. Nested objects or arrays are not flattened into separate columns; they appear as serialised text in their cell.',
    ],
    [
      'Can I choose column order or alignment?',
      'No. Columns follow key order and every body row is generated the same way without alignment markers, captions or a title. Edit the Markdown afterward if you need different presentation.',
    ],
    [
      'Does JSON to Markdown Table upload my data to build the grid?',
      'No. The table is built in local browser memory and nothing is uploaded.'
    ],
  ],
  'wcag-contrast-checker': [
    [
      'What formula turns the two HEX colours into a contrast ratio?',
      'It converts both HEX colours to sRGB, computes WCAG relative luminance for each, and returns (lighter + 0.05) ÷ (darker + 0.05). The result is shown to two decimals and checked against 4.5:1 and 3:1 for AA and 7:1 and 4.5:1 for AAA.'
    ],
    [
      'Which WCAG levels does the report cover?',
      'It reports AA normal text (4.5:1), AA large text (3:1), AAA normal text (7:1) and AAA large text (4.5:1) as Pass or Fail. It does not check non-text contrast for UI components, focus indicators or graphics.',
    ],
    [
      'Does passing this check make my page accessible?',
      'No. Colour contrast is one requirement among many, and large-text sizes also depend on font weight and size. Use the results as a quick check and test the whole interface with accessibility tools and real users.',
    ],
    [
      'Can I enter colours with transparency?',
      'No. Both inputs are opaque HEX colours; alpha transparency and compositing over a background are not supported. Choose the final blended colour before checking contrast.',
    ],
  ],
  'seo-meta-length-checker': [
    [
      'What limits does SEO Meta Length Checker use?',
      'It counts characters in the title and meta description and compares them with 60 and 160 characters. Empty fields show Empty, lengths above 90% of the limit show Near limit, and values over the limit show Too long.',
    ],
    [
      'Are the 60 and 160 character limits fixed rules?',
      'No. They are practical guidelines; search engines may truncate or rewrite titles and descriptions based on pixel width and context. Lengths are counted in characters, not pixels, so wide letters can still be cut off.',
    ],
    [
      'Does the checker rewrite or improve my copy?',
      'No. It only counts and labels the lengths after trimming leading and trailing whitespace. It does not score keyword use, readability or duplicate titles across pages.',
    ],
    [
      'Is my title and description saved?',
      'No. Counting happens in local browser memory and your copy is not uploaded or stored.',
    ],
  ],
  'heading-structure-checker': [
    [
      'What does Heading Structure Checker list?',
      'It parses the pasted HTML with DOMParser, lists every h1–h6 heading in document order with indentation to show nesting, and counts how many headings of each level appear.',
    ],
    [
      'Which heading problems does it warn about?',
      'It warns when a heading level jumps by more than one (for example H1 to H3), when there is no H1, and when there is more than one H1. It describes the detected structure but does not judge whether heading wording is good for SEO.',
    ],
    [
      'Does it run scripts in the pasted HTML?',
      'No. The markup is parsed into an inert document, so scripts are not executed and styles do not affect the outline. Only actual heading elements present in the HTML are reported.',
    ],
    [
      'Can I paste just a fragment instead of a full page?',
      'Yes. A fragment containing headings is parsed and checked normally. Because the fragment has no surrounding page context, headings generated by JavaScript at runtime will not appear unless they are in the pasted markup.',
    ],
  ],
  'hreflang-generator': [
    [
      'What tags does Hreflang Generator create?',
      'It creates one <link rel="alternate" hreflang="…" href="…" /> tag per language code, and optionally an x-default tag pointing to the original page URL. All tags are plain HTML for your page head.',
    ],
    [
      'How does the Add /{language} option change URLs?',
      'When enabled, each language URL is the base page URL with /{code} appended to its path, such as /page/en or /page/en-GB. When disabled, every tag points at the same base URL, which is rarely what you want unless your server handles language negotiation.',
    ],
    [
      'Which language code formats are accepted?',
      'Codes must be a two- or three-letter language tag such as en, hi or fr, optionally followed by a hyphen and a two-letter region such as en-GB. Multiple codes are comma-separated; other formats trigger an error.',
    ],
    [
      'Does it verify that the translated pages exist or are reciprocal?',
      'No. It only formats tags from your inputs. Each language version should include matching alternate tags pointing back to every other version, and search engines expect valid, indexable target URLs; check those details separately.',
    ],
  ],
  'svg-to-data-uri': [
    [
      'What format is the generated SVG data URI in?',
      'It outputs a URL-encoded data URI starting with data:image/svg+xml, followed by the encoded SVG markup. It does not use Base64, and it reports the URI length in characters.',
    ],
    [
      'How is the SVG compacted before encoding?',
      'Whitespace between tags is removed and runs of spaces inside the markup are collapsed to a single space, then the whole string is percent-encoded with encodeURIComponent. It does not optimise path data, remove attributes or shorten IDs.',
    ],
    [
      'Why does the tool reject my markup?',
      'The input must start with an <svg tag after trimming whitespace. HTML wrappers, XML declarations before the SVG or fragments without the svg root element fail the check.',
    ],
    [
      'Can I paste the data URI directly into CSS?',
      'Yes, the percent-encoded URI is designed for CSS url("...") values, for example as a background-image. Review special characters and test it in your target browsers, and keep in mind the SVG is processed locally.',
    ],
  ],
  'base32-encoder': [
    [
      'Which Base32 variant does the encoder use?',
      'It uses standard RFC 4648 Base32 with the uppercase alphabet A–Z and digits 2–7, padded with = to a multiple of eight characters. Base32hex, Crockford and z-base-32 variants are not supported.',
    ],
    [
      'Does it support Unicode text and emoji?',
      'Yes. Input is converted to UTF-8 bytes first, so accents, non-Latin scripts and emoji are encoded correctly. Base32 output is longer than Base64 because it carries five bits per character.',
    ],
    [
      'Can I use Base32 to protect secrets?',
      'No. Base32 is reversible encoding, not encryption; anyone who sees the string can decode it without a key. It is useful where a case-insensitive alphabet without ambiguous characters is needed, such as recovery codes.',
    ],
    [
      'Does Base32 Encoder keep my input in the browser?',
      'Yes. Encoding happens in local browser memory and nothing is transmitted or stored.'
    ],
  ],
  'base32-decoder': [
    [
      'Does Base32 Decoder accept lowercase and spaces?',
      'Yes. It removes whitespace, uppercases the input and strips trailing = padding before checking the alphabet, so spaced or lowercase Base32 strings decode. Any character outside A–Z and 2–7 causes an error.',
    ],
    [
      'What happens to invalid UTF-8 byte sequences?',
      'Decoded bytes are read with the browser’s default UTF-8 decoder, which replaces invalid sequences with replacement characters rather than encrypting or guessing the original binary data. This tool is intended for text, not arbitrary file formats.',
    ],
    [
      'Why did my Base32hex or z-base-32 string fail?',
      'Only standard RFC 4648 Base32 using A–Z and 2–7 is recognised. Variants that use digits 0, 1, 8 or 9 or a different alphabet are rejected or decoded incorrectly; convert them to standard Base32 first.',
    ],
    [
      'Is decoding local and safe?',
      'It runs locally in your browser, but decoding is not decryption and gives no guarantee that the text is meaningful or safe. Treat decoded content as untrusted text.',
    ],
  ],
  'base58-encoder': [
    [
      'Which Base58 alphabet does the encoder use?',
      'It uses the Bitcoin Base58 alphabet, which excludes the easily confused characters 0, O, I and l. The alphabet is 123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz.',
    ],
    [
      'How are leading zero bytes handled?',
      'Each leading zero byte in the UTF-8 input is represented by a leading “1” in the Base58 output, preserving the exact byte sequence on decode. The remaining bytes are converted as one large integer with BigInt.',
    ],
    [
      'Is Base58 the same as Base64 or encryption?',
      'No. Both are reversible encodings, but Base58 avoids ambiguous and symbol characters, which is useful for short IDs and cryptocurrency addresses. Neither provides confidentiality or a checksum.',
    ],
    [
      'Can I encode a binary file?',
      'The input is text converted to UTF-8, not a file picker. For arbitrary binary data you need a byte-array encoder in your own code; this page runs locally and does not upload text.',
    ],
  ],
  'base58-decoder': [
    [
      'Which characters are valid in a Base58 string?',
      'Only characters from the Bitcoin Base58 alphabet are allowed; 0, O, I, l and punctuation are rejected with an error. Leading and trailing whitespace is trimmed before validation.',
    ],
    [
      'How are leading 1s decoded?',
      'Each leading “1” becomes a leading zero byte, then the rest of the value is converted back to bytes and the result is decoded as UTF-8 text. That mirrors the encoder’s handling of leading zero bytes.',
    ],
    [
      'Does Base58 include a checksum or verify the decoded text?',
      'No. The Bitcoin Base58 alphabet has no built-in checksum; systems such as Bitcoin addresses add their own check separately. This decoder does not validate a checksum and decodes bytes as text, so binary payloads may not round-trip cleanly.',
    ],
    [
      'Does decoding send my string anywhere?',
      'No. Decoding happens in local browser memory with no upload or storage.',
    ],
  ],
  'unicode-escape-converter': [
    [
      'How does Unicode Escape Converter encode non-ASCII characters?',
      'ASCII characters stay as they are. Characters in the Basic Multilingual Plane become \\uXXXX with four lowercase hex digits, while characters above U+FFFF such as emoji use the code-point form \\u{hex}.',
    ],
    [
      'Which escape formats can it decode?',
      'It decodes both \\uXXXX and \\u{hex} forms back to characters. Other backslash escapes such as \\n or \\t and malformed sequences are left as written, so it does not validate arbitrary JavaScript string syntax.',
    ],
    [
      'Why does an emoji use \\u{...} instead of two \\uXXXX codes?',
      'The encoder iterates by Unicode code point rather than UTF-16 code unit, so a supplementary character is emitted as one braced code point. This is valid in JavaScript string literals with the u flag and matches the decoder here.',
    ],
    [
      'Does Unicode Escape Converter upload any characters?',
      'No. Conversion runs in local browser memory and no text is uploaded or stored.'
    ],
  ],
  'tsv-to-csv': [
    [
      'How does TSV to CSV handle quoted fields?',
      'Rows are split on tabs and each field is parsed with CSV-style quote rules. A field wrapped in double quotes can contain tabs, commas or newlines, and the output CSV quotes any field that contains a comma, quote or line break.',
    ],
    [
      'Are formulas or numeric values changed?',
      'No. Every cell is copied as text; numbers are not rounded or reformatted and leading zeros are preserved. Cells are quoted only as needed for valid CSV syntax.',
    ],
    [
      'What is the difference between TSV to CSV and CSV to Markdown?',
      'This converter changes delimiter to comma-separated CSV with proper quoting rules; CSV to Markdown Table produces a Markdown table with pipes and header separator instead.',
    ],
    [
      'Is my spreadsheet data kept on my device during conversion?',
      'Yes. Parsing and conversion happen in local browser memory with nothing sent to a server or saved.'
    ],
  ],
  'csv-to-markdown-table': [
    [
      'How does CSV to Markdown Table build the table?',
      'It parses CSV including quoted fields, trims cell text, pads short rows with empty cells to the widest row, and uses the first row as the header. Pipes inside cells are escaped so they do not split Markdown columns.',
    ],
    [
      'Does it need a header row?',
      'The first row is always treated as the header and gets the Markdown separator line beneath it. If your CSV has no header, add one before converting.',
    ],
    [
      'Can it align columns or add formatting?',
      'No. It writes the default left-aligned table syntax with --- separators and no bold, captions or custom column widths. Edit the Markdown if you need alignment colons or styling.',
    ],
    [
      'Is my CSV uploaded during conversion?',
      'No. Parsing and table generation happen locally in your browser.',
    ],
  ],
  'rgb-to-hex': [
    [
      'Which RGB values are accepted?',
      'Each of the Red, Green and Blue fields accepts a number from 0 to 255; values outside that range show an error instead of being clamped. The output is an uppercase six-digit HEX colour plus an rgb() string.',
    ],
    [
      'How are channels formatted into HEX?',
      'Each channel is rounded and converted to two hexadecimal digits, then joined after #. For example, 118, 87 and 255 become #7657FF.',
    ],
    [
      'Can I enter transparent colours or percentages?',
      'No. The tool expects integer-style 0–255 channel values and has no alpha channel, percentage input or HSL option. Use hex-to-hsl for a HEX colour’s HSL form.',
    ],
    [
      'Are the colour values stored?',
      'No. Conversion happens in local browser memory and nothing is uploaded.',
    ],
  ],
  'hex-to-hsl': [
    [
      'What outputs does HEX to HSL give?',
      'For a HEX colour it returns the normalised uppercase hex value, an rgb() string and an hsl() string with hue in degrees and saturation and lightness as rounded percentages. For #7657FF the HSL result is hsl(251, 100%, 67%).',
    ],
    [
      'Which HEX formats are accepted?',
      'Both three-digit shorthand and six-digit HEX values are supported by the conversion logic; the colour input shows a six-digit picker. Invalid hex strings show an error.',
    ],
    [
      'Are HSL values rounded or exact?',
      'Hue, saturation and lightness are rounded to whole numbers for display, so converting back may differ by a small amount from the original colour. Use the HEX or RGB output when exact colour matching matters.',
    ],
    [
      'Is the colour conversion private?',
      'Yes. It runs in your browser with no upload or stored values.',
    ],
  ],
  'color-shades-generator': [
    [
      'How many colours are in the generated palette?',
      'The palette has 11 swatches: six tints with white, the base colour, and four darker shades, each with its name, HEX value and rgb() string. Copy the values you want into your design tokens.',
    ],
    [
      'Are the tint and shade percentages exact lightness steps?',
      'The percentage labels name the steps, but the swatches come from fixed internal blending formulas rather than HSL lightness adjustments. Inspect the actual HEX values before assuming a smooth scale; use a dedicated palette tool for full tone ramps.',
    ],
    [
      'Can I choose how many steps or change the base format?',
      'No. The count and formulas are fixed, and input is a colour picker. There is no dark/light trading scale export, contrast check or Tailwind-style naming.',
    ],
    [
      'Does the generator send my colour anywhere?',
      'No. The palette is generated locally in your browser.',
    ],
  ],
  'px-to-rem-converter': [
    [
      'How do I convert pixels to rem with a different root size?',
      'Set the Root font size (px) field to the font size of your html element, then enter the value. PX to REM divides by that root size, while REM to PX multiplies by it; 24px with a 16px root gives 1.5rem.',
    ],
    [
      'Why does root font size matter?',
      'rem is relative to the root font size, not the element’s inherited size, so changing the html font size changes every rem value. The root input accepts 1 to 64px and defaults to the common browser default of 16px.',
    ],
    [
      'How precise is the result?',
      'Values are rounded to four decimal places. Negative values are rejected and zero is allowed. If you need more precision for a design system, calculate or round in your build tool.',
    ],
    [
      'Does it output CSS variables or support other units?',
      'No. It returns the converted value with rem or px only, with no CSS snippet, SCSS mixin or em/percentage conversion. Processing is local and nothing is uploaded.',
    ],
  ],
  'aspect-ratio-calculator': [
    [
      'How does Aspect Ratio Calculator reduce dimensions?',
      'Width and height are rounded to whole numbers, then both are divided by their greatest common divisor. 1920 by 1080 reduces to 16:9, and the tool also shows the decimal ratio and a ready-to-paste CSS aspect-ratio declaration.',
    ],
    [
      'Can I use different units for width and height?',
      'Enter both dimensions in the same unit, such as pixels, centimetres or inches. The calculator only compares the numbers and does not convert units, so mixing units gives a misleading ratio.',
    ],
    [
      'Does it resize images or suggest missing dimensions?',
      'No. It only derives a ratio from the two numbers you enter and formats the CSS snippet. Use an image resizer or CSS layout to enforce a size.',
    ],
    [
      'Is my input uploaded?',
      'No. Dimensions are processed locally in your browser and nothing is stored.',
    ],
  ],
  'date-add-days': [
    [
      'Can I subtract days as well as add them?',
      'Yes. Enter a negative number of days to move backward and a positive number to move forward; zero returns the start date. The day count is limited to between -36,500 and 36,500 and is truncated to a whole number.',
    ],
    [
      'How does the calculator handle month ends and leap years?',
      'It uses local calendar-date arithmetic, so adding days crosses month and year boundaries and respects leap years. The result shows the ISO date, the weekday, and the span in weeks to two decimals.',
    ],
    [
      'Are weekends or holidays skipped?',
      'No. Days are ordinary calendar days, including Saturdays, Sundays and holidays. Use the Working Days Calculator if you need business-day counting with holiday exclusions.',
    ],
    [
      'Which date format is required?',
      'Pick a start date in the date field; the page expects a valid YYYY-MM-DD calendar date and reports an error for malformed input. The calculation runs locally on your device.',
    ],
  ],
  'week-number-calculator': [
    [
      'Which week numbering standard is used?',
      'It uses ISO-8601 weeks, where weeks start on Monday and week 1 is the week containing the year’s first Thursday. The result includes both the ISO week number and the ISO week-year, which can differ from the calendar year near January and December.',
    ],
    [
      'Why does 1 January sometimes show week 52 or 53?',
      'Dates in early January before the first Thursday belong to the last ISO week of the previous year, while late December dates can belong to week 1 of the next year. That is why the tool shows a separate Week year field.',
    ],
    [
      'Can I switch to Sunday-start or US week numbering?',
      'No. Only ISO-8601 Monday-start numbering is provided. Regions that use Sunday as the first day or a different week-1 rule will number some weeks differently.',
    ],
    [
      'Does the calculator also show the week’s Monday?',
      'Yes. It lists the Monday that starts the ISO week and the weekday of your selected date. All calculations use the local calendar date in your browser.',
    ],
  ],
  'leap-year-checker': [
    [
      'How does Leap Year Checker decide whether a year is a leap year?',
      'It applies the Gregorian rule: a year is a leap year when divisible by 4, except century years that are not divisible by 400. So 2024 and 2000 are leap years, while 1900 is not.',
    ],
    [
      'What information does the result include?',
      'For the entered year it reports whether it is a leap year, the number of days in February (28 or 29) and the number of days in the year (365 or 366). It then lists the next five leap years after the one you entered.',
    ],
    [
      'Which years can I check?',
      'The input accepts whole years from 1 to 9999; decimal input is truncated to a whole year and out-of-range values show an error. This covers the Gregorian calendar range used by most software.',
    ],
    [
      'Does it account for historical calendar changes?',
      'No. It applies the proleptic Gregorian rule to every year in range and does not adjust for countries that adopted the Gregorian calendar at different times. The calculation runs locally on your device.',
    ],
  ],
  'day-of-week-finder': [
    [
      'What does Day of Week Finder show for a date?',
      'It shows the full weekday name, the ISO date, the day of the year (with January 1 as day 1), how many days remain in that year and the ISO week number. For 25 December 2026 it reports Friday, day 359 of 365.',
    ],
    [
      'How are leap years reflected in the day counts?',
      'The total days in the year is 366 for leap years and 365 otherwise, so the day-of-year and days-left figures shift after February in a leap year. The weekday is computed from local calendar fields for the date you pick.',
    ],
    [
      'Is the weekday calculated in my time zone?',
      'The picked date is read as a local calendar date (midnight local time) in your browser. Because only the date is used, daylight-saving changes do not shift the weekday, and no time zone conversion is applied.',
    ],
    [
      'Can I enter a historical date?',
      'The date field accepts calendar dates supported by the browser’s date input and the ISO date parser (YYYY-MM-DD). Results use local calendar arithmetic and nothing is uploaded.',
    ],
  ],
  'timezone-converter': [
    [
      'How do I convert a meeting time between two time zones?',
      'Pick the local date and time as it appears in the From zone, select that zone and the To zone, and read the converted local time. The page also shows both UTC offsets, the hour difference and the corresponding UTC time.',
    ],
    [
      'Does it handle daylight saving changes?',
      'Yes. It uses the browser’s Intl time-zone data, so each zone’s DST rules at that date are applied. If the entered wall-clock time falls in a spring-forward gap that does not exist in the source zone, the tool reports an error instead of silently shifting it.',
    ],
    [
      'Which time zones can I choose?',
      'The From and To menus offer a fixed list of 18 common zones, including UTC, several Asian, European, American and Australian zones, and Pacific/Auckland. You cannot type an arbitrary IANA zone name or use a zone outside the list.',
    ],
    [
      'Why are offsets shown in hours and minutes?',
      'Offsets such as UTC+05:30 reflect zones that are not a whole number of hours from UTC, like Asia/Kolkata. The hour difference compares the two target offsets at that instant, and the conversion is computed locally in your browser.',
    ],
  ],
  'tip-calculator': [
    [
      'How are the tip and split per person calculated?',
      'Tip = bill × tip percentage ÷ 100, total = bill + tip, and each person’s share = total ÷ number of people. The page also shows the tip per person. For a 2,000 bill, 10% tip and 4 people, the total is 2,200 and each person pays 550.',
    ],
    [
      'Can I split the bill unevenly or round shares?',
      'No. The split is always equal across the number of people and no rounding option is applied to each share; values are displayed with the locale’s number formatting. Work out uneven shares or cash rounding yourself from the shown total.',
    ],
    [
      'What limits apply to the bill, tip percentage and group size?',
      'The bill must be zero or more, the tip percentage is limited to 0–100%, and people is rounded to a whole number from 1 to 100. Negative values or a group size below one are rejected.'
    ],
    [
      'Does the calculator include tax or service charges?',
      'It applies the tip percentage directly to the amount you enter, so enter the pre-tip bill (include any tax already on it if you want to tip on the taxed total). There are no separate tax or service-charge fields, and bill values stay on your device.',
    ],
  ],
  'cagr-calculator': [
    [
      'How is CAGR calculated here?',
      'CAGR = (end value ÷ start value)^(1 ÷ years) − 1, shown as a percentage rounded to three decimals. The page also reports total growth percentage and the final value; 100 growing to 200 over 10 years gives 7.177% CAGR.',
    ],
    [
      'What do start, end and years need to be?',
      'Start value must be greater than zero, end value can be zero or more, and years must be at least 0.01. Fractional years are accepted; if the end value is zero the CAGR is -100% and total growth is -100%.',
    ],
    [
      'Does CAGR reflect volatility or cash flows in between?',
      'No. It is a smoothed annual rate that turns the start value into the end value over the stated period, ignoring ups and downs and any deposits or withdrawals. It is a calculated growth rate, not investment advice or a prediction.',
    ],
    [
      'Why use years instead of months?',
      'The formula expects the number of years in the period; convert months to years by dividing by 12 before entering, for example 18 months = 1.5 years. The calculation runs locally and values are not uploaded.',
    ],
  ],
  'roi-calculator': [
    [
      'How is ROI calculated?',
      'ROI = (value returned − amount invested) ÷ amount invested × 100, rounded to two decimals. Profit is the absolute difference and the multiple is value ÷ cost rounded to three decimals. Investing 10,000 and receiving 12,500 gives 25% ROI and a 1.25x multiple.',
    ],
    [
      'What happens if my investment loses money?',
      'When the returned value is lower than the cost, profit and ROI are shown as negative numbers while the multiple is below 1x. The tool still computes the percentage relative to the original amount invested.',
    ],
    [
      'Does ROI account for time, tax or additional costs?',
      'No. It compares one invested amount with one returned value and does not annualize the result, adjust for inflation or taxes, or include fees you have not added to the cost. For a time-adjusted yearly rate, use CAGR on equivalent start and end values.',
    ],
    [
      'Why is a zero investment rejected?',
      'ROI divides by the amount invested, so zero would be undefined. Enter a positive cost; the calculation runs locally and values are not stored.',
    ],
  ],
  'break-even-calculator': [
    [
      'How are break-even units and revenue found?',
      'Contribution margin per unit is price minus variable cost. Break-even units = fixed costs ÷ contribution margin, rounded up to the next whole unit, and break-even revenue = that rounded unit count × price. With fixed costs 50,000, price 500 and variable cost 300, you need 250 units and 125,000 in revenue.',
    ],
    [
      'Why must price be higher than variable cost?',
      'If price does not exceed variable cost, each sale contributes nothing or loses money and fixed costs can never be covered by volume. The calculator shows an error instead of a negative or infinite break-even figure.',
    ],
    [
      'Does break-even include taxes, target profit or overheads?',
      'Fixed costs are whatever figure you enter, so include rent, salaries and other overheads there, while variable cost should include per-unit materials and fees. There is no separate tax or target-profit field; to plan for a target profit, add it to fixed costs before entering.',
    ],
    [
      'Can fixed costs be zero?',
      'Yes. With zero fixed costs the contribution is positive, break-even units round to zero and revenue is zero. The result assumes all units sell at the same price with no volume discounts, and calculations stay in your browser.',
    ],
  ],
  'inflation-calculator': [
    [
      'What do the two projected values mean?',
      'The future cost shows how much the same goods would cost after the period at the average inflation rate, using amount × (1 + rate)^years. The real value shows the purchasing power of today’s amount in the future, using amount ÷ (1 + rate)^years; 100 at 6% for 10 years gives about 179.08 future cost and 55.84 real value.',
    ],
    [
      'Does inflation compound monthly or yearly?',
      'It compounds once per year at the fixed average rate you enter. There are no monthly or variable-rate options; for changing inflation, calculate year by year or use a spreadsheet.',
    ],
    [
      'Which rates and periods can I enter?',
      'The inflation rate accepts 0–100% and years accepts 0–100. A 0% rate leaves future cost and real value unchanged, and zero years also returns the original amount.',
    ],
    [
      'Is this a prediction of real inflation?',
      'No. It is a projection using one constant rate you supply, while real inflation changes every year and varies by spending basket. It is an illustration, not financial advice, and runs locally on your device.',
    ],
  ],
  'overtime-pay-calculator': [
    [
      'How is overtime pay calculated?',
      'Regular pay = hourly rate × regular hours. Overtime pay = hourly rate × overtime hours × the multiplier you choose, and total pay is their sum. At 200 per hour, 40 regular hours and 5 overtime hours at 1.5x, total pay is 9,500.',
    ],
    [
      'Is the multiplier the extra premium or the total rate?',
      'It is the total multiplier applied to overtime hours, so 1.5x means time and a half, not 1.5 times extra on top of normal pay. The field accepts values from 1 to 5 in steps of 0.1.',
    ],
    [
      'Does it decide which hours are overtime automatically?',
      'No. You enter regular and overtime hours separately; the tool does not apply daily or weekly threshold rules, double-time rules, shift differentials or unpaid breaks. There are limits of 744 hours per field and no tax withholding.',
    ],
    [
      'Is my pay data private?',
      'Yes. Pay figures are processed in local browser memory and are not stored or uploaded.',
    ],
  ],
  'salary-to-hourly-calculator': [
    [
      'How is hourly pay derived from annual salary?',
      'Hourly = annual salary ÷ (hours per week × paid weeks per year). Weekly pay is hourly × weekly hours, monthly pay is annual salary ÷ 12, and the page also shows total working hours per year.',
    ],
    [
      'Why do paid weeks matter?',
      'If you are paid for 52 weeks the divisor is 2,080 hours for a 40-hour week, but a contract with unpaid weeks off uses a smaller number and produces a higher hourly equivalent. Enter the paid weeks from your contract, from 1 to 52.',
    ],
    [
      'Does the result include overtime, bonuses or taxes?',
      'No. It converts the base annual salary only, without overtime, bonuses, tax, pension or other deductions. It is a gross equivalent for comparing pay, not a take-home estimate.',
    ],
    [
      'What are the allowed ranges for salary, weekly hours and paid weeks?',
      'Annual salary can be zero or more, hours per week must be between 0.5 and 168, and paid weeks between 1 and 52. Calculations run locally and salary values stay in your browser.'
    ],
  ],
  'savings-goal-calculator': [
    [
      'How does Savings Goal Calculator project my completion time?',
      'Starting from current savings, it adds each monthly deposit and applies the monthly equivalent of the annual return until the balance reaches the goal. It then reports the number of months, years-and-months breakdown, target date, projected balance and total deposits.',
    ],
    [
      'How is the monthly return applied?',
      'The annual return is divided by 12 and compounded monthly on the running balance, with the deposit added each month. For example, with no interest, 20,000 saved and 5,000 monthly toward 100,000, the goal takes 16 months; real returns vary and are not guaranteed.',
    ],
    [
      'What happens if the goal cannot be reached?',
      'If the balance does not reach the goal within 1,200 months (100 years), the tool reports that the goal is not reached at that rate. It also errors when both the monthly deposit and return rate are zero and the goal has not already been met.',
    ],
    [
      'How is the target date calculated?',
      'The target date is today’s date in your browser plus the required number of months, displayed as month and year. It assumes steady deposits and returns with no inflation, tax, fees or salary changes, and runs locally.',
    ],
  ],
  'standard-deviation-calculator': [
    [
      'What is the difference between population and sample standard deviation?',
      'Population divides squared deviations from the mean by n, while sample divides by n − 1 (Bessel’s correction). Choose Sample when your numbers are a sample of a larger group and Population when they are the complete set.',
    ],
    [
      'Which statistics are shown?',
      'It reports count, mean, variance, standard deviation and range to up to six decimal places, and notes whether the population or sample formula was used. Despite the final line starting with “Mode:”, it refers to the formula choice, not the statistical mode of the data.',
    ],
    [
      'How should I format the numbers?',
      'Separate numbers with commas, spaces or new lines; signed decimals are recognised. At least two numbers are required, and text that is not a number is ignored. The sample option needs at least two values for n − 1.',
    ],
    [
      'Is my data uploaded?',
      'No. Numbers are processed in local browser memory and nothing is stored or sent to a server.',
    ],
  ],
  'pace-calculator': [
    [
      'How is running pace calculated?',
      'Finish time is converted to total seconds and divided by distance in kilometres. The result shows minutes and seconds per kilometre, average speed in km/h to two decimals, and the normalised finish time; 5 km in 25:00 gives 5:00 per km and 12 km/h.',
    ],
    [
      'Does it support miles or split times?',
      'No. Distance is entered in kilometres only and there are no mile pace, split-time or elevation options. Convert miles to kilometres before entering if needed.',
    ],
    [
      'Which time and distance values are valid?',
      'Distance must be at least 0.001 km, hours 0–99, and minutes and seconds 0–59; a finish time of zero is rejected because pace would be undefined. Enter a race time such as 0 hours, 25 minutes, 0 seconds rather than decimal minutes.',
    ],
    [
      'Is my workout data private?',
      'Yes. Pace and speed are calculated locally in your browser and are not uploaded or saved.',
    ],
  ],
  'electricity-cost-calculator': [
    [
      'How is energy use in kWh calculated?',
      'kWh = watts × hours per day × number of days ÷ 1,000. A 1,500 W appliance used 2 hours a day for 30 days consumes 90 kWh; multiplying by your cost per kWh gives the estimated cost.',
    ],
    [
      'How are the daily and yearly costs estimated?',
      'The daily cost uses the same daily hours at your rate, while the yearly figure assumes 365 days at those same hours. These are straight-line estimates; seasonal use, tariffs and rate changes will make real bills different.',
    ],
    [
      'Does it include standing charges, taxes or tiered tariffs?',
      'No. It uses one flat cost per kWh you enter and does not add fixed charges, demand charges, taxes or tiered rates. Check your bill and add those separately if you want a total cost.',
    ],
    [
      'Which units and ranges are used?',
      'Power is entered in watts, hours per day from 0 to 24, days from 1 to 366, and the rate as cost per kWh in whatever currency you use. The inputs are processed locally and not uploaded.',
    ],
  ],
  'passphrase-generator': [
    [
      'How are the words and digits chosen?',
      'Each word is chosen with cryptographically secure random numbers from a fixed 64-word list, and an optional two-digit number from 10 to 99 is appended after the last separator. The page shows the phrase and an estimated entropy figure in bits.',
    ],
    [
      'Can I add a number to a longer Workshop passphrase?',
      'Yes. You can choose 3 to 10 words, a dash, dot, underscore or space, and optionally append a random two-digit number from 10 to 99. Words are chosen independently, so a word can repeat by chance.'
    ],
    [
      'Is the entropy figure a guarantee of strength?',
      'It is an estimate of the randomness in this generator’s choices, not a guarantee against every attack. The phrase should still be stored in a password manager and used for one account only; the small 64-word list keeps phrases memorable but limits entropy compared with larger diceware lists.',
    ],
    [
      'Are generated passphrases stored or sent anywhere?',
      'No. Generation happens in local browser memory and the passphrase is never transmitted or saved.',
    ],
  ],
  'card-number-validator': [
    [
      'How does Card Number Validator check a card number?',
      'It strips spaces and hyphens, requires 12 to 19 digits, runs the Luhn checksum on the digits and tries to match a card brand and its expected length. The result reports checksum status, brand, digit count and a plain-language summary.',
    ],
    [
      'What does a valid result actually prove?',
      'Only that the number passes the Luhn check and matches the known length for the detected brand. It does not prove the card exists, is active, has funds or belongs to you, and an unknown brand can still pass the checksum.',
    ],
    [
      'Is it safe to enter a real card number?',
      'Validation runs locally in your browser and NOVA Tools does not store or transmit the number, but anyone with access to your device or browser history may see what you typed. Avoid entering real card details on a shared device, and never send card numbers through untrusted sites.',
    ],
    [
      'Why was my input rejected before the Luhn check?',
      'Characters other than digits, spaces and hyphens are rejected, and digit counts below 12 or above 19 are refused with an error. Remove extra symbols or check for a missing digit and try again.',
    ],
  ],
  'iban-validator': [
    [
      'How does IBAN Validator check an IBAN?',
      'It removes spaces, uppercases the value, checks the two-letter country code and basic structure, compares the length with a built-in table for supported countries, and verifies the mod-97 checksum after moving the first four characters to the end.',
    ],
    [
      'Why does the result say “length not checked for this country”?',
      'The length table covers many common IBAN countries but not every country. If the checksum passes for an unlisted country code, the tool can report a valid checksum while noting that the local length rule was not checked. Always confirm the expected length with your bank for that country.',
    ],
    [
      'Does a valid IBAN confirm the bank account exists?',
      'No. It only confirms the country structure, length where known, and checksum. It does not contact a bank, verify the account holder, or guarantee that a transfer will succeed; double-check payee details before sending money.',
    ],
    [
      'Is my IBAN stored or sent anywhere?',
      'No. Validation and grouping into four-character blocks run locally in your browser, and the IBAN is not uploaded or saved.',
    ],
  ],
  'email-validator': [
    [
      'Does Email Address Validator check whether a mailbox exists?',
      'No. It checks syntax only: overall length, exactly one @ sign, valid local-part and domain characters, and a dotted domain structure. It does not contact the mail server, perform DNS/MX lookups or send a test email, so a valid result does not guarantee deliverability.',
    ],
    [
      'Why does it flag an address I think is valid?',
      'The checks follow common practical rules and may reject rare but legal forms such as quoted local parts, IP-literal domains or some internationalised addresses. Conversely, a syntactically valid address can still be a typo or a non-existent mailbox, so keep a confirmation step in your signup flow.',
    ],
    [
      'What do the Pass and Fail lines show?',
      'Each line reports one individual check and whether it passed, followed by a clear overall “Valid email syntax” or “Invalid email syntax” result. Review the failed lines to see what to correct before re-running.',
    ],
    [
      'Is my email address uploaded?',
      'No. The address is checked locally in your browser and is not stored or transmitted.',
    ],
  ],
});
