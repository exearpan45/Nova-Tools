import { defineFaqs } from './defineFaqs';

export const SECURITY_FAQS = defineFaqs({
  'password-generator': [
    [
      'How long can a generated password be?',
      'Use the length slider to choose between 8 and 64 characters; the default is 18. Longer passwords add more entropy. The displayed estimate multiplies the length by the log base 2 of the selected character pool.',
    ],
    [
      'What character types can I include?',
      'You can turn uppercase letters, lowercase letters, numbers and symbols on or off. Keep at least one set selected. The generator includes at least one character from every selected set before filling the rest, then shuffles the result.',
    ],
    [
      'How are the passwords randomised?',
      'The generator uses the browser Web Crypto API through crypto.getRandomValues() and rejection sampling so each character is chosen without modulo bias. It does not use Math.random().',
    ],
    [
      'Does changing an option keep the same password?',
      'No. Moving the length slider or toggling a character set regenerates the password immediately so the shown value always matches the active options. Use the refresh button to replace a password without changing settings.',
    ],
    [
      'Are generated passwords saved or sent anywhere?',
      'The page generates them in the browser tab and does not store them in cookies, local storage or a server. Copying a password puts it on your clipboard, so paste it into your password manager and clear the clipboard if you are on a shared device.',
    ],
  ],
  'password-strength-checker': [
    [
      'How is the entropy score estimated?',
      'Entropy is length × log2(character-pool size), where the pool comes from the lowercase, uppercase, number and symbol groups present. It is an upper bound, not a Shannon entropy measurement, and is halved for very few unique characters or capped for common passwords.',
    ],
    [
      'Which weaknesses appear in the checklist?',
      'The checklist tests for at least 12 characters, lowercase, uppercase, numbers, symbols, no spaces, absence from a built-in common-password list, no run of the same character three times and no simple sequence such as 1234, abcd or qwerty.',
    ],
    [
      'Why does a long password sometimes get a low rating?',
      'A common password or a simple sequence lowers the rating regardless of length, and using only a few distinct characters also reduces the estimate. Passwords with fewer than eight characters stay in the weaker bands.',
    ],
    [
      'Is the offline guess estimate a real cracking time?',
      'No. It is a coarse band from seconds to centuries derived from the entropy estimate. Real cracking speed depends on how the password was stored, the attack hardware and password reuse, so use the score as a quick warning rather than a guarantee.',
    ],
    [
      'Does typing a password send it anywhere?',
      'The password is evaluated locally in the browser tab with masked input and is not submitted or saved by the page. Avoid testing a real production password on any website you do not trust; a similar throwaway password is enough to learn from the checklist.',
    ],
  ],
  'checksum-generator': [
    [
      'Can I calculate a SHA-256 checksum for a file?',
      'This page hashes the text string you type or paste into the Data String field; it does not accept file uploads. To check a downloadable file, use your operating system checksum command or a file hashing utility instead.',
    ],
    [
      'How do I verify an expected SHA-256 hash?',
      'Paste the expected 64-character hash into the Expected Hash field. The page compares it with the computed SHA-256 digest and shows whether they match. Upper or lower case is accepted and surrounding spaces are ignored.',
    ],
    [
      'Why does the page reject my expected hash?',
      'SHA-256 hashes must contain exactly 64 hexadecimal characters (0–9 and a–f). A shorter value, a hash prefix or a stray internal space triggers an error; paste the complete digest from the source.',
    ],
    [
      'Does a matching checksum prove the source is trustworthy?',
      'It proves the text matches the digest you supplied. If the expected hash came from the same untrusted place, it adds no safety. Compare against a digest published by the vendor or another trusted channel.',
    ],
    [
      'Is the text hashed on a server?',
      'No. The SHA-256 calculation uses the browser Web Crypto API locally, and the text and expected hash are not submitted to a server by this page.',
    ],
  ],
  'text-encrypt-decrypt': [
    [
      'How does Text Encrypt & Decrypt protect my text?',
      'It derives a 256-bit AES-GCM key from your passphrase with PBKDF2-SHA-256 (310,000 rounds), generates a fresh 16-byte salt and 12-byte IV, encrypts the UTF-8 text and returns a Base64 payload with a NOVA1 header. Decryption uses the same passphrase and verifies the GCM authentication tag.',
    ],
    [
      'Can I recover the text if I forget the passphrase?',
      'No. There is no password recovery, backdoor or server-side key. Without the original passphrase the payload cannot be decrypted, and GCM authentication fails if the ciphertext was modified.',
    ],
    [
      'Why is the encrypted output different each time for the same text?',
      'Each encryption generates a new random salt and a new IV, which are stored inside the Base64 payload. Different randomness produces a different ciphertext even with the same passphrase, so you must share the whole output and use the same passphrase to decrypt.',
    ],
    [
      'Can I encrypt a file or a very large document?',
      'The tool works on text entered in the textarea, not on file uploads, and large text must fit in the field. It is intended for short messages, notes or secrets; use dedicated file encryption software for whole files.',
    ],
    [
      'Are my plaintext and passphrase sent to a server?',
      'Encryption and decryption run in the browser tab with the Web Crypto API. The page does not upload the text or passphrase, but your browser extensions, clipboard and the channel you use to share the ciphertext still matter. Use a long, unique passphrase and send it through a different channel.',
    ],
  ],
  'random-password': [
    [
      'What is a memorable passphrase and how do I use it?',
      'A passphrase joins several words into one longer secret that is easier to remember and type than a random symbol string. Use its own passphrase for a password manager or a device unlock, and avoid reusing it across services.',
    ],
    [
      'How does Memorable Passphrase Generator differ from the Workshop passphrase tool?',
      'This version lets you pick 3 to 8 words and separate them with a hyphen, dot, underscore or space, with no digits or case options. The NOVA Workshop Passphrase Generator offers 3 to 10 words and can append a two-digit number.',
    ],
    [
      'How much entropy does the generated passphrase have?',
      'Words are drawn from a 64-word list, so each word adds 6 bits: 4 words give about 24 bits and 8 words about 48 bits, as shown in the estimate. That list is small compared with diceware lists, so use the maximum word count for valuable accounts or generate a random password instead.',
    ],
    [
      'Are generated passphrases stored in my browser?',
      'No. They are created with crypto.getRandomValues() in the tab and are not saved to local storage or sent to a server. Copying puts the phrase on your clipboard; regenerate or clear the clipboard when you finish.',
    ],
  ],
  'hmac-generator': [
    [
      'Which hash algorithms can I use for HMAC?',
      'Choose SHA-1, SHA-256, SHA-384 or SHA-512. SHA-256 or stronger is the better choice for new work; SHA-1 is kept for compatibility with existing systems that still require it.',
    ],
    [
      'What formats can the signature be copied in?',
      'The HMAC output can be shown and copied as hexadecimal or Base64. Select the format after entering your message and secret key, then generate the signature.',
    ],
    [
      'Is an HMAC the same as encrypting a message?',
      'No. HMAC is a keyed signature that lets someone with the same secret key check that a message was not changed and came from a key holder. It does not hide the message; use Text Encrypt & Decrypt when you need confidentiality.',
    ],
    [
      'Where is my secret key processed?',
      'The browser Web Crypto API imports the key in memory and signs the UTF-8 message; the page does not save the key. For real systems, use a long random key delivered through a secure channel and never reuse a human password as an HMAC secret.',
    ],
  ],
  'crc32-checksum': [
    [
      'What is the CRC-32 value useful for?',
      'CRC-32 is a quick check for accidental changes in text or data. It produces an 8-character hexadecimal value from the UTF-8 bytes, which is handy for detecting typos or transmission errors, but it is not a security hash.',
    ],
    [
      'Can I upload a file to calculate its CRC-32?',
      'No. This tool computes the checksum from text entered in the field. For files, use a file checksum utility; copying bytes as text can also change line endings or encoding.',
    ],
    [
      'Does CRC-32 protect against deliberate tampering?',
      'No. CRC-32 is easy to forge and is not collision resistant, so it cannot prove authenticity. Use the Checksum Generator with SHA-256, or the HMAC Generator when a secret key is needed.',
    ],
    [
      'Why does the same text always give the same CRC-32?',
      'The algorithm processes the UTF-8 bytes with the standard CRC-32 lookup table, so identical byte sequences always produce the same value. A different character, space or line ending changes the result.',
    ],
  ],
  'pin-generator': [
    [
      'How many digits can a PIN have?',
      'Choose between 4 and 12 digits per PIN. A 4-digit PIN fits many phone and card flows; longer numeric codes give more combinations but must be supported by the system that asks for the PIN.',
    ],
    [
      'How many PINs can I generate at once and can they start with zero?',
      'You can generate 1 to 50 codes in one batch. Leave "Allow a leading zero" checked to keep codes such as 0482; turn it off when the receiving system strips or rejects leading zeros.',
    ],
    [
      'Are the PINs cryptographically random?',
      'Yes. Each digit comes from the browser cryptographic random generator via randomInt(10), with rejection sampling to avoid bias. They are not derived from a default seed or Math.random().',
    ],
    [
      'Is a numeric PIN strong enough on its own?',
      'Only as a second factor or for a system with rate limiting and lockout. Short PINs have few combinations and should not replace a strong password for online accounts; the page also warns against birthdays, years and repeated patterns.',
    ],
  ],
  'username-generator': [
    [
      'How are the username suggestions built?',
      'The generator combines a random adjective from 16 choices with a random noun from 16 choices, then adds your chosen separator and optional trailing digits. Capitalise each word if you want a CamelCase-style name.',
    ],
    [
      'Which separator and digit options are available?',
      'Pick underscore, hyphen, dot or no separator, and add 0, 2, 3 or 4 trailing digits. With no separator, the adjective and noun run together, so the result can be harder to read.',
    ],
    [
      'Can the same username appear twice in one batch?',
      'Duplicates in the generated batch are removed with a Set before display, so the list contains distinct ideas. Ask for up to 50 names; if you need fewer repeats, generate another batch and mix choices.',
    ],
    [
      'Does the generator check whether a username is available?',
      'No. It only creates name ideas. Availability, length limits allowed characters and reserved names differ by service, so check the target platform before you commit to a suggestion.',
    ],
  ],
});
