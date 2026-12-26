import { defineFaqs } from './defineFaqs';

export const WEB_FAQS = defineFaqs({
  'qr-generator': [
    [
      'What can I encode in a QR code here?',
      'The input accepts any text string that fits in a QR code. Preset buttons fill a URL, a Wi-Fi login string (WIFI:T:WPA;S:Network;P:Password;;) or an email mailto link. You can type other text or structured strings directly; the generator does not build them from separate form fields.',
    ],
    [
      'Can I customise the QR code appearance and error correction?',
      'Yes. Set foreground and background colours, a pixel size from 150 to 600 in steps of 50, and an error correction level from L to H. L is lowest and H is highest; higher levels add more redundancy but fit less content.',
    ],
    [
      'Which file formats can I download?',
      'Both PNG and SVG are available. The PNG has a transparent-free background using your chosen light colour, while the SVG keeps the same colours as vector artwork. Test the downloaded file with the scanner you expect people to use.',
    ],
    [
      'Do the QR codes expire or have a scan limit?',
      'No. The code is a static image that encodes your text directly, so it has no expiry date, scan counter or redirect through NOVA. If you encode a link, its destination only works while that URL stays valid and under your control.',
    ],
    [
      'Why is my QR code hard to scan?',
      'Low contrast between foreground and background, a small print size or very long content can all make scanning unreliable. Choose a high-contrast pair, increase the size and error correction, and test with a phone camera. If the content is too long, the preview shows an error and you need to shorten it.',
    ],
  ],
  'url-parser': [
    [
      'Which parts of a URL does the inspector show?',
      'It breaks the address into protocol, hostname, port, pathname, hash fragment and a table of query parameters with their values. A default port is shown as "(default)" and an absent fragment as "(none)".',
    ],
    [
      'How does the Clean URL option remove tracking?',
      'It deletes the parameters utm_source, utm_medium, utm_campaign, utm_term, utm_content, fbclid, gclid and ref, then rebuilds the URL with the remaining query values and fragment. Other parameters are kept, so inspect the table if you need a stricter cleanup.',
    ],
    [
      'Why does the parser say my URL is invalid?',
      'It uses the browser URL API, which needs a complete address with a scheme such as https://. An address without a protocol or with spaces in the wrong place fails to parse; add the missing parts and check for typos.',
    ],
    [
      'Can URL Parser shorten a link or visit the page?',
      'No. It only splits and displays the URL in the browser and makes no network request. Use a link shortener or open the address separately if you need those actions.',
    ],
    [
      'Does the parser decode query values?',
      'The parameter table comes from URLSearchParams, so percent-encoded values are displayed decoded while the raw search string is kept in the parsed URL. Repeated keys appear as separate rows.',
    ],
  ],
  'meta-tag-generator': [
    [
      'Which tags are included in the generated HTML?',
      'The snippet contains a title element, meta title and description, Open Graph tags for type, URL, title, description and image, and Twitter Card tags for summary_large_image, URL, title, description and image.',
    ],
    [
      'Why is there no canonical link tag in the output?',
      'The label "Canonical URL" is used only to fill og:url and twitter:url. The generator does not write a <link rel="canonical"> element, so add that tag yourself when your page needs one.',
    ],
    [
      'Does the generator enforce title and description length limits?',
      'It shows counters and warns above 60 characters for the title and 160 for the description, but it does not shorten or block longer values. Search engines and social platforms can truncate text at different widths, so treat those numbers as guidance.',
    ],
    [
      'Can I preview how the link will look on Google or Facebook?',
      'No. The page builds the tag block only; it does not render a live search result or social card. Paste the tags into a test page or use the platform sharing debugger for a preview.',
    ],
    [
      'Are my values escaped safely? What is missing?',
      'Title and attribute values are HTML-escaped before they are inserted into the snippet. The generator does not include JSON-LD, robots directives, favicons or validation of the URLs, so review those parts separately.',
    ],
  ],
  'hex-color-tools': [
    [
      'How does the live text preview calculate its contrast ratio?',
      'For each text and background hex pair, the tool converts the colours to relative luminance using the sRGB gamma formula, then computes (lighter luminance + 0.05) ÷ (darker luminance + 0.05). The ratio updates live as you edit either colour.',
    ],
    [
      'Which WCAG levels and thresholds does it check?',
      'It reports WCAG 2.1 AA pass at 4.5:1 for normal text and 3:1 for large text, and AAA pass at 7:1 for normal text and 4.5:1 for large text. The badges show each result next to a live text preview.',
    ],
    [
      'Which colour formats can I enter?',
      'The pickers output six-digit hex colours, and the checker accepts three-digit and six-digit hex values. Other formats such as rgb(), hsl() or named colours are not parsed.',
    ],
    [
      'Can it check text over a gradient, image or semi-transparent background?',
      'No. It compares one foreground colour with one solid background colour. Gradients, photos, transparency and hover states need separate checks at their worst-case colour pairings.',
    ],
    [
      'Does the Live Contrast Checker send colours to a server?',
      'No. The contrast calculation runs in local JavaScript in the browser tab, so your colour choices are not uploaded.',
    ],
  ],
  'robots-txt-generator': [
    [
      'Which robots.txt directives does the generator support?',
      'It creates one User-agent group with one Disallow line per path you enter, plus an optional Sitemap URL. It does not support Allow rules, multiple user-agent groups, crawl-delay or other directives; add them by hand after copying if needed.',
    ],
    [
      'What happens if I leave the Disallow list empty?',
      'The output includes a bare "Disallow:" line, which allows crawlers to access every path. To block everything, enter a single slash (/) as the Disallow path instead.',
    ],
    [
      'Does a Disallow rule remove a page from Google?',
      'No. robots.txt asks crawlers not to fetch a path; it is not an access control or a noindex directive. Search engines may still list a blocked URL if other sites link to it. Use a noindex meta tag or remove public links when you need a page out of search results.',
    ],
    [
      'How should I format the agent, paths and sitemap URL?',
      'Enter a user agent such as * or Googlebot, list disallowed paths one per line, and use a full URL for the Sitemap field. Paths are normalised to start with a slash; blank lines in the path list are ignored.',
    ],
    [
      'Where do I put the generated file?',
      'Copy the output and upload it as /robots.txt at the root of your site, then check it in a browser. The generator processes everything locally and does not upload or publish the file for you.',
    ],
  ],
  'sitemap-xml-generator': [
    [
      'How do I enter URLs for the sitemap?',
      'Paste one complete http or https URL per line. Entries are split on whitespace, and the builder rejects relative addresses or other protocols with an error naming the invalid entry.',
    ],
    [
      'Can each URL have its own change frequency and priority?',
      'No. The form has one change frequency choice (daily, weekly, monthly or yearly) and one priority choice (0.3, 0.5, 0.8 or 1.0), applied to every URL in the file. For per-page values or lastmod dates, edit the generated XML manually.',
    ],
    [
      'Does the generator escape special characters in URLs?',
      'Yes. The XML builder escapes &, <, > and double quotes in the location values before wrapping them in <loc> tags. Each URL is validated with the browser URL API first.',
    ],
    [
      'Will a sitemap guarantee that Google indexes my pages?',
      'No. Priority and change frequency are hints and search engines can ignore them. The tool only builds the XML; upload the file to your site and submit it in Google Search Console, and check that the URLs return valid pages.',
    ],
    [
      'Does the sitemap builder check that my pages are live?',
      'No. It validates URL syntax and builds the XML locally, but it does not fetch the addresses, verify the domain or confirm that each page exists. Broken or redirected URLs need to be checked separately.',
    ],
  ],
  'utm-builder': [
    [
      'Which UTM parameters are required?',
      'utm_source, utm_medium and utm_campaign are required and must not be blank. utm_term and utm_content are optional; leave them empty if you do not need them. The builder shows an error when a required field or URL is invalid.',
    ],
    [
      'What happens to parameters already present on the destination URL?',
      'Existing parameters with the same utm_ names are replaced by the values you enter, or removed when an optional field is blank. Other query parameters and the URL fragment are preserved, and the browser URL API encodes the values.',
    ],
    [
      'Can I tag a relative link or a non-http address?',
      'No. The destination must be a full http or https URL. The tool parses it with the URL API and returns an error for relative paths, missing protocols or malformed addresses.',
    ],
    [
      'Does the builder track clicks or shorten the link?',
      'No. It only constructs a campaign URL in your browser. There is no redirect, analytics collection or shortening step, and the resulting link works with whatever analytics platform reads the UTM parameters.',
    ],
  ],
});
