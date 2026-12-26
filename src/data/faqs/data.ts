import { defineFaqs } from './defineFaqs';

export const DATA_FAQS = defineFaqs({
  'csv-viewer': [
    [
      'Does CSV Viewer handle commas and line breaks inside quoted fields?',
      'Yes. It uses the shared CSV parser, so a comma, doubled quote or line break inside a quoted field stays in one cell. An unclosed quote produces a line-numbered parsing error so you can fix the source text.',
    ],
    [
      'Why does CSV Viewer show a header or row-width error?',
      'The first row is always treated as the header and header names must not be empty. Each data row must fit the header width and cannot contain more columns than the header. Check the reported line and correct the extra comma or quoted field.',
    ],
    [
      'Can I sort, edit or export the table?',
      'No. The table is read-only for checking data; there is no sorting, column filter, editing or export. Use a dedicated CSV transformer tool from the same suite if you need to reshape or save the rows.',
    ],
    [
      'How does the table search work?',
      'The search box does a case-insensitive substring match across every cell and updates the "Showing X of Y rows" count. It does not support regular expressions, column-specific filters or fuzzy matching; wide tables scroll horizontally.',
    ],
    [
      'Is my CSV uploaded when I preview it?',
      'No. Parsing and searching happen in the browser tab, and the pasted CSV is not saved after the page is closed or reloaded.',
    ],
  ],
  'chart-generator': [
    [
      'What CSV layout does Chart Generator expect?',
      'Paste CSV with a header row and two columns: labels in the first column and numeric values in the second. Extra columns are ignored, rows with empty labels are skipped and values are read with parseFloat. Only one series is drawn.',
    ],
    [
      'Which chart types and colours can I choose?',
      'Choose Bar, Line, Area or Donut, set a title and pick one of five preset colours for the bar, line or area chart. Donut charts generate their own slice colours instead. There are no axis labels, custom colour picker or saved chart settings.',
    ],
    [
      'How are negative or non-numeric values handled?',
      'Values are parsed as numbers and clamped at zero, so negative, empty or non-numeric entries become zero. Donut charts drop zero-value slices; for accurate charts, clean the CSV or convert negatives to positive magnitudes before pasting.',
    ],
    [
      'What is the difference between SVG and PNG export?',
      'SVG export serialises the chart as scalable vector XML, which is sharp at any size and easy to style in a slide or report. PNG export renders a 920 × 520 image on a white background, suitable for pasting into documents that do not accept SVG.',
    ],
    [
      'Does my spreadsheet data leave the browser?',
      'No. Parsing, chart layout and file export happen locally in the browser. The CSV and generated image are not uploaded or stored.',
    ],
  ],
  'yaml-to-json': [
    [
      'Which YAML features does the converter support?',
      'It reads a practical subset: mappings, sequences, quoted strings, numbers, booleans and null, using two-space indentation. Tabs and anchors or aliases are rejected with a message, so replace them with spaces and expanded values.',
    ],
    [
      'Why do I get an indentation error in my YAML?',
      'Each nested block must be indented consistently relative to the line above, and a list item must line up with its parent key. Check the reported line for mixed tabs and spaces, extra indentation or a dash that does not align.',
    ],
    [
      'Will values keep their original types in the JSON output?',
      'Unquoted numbers, true/false and null become JSON numbers, booleans and null, while quoted values become strings. Quote a value that looks like a number or boolean if you need it to stay text. The output is indented JSON with two spaces.',
    ],
    [
      'Does YAML to JSON upload my configuration?',
      'No. The conversion runs in your browser tab, and the output can be copied or downloaded without sending the YAML to a server.',
    ],
  ],
  'json-to-yaml': [
    [
      'What YAML formatting does the converter produce?',
      'It writes block-style YAML with two-space indentation. Empty arrays become [], empty objects become {}, and strings are left unquoted unless quoting is needed for spaces, special characters or values that look like numbers, booleans or null.',
    ],
    [
      'Can it convert nested objects and arrays of objects?',
      'Yes. Objects and arrays are handled recursively. A list of objects is written with each dash on its own line followed by the indented keys, and nested arrays are indented by another two spaces.',
    ],
    [
      'Why are some strings wrapped in quotes?',
      'The writer adds quotes when a plain YAML scalar would be ambiguous or invalid: a string that looks like a number or boolean, has leading or trailing spaces, contains characters outside the safe set, or includes a colon-space or hash pattern. That keeps the YAML readable back as the same value.',
    ],
    [
      'What happens if my input is not valid JSON?',
      'The page shows an error and produces no YAML. Check for trailing commas, single quotes or unquoted keys, and paste a complete JSON value. Valid conversion happens locally in the browser.',
    ],
  ],
  'csv-to-xml': [
    [
      'How do my CSV columns become XML elements?',
      'The first CSV row supplies the column names, and each later row becomes one child element with the name you enter for the row element. Each column becomes a nested element named after its header; duplicate or unsafe header names are adjusted so the XML stays valid.',
    ],
    [
      'What names are allowed for the root and row elements?',
      'Both names must be valid XML names: start with a letter or underscore, then use only letters, digits, underscores, hyphens, dots or colons. Invalid names or empty fields stop the conversion with an error naming the problem.',
    ],
    [
      'Are special characters in CSV values escaped?',
      'Yes. Ampersands, angle brackets and other XML-sensitive characters in header names and cell values are escaped in the output. The CSV reader also handles quoted commas, quotes and line breaks inside cells, and mismatched row widths are reported.',
    ],
    [
      'Can it create attributes, namespaces or nested elements?',
      'No. The output is a flat two-level structure: one root, one row element per CSV row and one child element per column. There are no attributes or configurable namespaces; use a full XML mapper or transform the result further if you need that structure.',
    ],
    [
      'Is my CSV sent anywhere during conversion?',
      'No. The XML is built in your browser tab and can be copied or downloaded as a file.',
    ],
  ],
  'xml-to-csv': [
    [
      'How does XML to CSV choose rows and columns?',
      'It searches the XML tree for every element matching the record element name you enter, then takes the distinct child element names across those records as the CSV header. Each record becomes a row, with missing fields left empty.',
    ],
    [
      'What happens to repeated child tags or attributes?',
      'When one record has several child elements with the same name, their text values are joined with a semicolon and a space in one cell. Attributes are not exported as columns; move the data into child elements if you need it in the CSV.',
    ],
    [
      'Why does it say no record elements were found?',
      'The record element name is case-sensitive and must match the tag used for each row, such as row or item. The tool also needs each record to contain at least one child element; check the name and look at the line-numbered XML error if parsing stopped earlier.',
    ],
    [
      'Does XML to CSV handle malformed XML?',
      'It parses the input with the browser XML parser and reports problems with a line number, including unknown entities or mismatched closing tags. Check that ampersands are written as &amp; and every opened tag is closed.',
    ],
    [
      'Is the parsed XML kept on a server?',
      'No. The XML is processed locally in the browser and the resulting CSV is available to copy or download.',
    ],
  ],
  'ini-to-json': [
    [
      'How are sections and keys represented in the JSON result?',
      'Each [section] becomes an object of key-value pairs. Keys that appear before any section heading go under a "default" object, and section or key names are trimmed. Every value is written as a JSON string rather than converted to a number or boolean.',
    ],
    [
      'Which separators and comments are recognised?',
      'Key lines can use = or : between the key and value. Lines beginning with ; or # are treated as comments and skipped, as are blank lines. A non-empty line with neither a section heading nor a separator raises an error.',
    ],
    [
      'Can I keep numeric ports as numbers in JSON?',
      'Not with this converter; port=8080 produces "8080" as text. Convert the fields after exporting if your application needs numbers, or keep them as strings when the receiving code parses them itself.',
    ],
    [
      'Does INI to JSON upload my config file?',
      'No. The parser runs in the browser tab, and both input and output stay local to the page.',
    ],
  ],
  'json-to-ini': [
    [
      'How does a JSON object become INI sections?',
      'Top-level object values become [section] blocks and their keys become key=value lines. Scalar top-level values are collected under a [default] section so the file remains valid INI.',
    ],
    [
      'Can sections contain nested objects or arrays?',
      'Keep section values flat. Nested objects and arrays are converted to text with JavaScript String(), which can produce "[object Object]" or comma-joined arrays. Flatten nested data first if you need meaningful INI values.',
    ],
    [
      'Are numbers and booleans preserved as typed values?',
      'No. INI stores text, so numbers and booleans are written as their string forms, and null becomes "null". The output uses plain key=value lines with blank lines between sections and no comments.',
    ],
    [
      'Why does JSON to INI report invalid JSON?',
      'The input must be a complete JSON object with double-quoted keys and strings. Check for trailing commas, single quotes or a top-level array, which this converter does not accept.',
    ],
  ],
  'properties-to-json': [
    [
      'Are dotted keys turned into nested JSON objects?',
      'No. Dotted names stay as flat keys, so server.port=8080 becomes {"server.port": "8080"}. This matches Java properties files, where dots are part of the key name rather than structure.',
    ],
    [
      'Which separators and comments does Properties to JSON accept?',
      'A key and value can be separated by = or :. Blank lines and lines starting with # or ! are skipped. Every value is kept as a string after trimming; a line without a separator stops the conversion with an error.',
    ],
    [
      'Does it decode escape sequences in property values?',
      'The converter keeps values as plain trimmed text and does not interpret Java-style escapes such as \\n or \\uXXXX. If your properties file relies on those escapes, decode them in your application or preprocess the text.',
    ],
    [
      'Where is the conversion performed?',
      'In your browser tab only. The pasted properties text and JSON output are not sent to a server.',
    ],
  ],
  'json-to-properties': [
    [
      'How are nested JSON objects written to properties?',
      'Nested objects are flattened with dot-separated keys: {"server":{"port":8080}} becomes server.port=8080. Arrays are not expanded into indexed keys; they are written as a comma-joined string value.',
    ],
    [
      'What happens to numbers, booleans, null and arrays?',
      'All leaf values become text. Numbers and booleans use their normal string forms, null becomes the word null and arrays use the default JavaScript comma-joined representation. Strings containing a backslash or newline are escaped for the properties format.',
    ],
    [
      'Are keys with spaces or separators escaped?',
      'Nested paths are joined with dots, while a key that already contains characters such as =, : or spaces is emitted as-is. Avoid those characters in keys if the properties consumer is strict, or edit the generated line.',
    ],
    [
      'Does JSON to Properties run locally?',
      'Yes. The JSON is parsed and formatted in the browser tab, and the output can be copied or downloaded without any upload.',
    ],
  ],
  'jsonl-to-json': [
    [
      'What counts as one JSON Lines record?',
      'Each non-blank line must contain one complete JSON value, such as an object or array. The converter parses every line separately and collects the values into a single JSON array, preserving line order.',
    ],
    [
      'How are blank lines and Windows line endings handled?',
      'Blank or whitespace-only lines are skipped, and CRLF line endings are normalised before splitting. A UTF-8 byte order mark at the start is removed so it does not break the first record.',
    ],
    [
      'Why does JSONL to JSON report a line number?',
      'Because each line is parsed on its own, one malformed line stops the conversion with its line number. Look for a trailing comma, unclosed brace, or a pretty-printed object split across several lines; JSON Lines needs the whole value on one line.',
    ],
    [
      'Is the file processed privately?',
      'Yes. Parsing happens in the browser tab, and the resulting JSON is not uploaded or saved by the page.',
    ],
  ],
  'json-to-jsonl': [
    [
      'What input does JSON to JSONL require?',
      'Paste a non-empty JSON array. Each array item is serialised as compact JSON on its own line, so the output has one value per line with no pretty-printing spaces.',
    ],
    [
      'Can each item be an object, array or scalar?',
      'Yes. Any JSON value in the array is accepted and written compactly on a single line. Nested objects and arrays stay on that line as part of the same record.',
    ],
    [
      'Why does a single JSON object fail?',
      'The converter expects an array because JSON Lines is a stream of records. Wrap a single object in square brackets, for example [{"a":1}], or use one line per object yourself. An empty array also produces an error.',
    ],
    [
      'Does JSON to JSONL send my data anywhere?',
      'No. The conversion runs locally in the browser, and the output can be copied or downloaded as a text file.',
    ],
  ],
  'fixed-width-to-csv': [
    [
      'How do I specify column widths?',
      'Enter positive whole character counts separated by commas or spaces, such as 10,20,8. The widths are applied from the start of each line in order, and each slice is trimmed before being written as a CSV cell.',
    ],
    [
      'What happens if a line is shorter or longer than the total width?',
      'Short lines are padded with empty cells so every CSV row has the same number of columns. A line longer than the sum of the widths stops the conversion with its line number so trailing data is not silently lost.',
    ],
    [
      'Does it treat the first line as a header?',
      'No. Every non-empty line is cut using the same widths, including the first line. If your fixed-width text has a header row, it simply becomes the first CSV row.',
    ],
    [
      'Can fixed-width fields contain leading spaces I need to keep?',
      'Trimmed cells remove leading and trailing spaces from each slice. For values where padding is significant, adjust the column boundaries or keep the value inside a wider field so trimming does not change it.',
    ],
    [
      'Is my fixed-width data uploaded?',
      'No. The text is split locally in your browser tab.',
    ],
  ],
  'csv-to-fixed-width': [
    [
      'How does the converter choose column widths?',
      'Each column is padded to the length of its longest value, including the header row, so all rows line up. Columns are separated by two spaces and trailing spaces at the end of each line are removed.',
    ],
    [
      'What is the difference between left and right alignment?',
      'Left alignment pads values on the right, which suits names and text. Right alignment pads on the left, which lines up numbers by their last digit. Pick the alignment before running the conversion.',
    ],
    [
      'Does CSV to Fixed Width keep quoted fields in one column?',
      'Yes. The CSV reader handles quoted fields with commas, quotes and line breaks before padding each column. Header and row widths are checked, and an empty data set or a row with extra columns produces an error.'
    ],
    [
      'Can I set a custom column width or delimiter?',
      'No. Widths are automatic and the separator is fixed at two spaces. If a downstream system needs fixed widths in a different unit or delimiter, adjust the generated text after copying.',
    ],
  ],
  'tsv-to-json': [
    [
      'What does TSV to JSON expect in the first row?',
      'The first row is the header and must contain non-empty column names separated by tabs. Each following row becomes a JSON object whose keys are those headers and whose values are the tab-separated cells.',
    ],
    [
      'Are numbers converted or kept as text?',
      'All values stay as strings, so leading zeros such as 0042 are preserved and numeric-looking columns are not coerced. Convert fields in your code if you need numbers or booleans.',
    ],
    [
      'How are quoted cells and row widths handled?',
      'The tab parser supports quoted cells containing tabs or line breaks. Data rows must match the header width, and at least one data row is required; otherwise the tool reports an error.',
    ],
    [
      'Does my TSV leave the browser?',
      'No. The parsing and JSON formatting run locally, and you can copy or download the result.',
    ],
  ],
  'json-to-tsv': [
    [
      'Which JSON input shapes are accepted?',
      'Paste a JSON array of objects, or a single object which is treated as a one-row table. Primitives, empty arrays and arrays containing non-object items are rejected because they cannot form a header and row.',
    ],
    [
      'How are columns chosen when objects have different keys?',
      'The header collects every key found across the objects in first-seen order. A row that lacks a key gets an empty cell for that column, and values are written in the same column order.',
    ],
    [
      'What happens to tabs, newlines and nested values?',
      'Tabs and newlines inside cell values are replaced with spaces so each record stays on one line. Nested objects and arrays are serialised as JSON text inside their cell.',
    ],
    [
      'How do I keep the TSV output from JSON to TSV?',
      'The conversion happens in the browser; copy the output or download it as a TSV file before leaving the page.'
    ],
  ],
  'csv-column-picker': [
    [
      'How do Keep and Drop modes differ?',
      'Keep these columns outputs only the columns you list, in the CSV order. Drop these columns removes the listed names and keeps all the others. The header row is rebuilt from the remaining columns.',
    ],
    [
      'Are column names case-sensitive and how do I separate them?',
      'Names are matched without regard to case, so Name and name refer to the same column. Separate multiple names with commas, semicolons or new lines, and quote names that contain those separators in the CSV header.',
    ],
    [
      'Why does it report an unknown column?',
      'A listed name did not match any header in the CSV. The error lists the available columns so you can fix the typo. The tool also refuses a choice that would remove every column from the result.',
    ],
    [
      'Are quoted fields and row widths preserved?',
      'The shared CSV parser handles quoted commas and quotes, and the output is rebuilt as proper CSV. Rows that have more columns than the header are flagged before selection.',
    ],
    [
      'Does the picker send my CSV to a server?',
      'No. Column selection runs in your browser tab, and nothing is uploaded.',
    ],
  ],
});
