import { defineFaqs } from './defineFaqs';

export const DESIGN_FAQS = defineFaqs({
  'gradient-generator': [
    [
      'Can I create a gradient with more than three colours?',
      'No. The generator always uses exactly three colour stops. Choose a linear or radial type, set the angle for linear gradients, pick the three colours and copy the background declaration. For extra stops or conic and repeating gradients, edit the copied CSS by hand.',
    ],
    [
      'Why is the angle slider hidden when I choose Radial?',
      'The radial option always produces a circle centred in the element, so an angle would have no effect. Switch back to Linear to reveal the 0–360° angle control.',
    ],
    [
      'Does the Gradient Generator check whether text is readable on the gradient?',
      'No. It only previews the blend and writes the CSS. Contrast can change across the gradient, so test the actual text placement, or check representative colour pairs with the Live Contrast Checker.',
    ],
    [
      'Is the copied CSS compatible with older browsers?',
      'The output is a standard background declaration with no vendor prefixes. Linear and radial gradients are supported in current browsers; for very old browsers, provide a solid background colour fallback before the gradient rule.',
    ],
  ],
  'box-shadow-generator': [
    [
      'Which shadow values can I adjust?',
      'You can set Offset X and Y from -50px to 50px, Blur radius from 0px to 100px and Spread from -30px to 50px. The preview card updates as you move the sliders, and the matching box-shadow declaration is written to the CSS box.',
    ],
    [
      'Can I change the shadow colour or add an inset shadow?',
      'The current interface has no colour picker or inset toggle; it uses rgba(0, 0, 0, 0.3) and a normal outer shadow. After copying, edit the colour value or add the word inset before the offsets if you need those variants.',
    ],
    [
      'What does the generated box-shadow code contain?',
      'It outputs one box-shadow declaration in the order offset-x, offset-y, blur, spread and colour, for example: box-shadow: 0px 10px 25px -5px rgba(0, 0, 0, 0.3);. Paste it into your stylesheet and add a semicolon if you combine it with other rules.',
    ],
    [
      'Can I make a multi-layer shadow with this tool?',
      'The tool writes a single shadow layer. To stack shadows, add comma-separated declarations in CSS after copying; each extra layer needs its own offsets, blur, spread and colour.',
    ],
  ],
  'border-radius-generator': [
    [
      'Can I set different radii for each corner?',
      'Not in the current interface. This tool shows a single radius slider from 0px to 32px and outputs a single border-radius value. For asymmetric corners, edit the copied rule and enter four values in top-left, top-right, bottom-right, bottom-left order.',
    ],
    [
      'What CSS does the Border Radius Generator produce?',
      'It produces button-style CSS that includes background-color, color, padding, border-radius, font-weight and a transition rule. The radius value comes from the slider; the remaining values match the preview and can be adjusted after pasting.',
    ],
    [
      'Can I change the label and colours in the preview?',
      'Yes. The label text, background colour and text colour fields edit the preview. They are shared with the CSS Button Generator layout, so the preview may show a button while you are testing corner roundness.',
    ],
    [
      'Does it warn me when text contrast is too low?',
      'No. The preview does not evaluate accessibility. Use the Live Contrast Checker on your chosen text and background colours before shipping the component.',
    ],
  ],
  'glassmorphism-generator': [
    [
      'Which values control the frosted glass effect?',
      'Backdrop Blur sets the blur from 0px to 40px, Background Opacity sets the white layer from 5% to 90%, and Border Opacity sets the 1px border from 0% to 80%. All three update the preview and generated CSS immediately.',
    ],
    [
      'Does the generated CSS include a Safari prefix?',
      'Yes. The output includes both backdrop-filter and -webkit-backdrop-filter, along with the background and border declarations. Copy the full block so Safari and WebKit-based browsers get the blur effect.',
    ],
    [
      'Can I tint the glass with a colour other than white?',
      'The preview and CSS use white with adjustable alpha. To tint the panel, change the red, green and blue values in both rgba() declarations after copying; the border uses the same white base.',
    ],
    [
      'What if backdrop-filter is not supported in a browser?',
      'Some older or less common browsers ignore backdrop-filter, leaving only the translucent background. Provide a more opaque fallback background or a solid surface so text stays readable when blur is unavailable.',
    ],
  ],
  'css-button-generator': [
    [
      'What button properties can I customise?',
      'You can edit the button label, background colour, text colour and border radius from 0px to 32px. The preview reflects these choices, and the CSS box shows background-color, color, padding, border-radius, font-weight and a transition rule.',
    ],
    [
      'Can I set different padding or hover styles?',
      'The current controls do not expose padding or hover states. Padding is fixed at 12px 24px in the copied CSS, and the transition rule has no matching :hover or :active block. Add those rules yourself if you need them.',
    ],
    [
      'Why does the preview change on hover when the copied CSS has no hover rule?',
      'The preview element uses utility classes for its own hover and active effects. Those classes are not included in the CSS snippet, so the pasted rule will look static unless you add hover and focus styles for your project.',
    ],
    [
      'Does the generator make my button accessible?',
      'It does not test colour contrast, focus outlines or semantics. Check your foreground and background colours with the Live Contrast Checker, keep a visible focus style and use a real button element where the action belongs.',
    ],
  ],
});
