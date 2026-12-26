import { defineFaqs } from './defineFaqs';

export const TEXT_FAQS = defineFaqs({
  'word-counter': [
    [
      'Which statistics does Word Counter show while I type?',
      'The live strip shows words, characters with spaces, characters without spaces, lines, sentences, paragraphs, estimated reading time and estimated speaking time. The main workspace also keeps a copyable output of the text you entered.',
    ],
    [
      'How are words, sentences and paragraphs counted?',
      'Words are whitespace-separated tokens after trimming, so hyphenated compounds count as one word. Sentences are split on runs ending in a full stop, question mark or exclamation mark, and paragraphs are blocks separated by a blank line. Counts are practical estimates, not linguistic parsing.',
    ],
    [
      'How are the reading and speaking times calculated?',
      'Reading time uses 200 words per minute and speaking time uses 130 words per minute. Word count is divided by the speed and rounded up to a whole minute, so even a short draft shows about one minute; actual pace varies by content and reader.',
    ],
    [
      'Does Word Counter keep my text after I close the tab?',
      'No. Counting runs in the browser tab as you edit, and the text is not sent to a server or saved after you reload or close the page. Copy or download the text before leaving if you need a copy.',
    ],
  ],
  'character-counter': [
    [
      'Does Character Counter break text down into letters, digits and symbols?',
      'The current page shows the shared text-statistics ribbon: total characters (JavaScript string length), characters without whitespace, words, lines, sentences, paragraphs, reading time and speaking time. It does not display separate letter, digit or punctuation totals or social-media limit monitors.',
    ],
    [
      'How are emojis and accented letters counted?',
      'The total uses JavaScript string length, which counts UTF-16 code units. A basic emoji such as 😀 is two code units, while a precomposed accented letter such as é is one; a combining accent sequence uses two. Treat the figure as a code-unit count rather than a visible-grapheme count.',
    ],
    [
      'What does the "No Spaces" figure exclude?',
      'It removes all whitespace characters — spaces, tabs, carriage returns and line feeds — with a regular expression, then counts the remaining characters. Punctuation and emoji are still included.',
    ],
    [
      'How are lines and paragraphs counted here?',
      'Lines come from splitting the text on newline boundaries, so blank lines count as lines and a trailing newline adds an empty line. Paragraphs count non-empty blocks separated by a blank line, so a single block of text with no blank line counts as one paragraph.',
    ],
    [
      'Can I copy or save the text I checked?',
      'The output box shows the same text and offers Copy Result and Download .txt. Nothing is uploaded or saved between visits, so download or copy before closing the tab.',
    ],
  ],
  'case-converter': [
    [
      'Which case formats can I apply?',
      'The quick preset strip provides UPPERCASE, lowercase, Sentence case, Title Case, camelCase, PascalCase, snake_case, kebab-case and CONSTANT_CASE. Each button rewrites the input box in place with that formatting.',
    ],
    [
      'Can I undo a transformation?',
      'No. Each preset overwrites the input textarea immediately and there is no undo history. Keep the original text in another document or paste it again if you want to compare formats or go back.',
    ],
    [
      'How does it split words for camelCase, snake_case and similar formats?',
      'It inserts boundaries before capital letters in camelCase-style text, then splits on spaces, hyphens, underscores and other non-alphanumeric characters. Acronyms such as "XMLParser" are split into "XML" and "Parser", and each word is rejoined in the target style.',
    ],
    [
      'What happens to accents, punctuation and non-Latin text in code-style cases?',
      'camelCase, PascalCase, snake_case, kebab-case and CONSTANT_CASE keep ASCII letters and digits only, dropping punctuation, accents and non-Latin scripts. For uppercase, lowercase, Title Case and Sentence case, paste a small sample first to check how your script is treated.',
    ],
    [
      'How do I save the converted result?',
      'Copy Result puts the converted output on your clipboard, and Download .txt saves it as a text file. All transforms happen locally in the browser.',
    ],
  ],
  'text-sorter': [
    [
      'Which sorting modes are available?',
      'You can sort A to Z, Z to A, shortest line first, or randomize the lines. There is also an option to remove empty lines before sorting; the page reports how many lines are in the result.',
    ],
    [
      'Does Text Sorter use natural numeric order?',
      'No. Alphabetical sorting uses localeCompare with case-insensitive base letters, so digits are compared as text and "10" can come before "2". Zero-pad numbers to the same width if you need numeric ordering, or use a dedicated natural-sort tool.',
    ],
    [
      'Can I reverse the exact order of my lines?',
      'Z to A sorts by text, not by original position, so it is not a list reversal. The Randomize mode shuffles lines with Fisher–Yates. To reverse exact line positions, use a text editor or reverse the lines manually; there is no dedicated reverse-order button here.',
    ],
    [
      'Does sorting remove duplicate lines?',
      'No. Duplicates stay in the list and sort next to each other. Use Remove Duplicate Lines first if you want unique entries, or sort first and deduplicate afterwards.',
    ],
    [
      'Can I export the sorted text before closing the tab?',
      'Yes. Sorting happens locally in the browser; use Copy or Download to keep the sorted list as a .txt file, because the text is not saved when you close or reload the page.'
    ],
  ],
  'text-diff': [
    [
      'How does Text Diff Checker compare two texts?',
      'It compares the original and modified text line by line with a longest-common-subsequence algorithm, then shows unchanged lines plus added and removed lines with a summary count. It works on whole lines rather than highlighting individual words or characters.',
    ],
    [
      'Can I compare two long text blocks?',
      'The comparison table is limited to about two million cells. With many lines in both fields this limit is reached quickly and the tool asks you to compare fewer lines at a time; there is no external upload fallback.',
    ],
    [
      'Does the tool change either source text?',
      'No. Both inputs stay editable in the two text areas and the diff is read-only output. Editing either field recalculates the comparison immediately, and the texts remain only in page memory.',
    ],
    [
      'Is the line diff a substitute for reviewing code?',
      'No. The diff helps you spot changed lines, but a moved line can show as removed and added, whitespace differences are visible only as line differences, and logic or security errors need human review and tests.',
    ],
    [
      'Are my texts uploaded while comparing?',
      'No. The comparison runs locally in your browser tab, and neither text is sent to a server.',
    ],
  ],
  'lorem-ipsum-generator': [
    [
      'Can I generate words or sentences instead of paragraphs?',
      'Yes. Choose Paragraphs, Sentences or Words and set the count from 1 to 50, then press Generate Lorem. Words are drawn from the built-in Latin placeholder vocabulary, sentences get random lengths and paragraphs contain several sentences.',
    ],
    [
      'Is Lorem Ipsum suitable for published website copy?',
      'No. It is placeholder text for testing spacing, typography and layout. Replace it with accurate, accessible wording before publishing so readers and search engines see meaningful content.',
    ],
    [
      'Does Generate Lorem produce the same text every time?',
      'No. Each press picks words and sentence lengths with Math.random(), so the output changes even with the same count and type. The generated text is placed in the input area, where you can edit it further.',
    ],
    [
      'Can I use the generated text in a mockup or prototype?',
      'Yes. Copy it from the editor into your layout tool, presentation or design mock-up. Avoid using it as real legal, medical or policy text, since the Latin words carry no verified meaning for your product.',
    ],
  ],
  'uppercase-converter': [
    [
      'Does Uppercase Converter change punctuation or line breaks?',
      'No. It applies JavaScript toUpperCase() only to letters, leaving numbers, spaces, punctuation and newlines in place. Line structure and spacing stay exactly as you pasted them.',
    ],
    [
      'Will accented or non-English letters be uppercased?',
      'Standard Unicode letters such as é or ü are uppercased by the browser’s toUpperCase(). It does not apply locale-specific rules such as Turkish dotted and dotless i, so check those cases by hand.',
    ],
    [
      'Does it fix spacing or title casing?',
      'No. It only changes letter case; extra spaces and original word casing patterns stay. Use Remove Extra Spaces or Title Case Converter for those jobs, and check headings manually because ALL CAPS can reduce readability.',
    ],
    [
      'Is my text sent to a server or saved?',
      'No. Conversion happens in the browser tab, and the input and output are not uploaded or stored after you leave. Copy or download the result if you need to keep it.',
    ],
  ],
  'lowercase-converter': [
    [
      'Does Lowercase Converter change numbers or punctuation?',
      'No. It runs JavaScript toLowerCase() on your text, so digits, punctuation, spacing and line breaks are untouched. Only letters change case.',
    ],
    [
      'How does it handle accented letters and other scripts?',
      'Unicode letters such as É or Ü become lowercase through the browser’s standard case mapping. Locale-specific Turkish rules are not applied, so verify dotted and dotless i forms when that matters.',
    ],
    [
      'Can I download the lowercase result?',
      'Yes. Copy Result copies the converted text and Download .txt saves it to your device. Processing happens locally in the browser.',
    ],
    [
      'Will it trim spaces or clean formatting?',
      'No. Lowercase conversion does not trim stray spaces, collapse tabs or fix punctuation. Pair it with Remove Extra Spaces or Text Cleaner when you are normalising pasted content.',
    ],
  ],
  'title-case-converter': [
    [
      'Does Title Case Converter follow AP, Chicago or another style guide?',
      'No. It capitalises the first letter of every word, including short words such as a, of and the, and lowercases the remaining letters. It does not apply small-word exceptions, so adjust titles manually if your style guide requires them.',
    ],
    [
      'What happens to acronyms such as NASA or brand names?',
      'They are treated as ordinary words and lowercased before capitalising the first letter, so NASA becomes Nasa and iPhone becomes Iphone. Edit such terms back to their preferred spelling after converting.',
    ],
    [
      'Does it work with accented letters?',
      'Yes. The word matcher covers Latin letters with accents and diacritics, capitalising the first letter of each matched word while lowercasing the rest. Non-Latin scripts such as Greek, Cyrillic or CJK are left as they are.',
    ],
    [
      'What happens to short quoted words such as \'til or \'n\'?',
      'Short quoted forms of one to three letters are kept lowercase so phrases such as “’til” and “rock ’n’ roll” stay natural. Words without those quotes follow the normal capitalise-every-word rule.',
    ],
  ],
  'remove-duplicate-lines': [
    [
      'Does Remove Duplicate Lines keep the first or last copy?',
      'It keeps the first occurrence of each line in its original position and removes every later copy. The output is not sorted, so the surviving order matches the order in which lines first appeared.',
    ],
    [
      'Can it ignore capital letters or extra spaces?',
      'Yes. Enable Ignore letter case to compare lines case-insensitively, and Trim spaces around lines to ignore leading and trailing spaces. Without trimming, lines that differ only by trailing spaces count as different.',
    ],
    [
      'Does it remove empty lines or sort the list?',
      'There is a Remove empty lines checkbox to drop blank lines before comparing. The tool never sorts the list; use Text Sorter after deduplicating if you want the unique entries in order.',
    ],
    [
      'Can it split comma-separated items or find near matches?',
      'No. Each line is compared as a whole; comma-separated values stay on one line and are not split. Entries must match exactly (apart from case or trimmed spaces if those options are on), so typos or accent differences remain as separate items.',
    ],
  ],
  'remove-extra-spaces': [
    [
      'How does Remove Extra Spaces treat blank lines?',
      'It trims each line and collapses runs of spaces and tabs inside a line to one space. It also reduces three or more consecutive newlines to two, which leaves at most one blank line between paragraphs instead of large gaps.',
    ],
    [
      'Will it fix non-breaking spaces copied from a website?',
      'No. The cleanup handles regular spaces and tabs inside each line; non-breaking spaces (U+00A0) are not matched and stay in the text. Use Text Cleaner, which normalises non-breaking spaces and other special spaces.',
    ],
    [
      'Does it trim every line and preserve line breaks?',
      'Yes. Each line is trimmed at both ends and its internal horizontal whitespace is collapsed, while the line structure is kept apart from collapsing long runs of blank lines. It does not reflow or wrap text.',
    ],
    [
      'Will it break code indentation or ASCII art?',
      'Yes. Runs of spaces and tabs are collapsed to a single space and leading indentation is trimmed on every line, so code indentation and deliberate spacing for tables or ASCII art will be lost. Keep a copy of such text before cleaning.',
    ],
  ],
  'text-reverser': [
    [
      'Does Text Reverser reverse word order as well as letters?',
      'It reverses the entire string character by character, so both the word order and the letters within each word are reversed; spaces and line breaks move with the characters. There is no option to reverse only the order of words.',
    ],
    [
      'Why did an emoji or accented letter break after reversing?',
      'The tool reverses Unicode code points. Single emoji and precomposed accented letters normally survive, but combined sequences such as flags, skin-tone modifiers or stacked accents can reorder or split apart. That is a limitation of code-point reversal, not a fault in your input.',
    ],
    [
      'Is the reversed text encoded or encrypted?',
      'No. Reversal is a display and puzzle operation; it offers no security or privacy protection. Use a real encryption tool if you need to protect text.',
    ],
    [
      'Is my text uploaded when I reverse it?',
      'No. The string is reversed in the browser tab with Array.from() and is not sent to a server or saved.',
    ],
  ],
  'text-cleaner': [
    [
      'Does Text Cleaner make pasted HTML safe to insert into a page?',
      'No. It uses pattern replacements to strip script blocks, style blocks and tags, not a full HTML parser or sanitiser. It is fine for turning copied content into plain text, but do not rely on it to make untrusted markup safe for rendering; use a proper sanitiser instead.',
    ],
    [
      'Which HTML entities does it decode?',
      'It decodes decimal and hexadecimal numeric entities plus a small named set such as amp, lt, gt, quot, apos, nbsp, copy, reg, trade, hellip, mdash, ndash and curly quote entities. Other named entities are left as written.',
    ],
    [
      'What punctuation and spacing does it normalise?',
      'It turns non-breaking and special narrow spaces into regular spaces, replaces curly double and single quotes with straight quotes and converts long dashes to hyphens, then trims the ends. It does not collapse every blank line, fix spelling or format Markdown.',
    ],
    [
      'Does Text Cleaner remove all line breaks?',
      'No. It preserves line breaks inside the text while removing tags and trimming the outer ends; HTML block tags are removed without converting them into Markdown or paragraphs. Check the output if spacing between paragraphs matters.',
    ],
  ],
  'find-and-replace': [
    [
      'Does Find and Replace replace every match or only the first?',
      'Every match is replaced in one pass. The result reports the number of matches changed, and an empty Find field leaves the text unchanged. There is no one-by-one replacement or undo history.',
    ],
    [
      'Why did my replacement text disappear or change?',
      'In regular-expression mode, and when Ignore letter case is enabled, JavaScript replacement patterns are active: $& inserts the match, $1 inserts a capture group and $ followed by a digit has special meaning. Escape a literal dollar sign or use plain case-sensitive literal mode for straight text replacement.',
    ],
    [
      'Can I use regular expressions, and which syntax is supported?',
      'Yes. Enable Use Regular Expressions for JavaScript regex syntax, with the global flag always on and an optional ignore-case flag. Invalid patterns show an error instead of changing the text; complex patterns can be slow on long documents.',
    ],
    [
      'Is my text uploaded during replacement?',
      'No. Matching and replacement happen in local page memory, and no replacement history or preset is saved.',
    ],
  ],
  'text-to-slug': [
    [
      'How does Text to URL Slug build the slug?',
      'It decomposes accented characters with Unicode NFKD, removes diacritics, lowercases the text, drops apostrophes and replaces every other run of non a–z or 0–9 characters with a single hyphen. Leading and trailing hyphens are trimmed.',
    ],
    [
      'What happens to non-Latin titles?',
      'Because only ASCII a–z and digits survive the final filter, titles written entirely in another script can produce an empty slug or lose most characters. Transliterate the title first if you need a readable URL.',
    ],
    [
      'Can it guarantee SEO-friendly or unique URLs?',
      'No. It produces a clean, readable slug, but it does not check keyword value, stop words, slug length or duplicates against existing pages. Review the result and add a unique suffix when needed; the page does not check search rankings.',
    ],
    [
      'Is the generated slug saved or sent anywhere?',
      'No. The conversion runs locally in your browser tab; copy the slug before closing the page.',
    ],
  ],
  'sentence-case-converter': [
    [
      'How does Sentence Case Converter decide where to capitalise?',
      'It lowercases all text, then capitalises the first letter after the start of the text, a newline or the punctuation sequence full stop, question mark or exclamation mark followed by whitespace. The rest of each sentence stays lowercase.',
    ],
    [
      'What happens to acronyms, names and "I"?',
      'They are lowercased and only the first letter of a sentence is restored, so "NASA" becomes "Nasa" and a standalone "I" becomes "i" unless it starts a sentence. Edit proper nouns and acronyms by hand after converting.',
    ],
    [
      'Does it understand abbreviations such as "Dr." or "e.g."?',
      'No. It treats any full stop followed by whitespace as a sentence break, so a shorter capital can appear after abbreviations. Review those spots before using the text in a polished document.',
    ],
    [
      'Can I undo the conversion or keep my original?',
      'There is no undo button; the tool shows the result in an output area while your input remains editable in its own box, so keep or copy the original before replacing it. Conversion runs locally in your browser.',
    ],
  ],
  'text-repeater': [
    [
      'What does the Repeat each line option do?',
      'With the option off, the whole text block is repeated the chosen number of times and copies are joined by the selected separator. With it on, each line is repeated that many times in place and the lines are joined with newlines, so a two-line list of three repeats gives each line three times.',
    ],
    [
      'Which repeat counts and separators are available?',
      'The repeat count is limited to 1–500 whole repetitions, and the separator can be a new line, a space, a comma-space or nothing. For line-by-line repetition the separator applies to lines; repeat the whole block if you want a custom separator.',
    ],
    [
      'Can repeating text create a very large output?',
      'Yes. Repeating a long block hundreds of times builds the whole string in the browser and can freeze or slow a low-memory device. Use smaller counts and check the output before copying or downloading.',
    ],
    [
      'Is generated repeated text saved or sent anywhere?',
      'No. The output is created in the browser page, and the generated text is not uploaded or stored after you leave.',
    ],
  ],
  'word-frequency-counter': [
    [
      'How does the frequency counter tokenise words?',
      'It lowercases the text and matches sequences of ASCII letters, digits and apostrophes. Accents and non-Latin characters are not included in a token, so international words may be split or omitted; there is no stemming, so "run" and "running" count separately.',
    ],
    [
      'How does the Ignore common words option affect percentages?',
      'With it enabled, a built-in list of English stop words is removed before counting. The share percentage is then calculated against the remaining words, not the original word count, so shares describe the filtered list.',
    ],
    [
      'How many words can I display and export?',
      'Set the Show top value to choose how many rows appear, with 25 as the default. The plain-text table below the preview lists the shown rows with tab-separated word, count and percentage, ready to copy or download.',
    ],
    [
      'Does it work like a search engine keyword tool?',
      'No. It counts repeated tokens in your own text; it does not suggest keywords, compare competitors or promise search rankings. Use the numbers as a rough editing signal for repetition.',
    ],
  ],
  'line-numbering-tool': [
    [
      'How do I start numbering from a value other than one?',
      'Set Start at to any whole number; the first line receives that value and each following line increments by one. Non-numeric entries fall back to 1. The separator field controls the characters placed between the number and the line text.',
    ],
    [
      'Can I skip blank lines while numbering?',
      'Yes. Enable Skip empty lines and whitespace-only lines are dropped from the output rather than numbered. With the option off, blank lines still receive a number prefix.',
    ],
    [
      'Does the tool pad numbers or number only selected lines?',
      'No. Numbers are plain digits without zero-padding, and every line is numbered in order; there is no line-range filter. Edit or remove unwanted lines before numbering if you need a subset.',
    ],
    [
      'Is the numbered list saved or uploaded?',
      'No. Numbering runs locally in the browser, and you can copy or download the result as a text file.',
    ],
  ],
  'email-extractor': [
    [
      'What pattern does Email Extractor use to find addresses?',
      'It matches practical ASCII-style addresses made of letters, digits and common local-part characters, an @ sign, and a domain with a dot and at least two letters. It is a pattern match rather than a full email validation, so unusual valid addresses may be missed.',
    ],
    [
      'Does it remove duplicates and sort the results?',
      'Yes. Matches are collected into a Set so an address repeated in the text appears only once, then the unique list is sorted and displayed with a count. Sorting is not case-insensitive, so addresses that differ only by letter case remain separate.',
    ],
    [
      'Will it tell me which addresses are valid or deliverable?',
      'No. It checks only the text pattern. It does not verify the domain, mailbox, typo or spam status, and it does not send email. Review the list before using it for outreach.',
    ],
    [
      'Is pasted text with email addresses uploaded?',
      'No. Extraction happens locally in your browser, and the addresses are not stored on a server. The output can be copied or downloaded.',
    ],
  ],
  'url-extractor': [
    [
      'Which links does URL Extractor find?',
      'It scans for strings starting with http:// or https:// and continues until whitespace or certain delimiters such as angle brackets and quotes. It does not find bare domains without a protocol, mailto links or other URI schemes.',
    ],
    [
      'Does it remove duplicate links and check them?',
      'Exact duplicate matches are removed with a Set while keeping first-seen order. Different spellings, trailing slashes or letter case in the path count as different links, and the tool does not fetch or validate them.',
    ],
    [
      'Why might punctuation appear at the end of a link?',
      'The matcher stops at whitespace and a few bracket or quote characters, but a comma, full stop or closing parenthesis attached directly to a URL can be included. Check the extracted list and trim unexpected trailing punctuation if needed.',
    ],
    [
      'Is my document sent anywhere when extracting links?',
      'No. Links are read locally from the pasted text and are not opened or requested over the network by this tool.',
    ],
  ],
  'remove-punctuation': [
    [
      'Which punctuation characters are removed?',
      'Letters, numbers and whitespace are kept, while punctuation is replaced with a space and repeated spaces are collapsed. Common apostrophes and hyphens can be kept with the two checkboxes; other symbols are removed.',
    ],
    [
      'Do the Keep apostrophes and Keep hyphens options work separately?',
      'Yes. With Keep apostrophes checked, both straight and curly apostrophes stay in words such as don\'t; uncheck it to remove them. Keep hyphens controls the hyphen character, so unchecking it turns well-known into two words.',
    ],
    [
      'What happens to accented letters and emoji?',
      'Letters from any Unicode script are kept, including accented characters, while emoji and pictographs are not letters or numbers and are replaced with spaces. Collapse the result further with Trim if needed.',
    ],
    [
      'Is the cleaned text uploaded or saved?',
      'No. It is processed in the browser tab, and you can copy or download the result as a text file.',
    ],
  ],
  'word-density-checker': [
    [
      'How is word density calculated here?',
      'The text is lowercased and tokenised into ASCII letter, digit and apostrophe words. Each word’s count is divided by the total number of words, including common words, and the top 20 are shown with count and density percentage bars. There is no stop-word filter on this page.',
    ],
    [
      'Why do the top words include "the" and "and"?',
      'Unlike the Word Frequency Counter, this checker does not ignore common words, so function words often dominate the top rows. Read the list with that in mind and focus on repeated content words rather than filler.',
    ],
    [
      'Does high word density hurt my Google ranking?',
      'No tool can promise a ranking effect. High keyword density can make writing feel repetitive and can signal keyword stuffing to a human reader, but it is not a direct ranking measurement. Use the numbers as an editing clue, not an SEO score.',
    ],
    [
      'Is my content uploaded for analysis?',
      'No. The word counts and bars are computed locally in the browser, and your text is not sent to a server.',
    ],
  ],
  'rot13-converter': [
    [
      'What does ROT13 do to letters and other characters?',
      'ROT13 replaces each ASCII A–Z or a–z letter with the letter 13 places later in the alphabet, wrapping around from Z to A while keeping case. Digits, punctuation, spaces and non-Latin characters are left unchanged.',
    ],
    [
      'Is ROT13 encryption?',
      'No. ROT13 is a fixed, publicly known substitution that anyone can reverse with the same tool. It is useful for hiding spoilers or puzzle answers from a casual glance, not for protecting passwords, private messages or sensitive data.',
    ],
    [
      'How do I decode ROT13 text?',
      'Paste the encoded text into the same converter; applying ROT13 twice returns the original because 13 + 13 = 26. There is no separate encode button or key to set.',
    ],
    [
      'Does ROT13 work on emoji or accented letters?',
      'No. Only basic Latin letters are shifted; accented letters, emoji and other scripts pass through unchanged. The text stays in your browser and is not uploaded.',
    ],
  ],
  'morse-code-converter': [
    [
      'Can Morse Code Converter encode and decode?',
      'Yes. Choose the direction, then enter plain text or Morse code. Encoding maps supported letters, numbers and common punctuation to dots and dashes; decoding reverses the table to recover characters, and the output can be copied or downloaded.',
    ],
    [
      'How are letters and words separated in Morse output?',
      'Encoded letters are separated by a space and words by a slash, so "SOS" appears as "... --- ..." and separate words are divided by " / ". Keep those separators when decoding so the letters do not run together.',
    ],
    [
      'What happens to unsupported symbols or lowercase letters?',
      'Lowercase letters are usually uppercased before mapping. Characters outside the supported Morse table are skipped rather than producing an error, so check the output if your text contains emoji, accented letters or rare punctuation.',
    ],
    [
      'Is the translation private?',
      'Yes. Encoding and decoding run locally in the browser tab, and the text is not sent to a server.',
    ],
  ],
  'binary-text-converter': [
    [
      'How is text encoded into binary here?',
      'Text is first encoded as UTF-8 bytes, then each byte is written as eight binary digits with leading zeros and separated by spaces. A basic ASCII letter uses one byte, while accented letters and many emoji use multiple bytes.',
    ],
    [
      'What do I need to provide when decoding binary?',
      'Paste binary groups that represent a UTF-8 byte sequence. Spaces and non 0/1 characters are ignored before grouping; the bit count must be a multiple of eight, and the bytes must form valid UTF-8, otherwise the tool reports an error.',
    ],
    [
      'Can I use this to hide or encrypt a message?',
      'No. Binary is a plain encoding that anyone can decode again and does not protect secrets. Use Text Encrypt & Decrypt when confidentiality is needed.',
    ],
    [
      'How does Binary to Text convert without a network request?',
      'TextEncoder and TextDecoder run locally in the tab to convert between bytes and text, and nothing is uploaded or saved.'
    ],
  ],
  'text-template-generator': [
    [
      'How do placeholders work in Text Template Generator?',
      'Write a template containing names wrapped in double braces, such as Hello {{name}}. The tool finds every unique placeholder, creates one empty field per name and replaces each placeholder with the value you fill in when you run the template.',
    ],
    [
      'What happens if I leave a placeholder blank?',
      'Unfilled placeholders remain visible in the output with a warning so you can spot missing values. Fill every field before sending or downloading the message to avoid leaving braces in the final text.',
    ],
    [
      'Can I use the same placeholder twice or apply conditions?',
      'Repeated placeholders with the same name share one field and show the same value everywhere. There is no conditional logic, loops, formatting or nested placeholder syntax; the tool only performs simple text substitution.',
    ],
    [
      'Are my template and values uploaded?',
      'No. Placeholder detection and substitution happen in your browser tab, and the output can be copied or downloaded without sending data to a server.',
    ],
  ],
});
