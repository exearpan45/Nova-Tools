import type { ToolDefinition } from '../types';

/**
 * Search-depth pass 3 (SEO Recovery 3.0).
 *
 * Hand-written use cases and limitations for pages that shipped without them.
 * Every bullet describes behaviour that exists in the tool handler today. The
 * compact `u` / `l` arrays become `useCases` and `limitations` at the bottom of
 * this file; `h` replaces `howToUse` where the older page had only one or two
 * steps or vague instructions.
 */
type DepthEntry = {
  /** Use cases (render as "When to use it"). */
  u: string[];
  /** Limitations and compatibility notes. */
  l: string[];
  /** Optional replacement instructions. */
  h?: string[];
  /** Optional extra guide slugs for this tool. */
  g?: string[];
};

const ENTRIES: Record<string, DepthEntry> = {};

Object.assign(ENTRIES, {
  /* ── Calculators ─────────────────────────────────────────────────────── */
  'calculator': {
    g: ['use-finance-calculators-for-pricing-and-loans', 'use-ask-nova-to-find-tools'],
    u: [
      'Checking a multi-step arithmetic expression without opening a spreadsheet.',
      'Working out a quick total or split while keeping a tape of recent answers.',
      'Testing an operator-precedence question with parentheses on a phone or laptop.',
    ],
    l: [
      'Evaluates arithmetic with the Shunting-yard algorithm, so expressions use numbers, + − × ÷, percentages and parentheses rather than variables or functions.',
      'History entries last for the current page only; a reload clears the tape.',
      'Results use JavaScript number precision and display rounding, so very long decimals are shortened.',
    ],
  },
  'temperature-converter': {
    u: [
      'Switching a recipe oven temperature from Celsius to Fahrenheit while cooking.',
      'Converting a weather or lab reading into Kelvin for a science assignment.',
      'Checking a fridge, freezer or body-temperature figure against the three scales at once.',
    ],
    l: [
      'Handles Celsius, Fahrenheit and Kelvin only; Rankine and Réaumur are not offered.',
      'Values below absolute zero are rejected or highlighted rather than converted as real temperatures.',
      'The benchmark rows are fixed reference points for reading the scale, not a log of your own entries.',
    ],
  },
  'gst-calculator': {
    u: [
      'Adding GST to a quoted base price before sending an invoice to a client.',
      'Extracting the tax already included in a gross receipt so the taxable value is clear.',
      'Splitting the tax on a sale into its CGST and SGST halves for a tax summary.',
    ],
    l: [
      'One tax rate is applied to one amount at a time; a mixed-rate invoice needs separate calculations.',
      'The central and state shares are shown as equal halves, so inter-state IGST or compensation cess is not modelled.',
      'Amounts are rounded for display and no currency symbol is fixed by the tool.',
    ],
  },
  'emi-calculator': {
    u: [
      'Comparing the monthly payment on two loan amounts before choosing a lender.',
      'Checking how much interest a longer tenure adds to a home, car or personal loan.',
      'Estimating the total repayment to put in a monthly budget plan.',
    ],
    l: [
      'Assumes a fixed interest rate and equal monthly instalments using the standard EMI formula.',
      'Processing fees, insurance, prepayments and changing rates are not included.',
      'The tenure is entered in whole months, and the display rounds currency values.',
    ],
  },
  'date-difference-calculator': {
    u: [
      'Counting the nights or calendar days between a booking start and end date.',
      'Seeing how many weekdays a project window contains before setting deadlines.',
      'Checking how far away an event is in weeks and leftover days.',
    ],
    l: [
      'Uses plain calendar dates with no time-zone handling or partial days.',
      'Only Saturday and Sunday are classed as weekend days, and public holidays are not subtracted.',
      'The result describes the gap between the two picked dates; it is not a working-day scheduler.',
    ],
  },
  'roman-numeral-converter': {
    u: [
      'Writing a year in Roman numerals for a plaque, tattoo draft or quiz question.',
      'Decoding a chapter number printed as a Roman numeral in a book or legal document.',
      'Checking homework answers for numbers up to 3999.',
    ],
    l: [
      'Accepts whole numbers from 1 to 3999 only; zero, negatives and numbers above 3999 are outside the standard notation used here.',
      'Uses standard subtractive forms such as IV and IX, with no overline notation for larger values.',
      'Roman input must use valid numeral characters and a legal value; arbitrary letter strings are rejected.',
    ],
  },
  'profit-margin-calculator': {
    u: [
      'Checking the gross margin on a product before setting its shelf price.',
      'Seeing both margin and markup for the same sale so a 20% margin is not confused with 20% markup.',
      'Reviewing whether a discount still leaves a workable profit.',
    ],
    l: [
      'Margin divides profit by the selling price while markup divides by cost, so the two percentages deliberately differ.',
      'Shipping, payment fees, taxes and overheads are not included unless you build them into the cost or price.',
      'A selling price of zero makes the margin undefined; enter a positive price.',
    ],
  },
  'markup-calculator': {
    u: [
      'Turning a wholesale cost into a retail price at a chosen markup.',
      'Checking the profit and the resulting margin on a quote before it is sent.',
      'Comparing a supplier markup with the margin a shop needs to cover costs.',
    ],
    l: [
      'Applies one flat markup to the cost you enter; it does not model tiered pricing or quantity breaks.',
      'The margin shown is a result of the markup, not a second input.',
      'Taxes and selling fees are excluded, and a negative markup is not a valid discount.',
    ],
  },
  'target-selling-price': {
    u: [
      'Finding the price that gives a planned margin on a known product cost.',
      'Working backwards from a margin target when setting prices for a catalogue.',
      'Checking the profit left on each unit before running a promotion.',
    ],
    l: [
      'A target margin of 100% or more is rejected because cost divided by one minus the margin cannot give a finite price.',
      'The calculation assumes the cost figure is complete and excludes taxes, shipping and marketplace fees.',
      'It solves for one price from one margin; it does not compare several price points.',
    ],
  },
  'sales-tax-calculator': {
    u: [
      'Adding a single sales-tax rate to a net price for an invoice or receipt.',
      'Working out the tax portion on a purchase before paying.',
      'Checking a till total against the tax rate charged in a shop.',
    ],
    l: [
      'Applies one tax rate to the amount you enter, with no compound or tiered tax rules.',
      'The rate is a percentage you type; local exemptions and rounding rules are not built in.',
      'It only adds tax. Use Reverse Tax Calculator when the total already includes the tax.',
    ],
  },
  'reverse-tax-calculator': {
    u: [
      'Separating the net price and tax inside a tax-inclusive receipt or invoice.',
      'Checking how much tax was paid on a purchase for a bookkeeping entry.',
      'Recovering the pre-tax amount before entering it into an expense claim.',
    ],
    l: [
      'Divides the inclusive total by one plus the rate, which assumes a single tax rate applies to the whole amount.',
      'A rate that would divide by zero or a negative value cannot produce a net amount.',
      'The result is a mathematical split and does not confirm any tax rule or rate set by an authority.',
    ],
  },
  'discount-stack-calculator': {
    u: [
      'Checking the final price when a coupon applies on top of a seasonal sale.',
      'Seeing why 20% off then 10% off is 28% off rather than 30% off.',
      'Calculating the total saving on a cart with more than one percentage discount.',
    ],
    l: [
      'Each percentage applies to the price left after the previous discount, so the order matters only when fixed amounts are involved.',
      'Enter percentage discounts separated by commas; buy-one-get-one deals and fixed cash vouchers are not modelled.',
      'Tax and shipping are calculated after the discounts elsewhere; this page stops at the discounted price.',
    ],
  },
  'invoice-total-calculator': {
    u: [
      'Totalling a simple invoice with several quantity-priced lines before sending it.',
      'Applying a discount, then tax, then shipping in the same order as a real sales document.',
      'Checking by hand that an invoice subtotal and grand total agree.',
    ],
    l: [
      'Tax applies after the discount and shipping is added after tax; other orderings are not offered.',
      'Each line holds a quantity and one unit price, with no per-line tax rates, units or fractional quantities.',
      'The output is plain figures without a currency symbol, currency conversion or payment terms.',
    ],
  },
  'invoice-due-date-calculator': {
    u: [
      'Adding net 30, net 14 or another day-based payment term to an invoice date.',
      'Checking how many days remain before an invoice becomes due.',
      'Working out a due date for a client that pays a fixed number of calendar days after billing.',
    ],
    l: [
      'Counts calendar days from the invoice date, so weekends and public holidays are included unless you adjust the term.',
      'Terms expressed in weeks or months can be converted to days beforehand; the tool takes days as its input.',
      'The days-left figure compares the due date with today on your device and is not a legal payment calculation.',
    ],
  },
  'late-fee-calculator': {
    u: [
      'Estimating the late charge on an overdue invoice at a monthly percentage.',
      'Checking a supplier statement that charges a simple monthly fee for late payment.',
      'Working out what an overdue balance has grown to before deciding on a payment plan.',
    ],
    l: [
      'Uses a 30-day month and simple interest, so the fee does not compound day by day.',
      'It applies one monthly rate for the whole overdue period, without tiers, grace days or caps.',
      'The result is an estimate from the figures you enter, not a legal or accounting determination.',
    ],
  },
  'commission-calculator': {
    u: [
      'Working out a sales commission on a deal before checking a payslip.',
      'Estimating total pay when a base salary and a percentage commission both apply.',
      'Comparing commission on two sale values at the same rate.',
    ],
    l: [
      'Uses one flat percentage of the sale value, with no tiers, accelerators, quotas or clawbacks.',
      'The base salary is optional and is simply added to the commission; tax and deductions are not applied.',
      'The commission is based on the sale value you enter, not on the collected or profit amount.',
    ],
  },
  'salary-hike-calculator': {
    u: [
      'Checking the new annual and monthly salary after an offered raise.',
      'Seeing how much extra a 5% or 12% hike adds over a year.',
      'Comparing two raise offers before accepting one.',
    ],
    l: [
      'Divides the annual salary by twelve for the monthly figure and does not adjust for bonuses or allowances.',
      'Only a single percentage raise is applied; taxes, pension and other deductions are left out.',
      'The tool works in the salary unit you enter and adds no currency symbol.',
    ],
  },
  'payroll-deduction-calculator': {
    u: [
      'Estimating take-home pay from gross monthly pay, a pension rate and a tax rate.',
      'Checking how a pension contribution lowers taxable pay before tax is applied.',
      'Comparing two pension rates to see the monthly difference in take-home pay.',
    ],
    l: [
      'Calculates pension first and then tax on the pay left over; it does not use income-tax slabs or allowances.',
      'Only two deductions are available, so health insurance, loans and other payroll items must be worked out separately.',
      'The figures describe the monthly pay you enter, with no annual reconciliation or employer contribution.',
    ],
  },
  'straight-line-depreciation': {
    u: [
      'Spreading the cost of a machine or vehicle evenly across its useful life.',
      'Checking the yearly depreciation charge for a small business asset register.',
      'Estimating the book value after one or more years under the straight-line method.',
    ],
    l: [
      'Charges the same amount every full year and does not model a mid-year purchase or disposal.',
      'The asset stops depreciating at the salvage value you enter and does not go below it.',
      'It covers one asset at a time and applies no tax rules or section allowances.',
    ],
  },
  'declining-balance-depreciation': {
    u: [
      'Applying a fixed percentage to the remaining book value of an asset each year.',
      'Seeing how a declining-balance schedule differs from an even straight-line charge.',
      'Estimating early-year book values for equipment that loses value quickly.',
    ],
    l: [
      'The rate is applied to the opening book value each year and never takes the value below zero.',
      'It does not switch to straight-line depreciation or use a salvage value floor.',
      'Full-year periods are assumed, with no partial-year convention.',
    ],
  },
  'loan-payment-summary': {
    u: [
      'Seeing the monthly payment, total interest and total repayment on a fixed-rate loan.',
      'Checking how the interest total changes when you change the term in months.',
      'Comparing a car loan quote with a bank calculator before signing.',
    ],
    l: [
      'Uses the standard amortising payment formula with a fixed annual rate and whole months.',
      'A zero rate is handled as a simple division of the loan amount; fees, insurance and prepayments are excluded.',
      'It reports totals only and does not produce a full month-by-month amortisation schedule.',
    ],
  },
  'npv-calculator': {
    u: [
      'Checking whether a project clears a required discount rate before investing.',
      'Comparing two sets of future cash flows using the same discount rate.',
      'Seeing how a negative NPV changes when the discount rate is raised.',
    ],
    l: [
      'The first value is treated as the initial investment at year zero and is not discounted.',
      'Cash flows are entered as one yearly list, so irregular dates or monthly flows need converting first.',
      'A single constant discount rate is used, and the result is a calculation rather than investment advice.',
    ],
  },
  'future-value-calculator': {
    u: [
      'Projecting how a lump sum grows at a fixed annual rate over several years.',
      'Comparing yearly and monthly compounding for the same quoted rate.',
      'Estimating the interest earned on a one-time deposit before choosing a savings product.',
    ],
    l: [
      'Works on a single present amount with no regular deposits or withdrawals.',
      'The rate and compounding frequency stay fixed for the whole term; inflation, fees and taxes are not included.',
      'The result is a mathematical projection, not a guaranteed return.',
    ],
  },
  'present-value-calculator': {
    u: [
      'Finding what a future amount is worth today at a chosen discount rate.',
      'Checking the lump sum that would grow into a target amount in a set number of years.',
      'Comparing a future payout with a smaller amount offered now.',
    ],
    l: [
      'Discounts one future lump sum and does not handle annuities or recurring payments.',
      'Assumes one constant annual rate and whole years, with no inflation or risk adjustment.',
      'It is the inverse of the future-value formula, so the two tools agree for the same inputs.',
    ],
  },
  'rental-yield-calculator': {
    u: [
      'Comparing gross and net rental yield on a property before making an offer.',
      'Checking how yearly running costs reduce the return on a buy-to-let.',
      'Comparing two properties with different rents, values and cost bills.',
    ],
    l: [
      'Gross yield uses yearly rent before costs; net yield subtracts the yearly costs you enter.',
      'Mortgage payments, vacancy periods, purchase taxes and one-off purchase costs are not included unless you add them to costs.',
      'The result is a simple income yield, not a full cash-flow or tax forecast.',
    ],
  },
  'cac-calculator': {
    u: [
      'Measuring the average cost to win one new customer in a period.',
      'Checking customer acquisition cost after a marketing campaign before scaling spend.',
      'Comparing the cost of two campaigns when both bring in new customers.',
    ],
    l: [
      'Divides the total spend you enter by the number of new customers won in the same period.',
      'It needs at least one new customer; the period and what counts as spend are up to you to keep consistent.',
      'It does not include customer retention or separate acquisition from other business costs.',
    ],
  },
  'ltv-calculator': {
    u: [
      'Estimating the revenue and profit a customer brings over their time with a business.',
      'Checking how much could be spent to acquire a customer while staying profitable.',
      'Comparing lifetime value between two customer segments with different order values.',
    ],
    l: [
      'Multiplies average order value by yearly order count and years retained, so it assumes those figures stay steady.',
      'The margin LTV uses the gross margin percentage you enter; fixed costs and discounting are not modelled.',
      'The output is a planning estimate and not a forecast of any individual customer.',
    ],
  },
  'churn-rate-calculator': {
    u: [
      'Measuring the share of customers lost during a month or other period.',
      'Turning a churn rate into an average customer lifetime for planning.',
      'Comparing churn before and after a retention change.',
    ],
    l: [
      'Divides customers lost by the number of customers at the start of the period, with no adjustment for signups during the period.',
      'Average lifetime is one divided by the churn rate in the same period, a simple approximation.',
      'Zero lost customers is handled separately because the rate would otherwise be zero and lifetime undefined.',
    ],
  },
  'conversion-rate-calculator': {
    u: [
      'Finding the percentage of visitors who completed a purchase or signup.',
      'Checking how many visitors one conversion represents so a traffic goal is realistic.',
      'Comparing conversion before and after a landing-page change.',
    ],
    l: [
      'Uses the visitor and conversion counts you enter; it does not connect to analytics or deduplicate sessions.',
      'The result assumes the conversion count belongs to the same visitor group as the visitor count.',
      'Conversions above visitors are not meaningful for this ratio, and the tool reports the arithmetic rather than a target.',
    ],
  },
  'roas-calculator': {
    u: [
      'Measuring return on ad spend before deciding whether to raise a campaign budget.',
      'Finding the break-even ROAS for a product with a known gross margin.',
      'Comparing ROAS and profit on a campaign after a discount changes the margin.',
    ],
    l: [
      'ROAS divides the revenue attributed to ads by ad spend; the margin input is used for break-even and profit only.',
      'It relies on the revenue and spend you enter and does not attribute conversions across channels.',
      'Other business costs such as salaries and tools are outside the calculation.',
    ],
  },
  'eoq-calculator': {
    u: [
      'Choosing a regular order quantity that balances ordering cost and holding cost.',
      'Checking how many orders a year the economic order quantity implies.',
      'Comparing EOQ before and after a supplier changes its order charge.',
    ],
    l: [
      'Uses the classic square-root EOQ model with steady demand and constant costs.',
      'Quantity discounts, minimum order quantities and storage limits are not included.',
      'The order quantity is rounded to the nearest whole unit for display, while the unrounded value is also shown.',
    ],
  },
  'reorder-point-calculator': {
    u: [
      'Setting the stock level that should trigger the next purchase order.',
      'Checking reorder levels after lead times or daily sales change.',
      'Explaining safety stock to a team that wants a simple reorder rule.',
    ],
    l: [
      'Adds lead-time demand and safety stock using the average daily demand you enter.',
      'Demand variability is not modelled; the safety stock figure has to be chosen separately.',
      'It covers one product at a time and assumes lead time is measured in whole days.',
    ],
  },
  'inventory-turnover-calculator': {
    u: [
      'Checking how many times a year stock is sold and replaced.',
      'Converting turnover into days of stock for an inventory report.',
      'Comparing stock efficiency across two periods or product groups.',
    ],
    l: [
      'Divides cost of goods sold by average inventory and converts days using a 365-day year.',
      'Both figures come from your input, so the result depends on how you calculate average inventory.',
      'It is a single ratio only, with no valuation method or category breakdown.',
    ],
  },
  'cash-runway-calculator': {
    u: [
      'Estimating how many months a business can operate at its current burn rate.',
      'Checking runway after a fundraise or a change in monthly spending.',
      'Comparing two burn scenarios in a budget review.',
    ],
    l: [
      'Divides cash on hand by the net monthly burn you enter, so it assumes spending stays constant.',
      'A zero or negative burn is reported as no limited runway rather than a very large number.',
      'One-off costs, incoming revenue and timing of payments are not modelled.',
    ],
  },
  'price-per-unit-comparator': {
    u: [
      'Checking whether a larger pack is cheaper per kilogram, litre or item.',
      'Comparing two supermarket offers before choosing at the shelf.',
      'Confirming whether a bulk order really beats the regular size.',
    ],
    l: [
      'Compares two packs only and expects both sizes in the same unit.',
      'It does not account for quality, waste, shipping or loyalty discounts.',
      'The cheaper-per-unit message is only about value; a size of zero cannot be priced.',
    ],
  },

  /* ── Utility converters ──────────────────────────────────────────────── */
  'unit-converter': {
    u: [
      'Converting a recipe or shipment weight between kilograms and pounds.',
      'Checking a room or land measurement in square feet, square metres, acres or hectares.',
      'Translating a fuel or drink volume from litres to gallons or cups.',
    ],
    l: [
      'Covers length, mass, area and volume only; temperature, speed and pressure have their own converters.',
      'Conversions use fixed standard factors and round the displayed result, so very small decimals lose trailing digits.',
      'Area and volume use the linear unit conversions squared and cubed, not a separate survey or US dry measure.',
    ],
  },
  'data-converter': {
    u: [
      'Checking why a 1 TB drive shows about 931 GiB in an operating system.',
      'Converting a file size from MiB to MB for a storage plan or upload limit.',
      'Comparing RAM or backup totals that mix binary and decimal prefixes.',
    ],
    l: [
      'Uses base-2 (1024) for binary prefixes and base-10 (1000) for decimal prefixes, shown as two distinct modes.',
      'It converts storage size only and does not count filesystem overhead or compression.',
      'Values are rounded for display to the chosen precision.',
    ],
  },
  'time-converter': {
    u: [
      'Turning 90 minutes into hours and decimal days for a timesheet.',
      'Converting milliseconds from a log into seconds and minutes.',
      'Checking how many weeks a duration represents before planning a schedule.',
    ],
    l: [
      'Uses an average month of about 30.4 days and a 365-day year, so calendar months vary from the shown value.',
      'It converts durations only and does not add or subtract dates.',
      'Fractional input is accepted, while the displayed values are rounded.',
    ],
  },

  /* ── Security and encoding ───────────────────────────────────────────── */
  'checksum-generator': {
    u: [
      'Fingerprinting a short piece of text before and after a transfer to spot changes.',
      'Checking a SHA-256 value supplied for a licence key, token or test vector.',
      'Confirming that two people hashing the same text get the same digest.',
    ],
    l: [
      'Hashes the text string in the input box; it is not a file upload hasher. Use File Hash Checker for files.',
      'Supports SHA-256 only, so MD5 or SHA-1 values from another system will not match.',
      'The result is a one-way digest and cannot recover the original text.',
    ],
  },
  'random-password': {
    u: [
      'Creating a memorable passphrase for a password manager or device login.',
      'Generating a few backup phrases before choosing one and storing it safely.',
      'Making a shared team passphrase with a chosen separator.',
    ],
    l: [
      'Draws words from a fixed built-in word list and supports 3 to 8 words, not custom words or full sentences.',
      'It generates and shows the passphrase; it does not save, sync or test it against breach lists.',
      'Memorability is a human factor; review whether the phrase suits your account rules before using it.',
    ],
  },
  'text-encrypt-decrypt': {
    u: [
      'Encrypting a short private note before sending it through a chat or email.',
      'Securing a recovery note or licence detail with a shared passphrase.',
      'Decrypting a Base64 ciphertext that was produced by this same tool.',
    ],
    l: [
      'The passphrase is not stored, so losing it makes the ciphertext unrecoverable; there is no password reset.',
      'Ciphertext is Base64 text and is not hidden; anyone who sees it can try to guess the passphrase.',
      'It handles text only and is not a replacement for encrypted file storage or secure messaging.',
    ],
  },

  /* ── Web and colour checks ───────────────────────────────────────────── */
  'qr-generator': {
    g: ['create-and-test-website-qr-codes', 'make-a-wifi-qr-code-safely'],
    u: [
      'Making a scannable code for a website, menu, event or contact detail.',
      'Printing a Wi-Fi network code so guests can join without typing the password.',
      'Adding a direct QR code to a poster or flyer without a tracking redirect.',
    ],
    l: [
      'The code is a static snapshot of the text you enter; changing the destination means generating a new code.',
      'No analytics, expiry or redirect service is added, so scans cannot be counted here.',
      'Very long text produces a denser code that needs a larger print size; test the final size with a phone camera.',
    ],
  },
  'url-parser': {
    u: [
      'Reading the query parameters hidden in a long marketing or tracking link.',
      'Checking the host, path and port of a URL before adding it to a document.',
      'Copying a clean link with UTM and common tracking tokens removed.',
    ],
    l: [
      'Needs an absolute URL with a scheme such as https://; a bare domain without a scheme may not parse.',
      'The tool decomposes the address in the page and does not open it, so it cannot confirm the page exists.',
      'Stripping removes recognised tracking parameters only; other query keys stay in the clean URL.',
    ],
  },
  'hex-color-tools': {
    u: [
      'Checking whether button text is readable on its background before shipping a design.',
      'Testing a pair of brand colours against WCAG AA and AAA contrast targets.',
      'Comparing two candidate text colours on a dark or light surface.',
    ],
    l: [
      'Checks two solid HEX colours and reports the ratio; transparency and layered backgrounds are not composited.',
      'Pass or fail badges compare the ratio with WCAG thresholds for normal and large text.',
      'It checks colour contrast only and does not audit font size, spacing or the rest of an accessibility review.',
    ],
  },
});

Object.assign(ENTRIES, {
  /* ── PDF document and print planning ────────────────────────────────── */
  'pdf-page-numberer': {
    u: [
      'Numbering the pages of a combined report or contract before sending it out.',
      'Adding "Page 1 of 12" labels to a scan so a printed copy stays in order.',
      'Starting numbering at a chosen value when a document continues from an earlier file.',
    ],
    l: [
      'Stamps Helvetica text on every page in sequence; custom fonts, colours and separate numbering ranges are not offered.',
      'The position, start number and label style apply to the whole file, so a cover page or section restart needs its own run.',
      'The tool writes a new PDF and never changes the original file on your disk.',
    ],
  },
  'pdf-bates-numberer': {
    u: [
      'Adding sequential Bates numbers such as CASE-000123 to a bundle of records.',
      'Numbering exhibits or discovery pages with a fixed prefix and zero-padded counter.',
      'Stamping a suffix code on every page for an internal filing reference.',
    ],
    l: [
      'The counter runs across every page in the file; skipping pages or numbering several ranges in one pass is not supported.',
      'The stamp uses Helvetica text and a bottom-right position, with no custom font or colour controls.',
      'Prefix and suffix are kept exactly as typed, so check them before stamping a large batch.',
    ],
  },
  'pdf-page-size-report': {
    u: [
      'Checking whether a PDF mixes A4 and US Letter pages before printing it.',
      'Listing the page dimensions of a scan in millimetres and points for a print order.',
      'Spotting a landscape page in an otherwise portrait document.',
    ],
    l: [
      'Reads the MediaBox of each page only; CropBox, TrimBox and BleedBox values are not reported.',
      'Paper names are the closest standard match, so a custom size shows the nearest name next to its measured dimensions.',
      'The report describes the file only and does not resize, rotate or repair any page.',
    ],
  },
  'pdf-page-number-preview': {
    u: [
      'Testing a numbering pattern before stamping a real PDF file.',
      'Checking how {n} and {total} expand for a long document.',
      'Sharing the planned label list with a colleague for approval.',
    ],
    l: [
      'Builds the label list only; it does not take a PDF or produce a stamped file.',
      'Only the {n} and {total} placeholders are replaced, and the start number is the single value you enter.',
      'The preview shows label text only, not its position or font on the page.',
    ],
  },
  'pdf-print-margin-calculator': {
    u: [
      'Working out the printable area of a sheet before laying out a PDF.',
      'Checking whether a wide table still fits after printer margins are removed.',
      'Comparing the printable space of two paper sizes in millimetres.',
    ],
    l: [
      'Applies one uniform subtraction to each side you enter, so a larger binding edge needs its own margin value.',
      'Uses standard paper sizes or a custom width and height; printer-specific non-printable zones are not built in.',
      'Margins are entered in millimetres, and a result with no positive space is reported as an error.',
    ],
  },
  'pdf-booklet-page-order': {
    u: [
      'Planning the sheet order for a folded booklet printed on a home or office printer.',
      'Checking which page pairs face each other before sending a booklet to a print shop.',
      'Deciding between duplex and single-sided printing for a small zine or programme.',
    ],
    l: [
      'Pads the page count to a multiple of four, so the plan includes blank pages at the end.',
      'Lists sheet pairs only; it does not reorder the PDF or create a booklet file.',
      'Assumes one folded booklet from one sheet stack and does not handle signatures or saddle-stitch offsets.',
    ],
  },
  'pdf-page-scale-calculator': {
    u: [
      'Finding the shrink percentage needed to fit an A4 PDF on a US Letter sheet.',
      'Checking how much white space a fitted page leaves at the edges.',
      'Planning a consistent scale factor before printing a mixed-size document.',
    ],
    l: [
      'Applies one uniform scale to both sides, so stretch-to-fill printing is not modelled.',
      'Fit inside keeps the whole page visible while fill crops or overflows; the result is the factor, not a rescaled file.',
      'Works from the two page sizes you enter and does not read the original PDF.',
    ],
  },
  'pdf-pages-per-sheet-calculator': {
    u: [
      'Planning a 2-up or 4-up handout so the text stays readable after printing.',
      'Checking the largest grid that fits a sheet with a chosen gap between pages.',
      'Estimating the page count after printing lecture slides several per sheet.',
    ],
    l: [
      'Assumes every page has the same size and orientation, so a mixed PDF needs separate planning.',
      'Divides the usable sheet area by the page size plus the gap you enter and rounds down, without testing mixed layouts.',
      'Reports the grid and scale only; it does not change the PDF print settings for you.',
    ],
  },
  'pdf-print-bleed-calculator': {
    u: [
      'Working out the full document size after adding bleed to a trimmed flyer or book cover.',
      'Checking the safe area left after bleed and margins before placing artwork.',
      'Confirming the trim and bleed figures a printer asked for in millimetres.',
    ],
    l: [
      'Adds the same bleed amount to every side, so a printer that wants different bleed per edge needs a manual size.',
      'Reports the document size and safe area only; it does not add bleed boxes to a PDF file.',
      'Bleed, trim and margins are entered in millimetres.',
    ],
  },
  'pdf-metadata-editor': {
    u: [
      'Setting a clear title and author on a report before filing or sharing it.',
      'Adding keywords and a subject so a document is easier to find in a reader or archive.',
      'Correcting creator or producer text copied from a template or scanner.',
    ],
    l: [
      'Writes the document information fields only; XMP metadata streams, bookmarks and page labels are not changed.',
      'The original file stays unchanged, and the modification date is updated only when you select that option.',
      'Password-protected or damaged PDFs may fail to open; the tool saves a fresh copy with the new values.',
    ],
  },
  'pdf-page-comparison': {
    u: [
      'Checking whether two versions of a report have the same page sizes and rotation.',
      'Comparing the title, author and page count of a source file with a reprint.',
      'Finding the page where a mixed-size PDF differs from the expected layout.',
    ],
    l: [
      'Compares page count, page dimensions, rotation and information fields only.',
      'It does not compare page text, images or rendered pixels, so content edits are not detected.',
      'Differences are listed page by page; the tool does not merge or fix either document.',
    ],
  },
  'pdf-blank-page-detector': {
    u: [
      'Finding empty pages in a scanned or exported PDF before removing them.',
      'Separating image-only pages from pages that carry selectable text.',
      'Checking a merged document for accidental blank sheets.',
    ],
    l: [
      'Uses pdf.js to look for selectable text and image drawing operations, so pages with only vector drawings may need a manual check.',
      'A page with an image but no text is reported as image-only, not blank.',
      'No OCR is used, so text inside scanned images is not recognised and pages are not deleted automatically.',
    ],
  },

  /* ── Data format converters ─────────────────────────────────────────── */
  'yaml-to-json': {
    u: [
      'Turning a Docker Compose or CI config snippet into JSON for a tool or API test.',
      'Converting a small settings file so it can be validated with a JSON formatter.',
      'Checking the structure of YAML notes before sharing them with a developer.',
    ],
    l: [
      'Reads a YAML subset with mappings, sequences, quoted strings, numbers, booleans and null only.',
      'Tabs and anchors are rejected with a message, so use spaces and plain values.',
      'Converts the text you paste only; it does not fetch files or validate against a schema.',
    ],
  },
  'json-to-yaml': {
    u: [
      'Making a JSON config easier to read in a repository or deployment file.',
      'Preparing a small settings object for a YAML-based tool.',
      'Sharing a readable version of an API response with a teammate.',
    ],
    l: [
      'Strings that look like numbers, booleans or null are quoted so the YAML reads back the same.',
      'Output uses a fixed block style; custom indentation, comments and multiple YAML documents are not offered.',
      'The input must be valid JSON first, so syntax errors stop the conversion.',
    ],
  },
  'csv-to-xml': {
    u: [
      'Wrapping a spreadsheet export in simple XML elements for an import step.',
      'Producing a small XML feed from a list of products or contacts.',
      'Checking how a CSV header maps to element names before writing a script.',
    ],
    l: [
      'The header row becomes child element names, with configurable root and row element names.',
      'All values are written as text; numbers, dates and attributes are not inferred.',
      'Nested XML structures and schema validation are not generated.',
    ],
  },
  'xml-to-csv': {
    u: [
      'Pulling repeated records out of an XML export into a spreadsheet-friendly CSV.',
      'Converting a small product or invoice XML feed for review in a data table.',
      'Checking an XML response shape before writing a parser.',
    ],
    l: [
      'You must enter the record element name; the tool does not guess which repeated tag holds each row.',
      'The header comes from the first record, and fields missing in later records become empty cells.',
      'Input must be well-formed XML for the browser parser, and values are written as text.',
    ],
  },
  'ini-to-json': {
    u: [
      'Reading a desktop app or tool configuration file as JSON for a script.',
      'Converting a simple server or theme settings file into a structured object.',
      'Inspecting the sections of a legacy INI file without a text editor.',
    ],
    l: [
      'Section names become top-level keys, and keys before the first section go under "default".',
      'All values stay as strings, so numbers and booleans need converting afterwards.',
      'Supports comments starting with ; or #; nested sections are not part of the INI format here.',
    ],
  },
  'json-to-ini': {
    u: [
      'Writing a simple INI settings file from a JSON object.',
      'Turning app defaults stored as JSON into a config file for a desktop tool.',
      'Producing [section] headers and key=value lines for a legacy service.',
    ],
    l: [
      'Top-level objects become [section] headers, while plain top-level values go under [default].',
      'Only one level of sections is produced, so deeply nested objects do not map cleanly.',
      'The input must be a JSON object at the top level, not an array.',
    ],
  },
  'properties-to-json': {
    u: [
      'Converting a Java .properties file into JSON for a modern tool or test.',
      'Reading key=value settings into a structured object for review.',
      'Checking escaped characters and comments in a properties file.',
    ],
    l: [
      'Supports = and : separators, comments and escaped characters.',
      'Keys stay exactly as written, so dotted keys are not expanded into nested objects.',
      'Every value stays text; numeric or boolean types are not inferred.',
    ],
  },
  'json-to-properties': {
    u: [
      'Writing a .properties file from a flat or nested JSON object.',
      'Preparing key=value settings for a Java service or legacy application.',
      'Turning app configuration into dotted keys that a properties loader expects.',
    ],
    l: [
      'Nested objects are flattened with dots, so the output loses the original hierarchy.',
      'Values are escaped for the properties format; comments and key ordering options are not offered.',
      'Input must be a JSON object at the top level.',
    ],
  },
  'jsonl-to-json': {
    u: [
      'Turning a log export of JSON Lines into a JSON array for analysis.',
      'Reading a machine-learning dataset file as one JSON list.',
      'Checking each line of a JSONL file for syntax errors with the reported line number.',
    ],
    l: [
      'Each line must hold one complete JSON value, so pretty-printed multi-line objects are rejected.',
      'Blank lines are skipped, and a bad line stops the run with its line number.',
      'The output keeps the original line order in a single JSON array.',
    ],
  },
  'json-to-jsonl': {
    u: [
      'Preparing a JSON array for a tool that reads JSON Lines, such as a log or data pipeline.',
      'Splitting a list of records into one compact line per item.',
      'Reducing a pretty-printed dataset to line-by-line records for streaming.',
    ],
    l: [
      'Requires a JSON array at the top level, and each item is written as one compact line with no extra spaces.',
      'Pretty-printing is removed, so the visual layout of the original file is not kept.',
      'Nested objects and arrays stay inside their item line; the tool does not flatten them.',
    ],
  },
  'fixed-width-to-csv': {
    u: [
      'Converting a legacy bank or mainframe report into CSV for a spreadsheet.',
      'Reading column-aligned text where fields are separated by spaces only.',
      'Turning a fixed-width log export into rows another tool can open.',
    ],
    l: [
      'Widths are character counts you type, such as 10,20,8, and must match the source layout exactly.',
      'Short lines are padded so every row has the same columns; ragged records are not detected.',
      'Assumes one fixed layout for all rows and writes every field as text.',
    ],
  },
  'csv-to-fixed-width': {
    u: [
      'Making a CSV file line up in a plain-text report or email.',
      'Preparing column-aligned text for an older system that expects fixed positions.',
      'Reading a small table in a text editor without a spreadsheet.',
    ],
    l: [
      'Column widths come from the longest value in each column, so one long value widens the whole column.',
      'Padding uses spaces only, with a left or right alignment choice and no custom width or truncation.',
      'A quoted cell that contains a newline breaks the aligned layout, so clean such cells first.',
    ],
  },
  'tsv-to-json': {
    u: [
      'Converting a spreadsheet copy-paste of tab-separated rows into JSON objects.',
      'Reading a TSV export with codes or IDs while keeping leading zeros.',
      'Preparing tab-separated data for an API test or script.',
    ],
    l: [
      'Needs a header row, and values stay as text so leading zeros are kept.',
      'Assumes one record per line with tab separators; quoted tabs and multi-line cells are not handled.',
      'Numbers and booleans are not converted from their text form.',
    ],
  },
  'json-to-tsv': {
    u: [
      'Pasting JSON records into a spreadsheet as tab-separated columns.',
      'Preparing a TSV block for a report or data import.',
      'Turning an array of objects into a table that a spreadsheet can split on tabs.',
    ],
    l: [
      'Requires a JSON array of objects at the top level; each object becomes one row.',
      'Tabs and newlines inside values are replaced with spaces so the table stays valid.',
      'Values are written as text, so formatting from the JSON source is not preserved.',
    ],
  },
  'csv-column-picker': {
    u: [
      'Removing extra columns from an export before sharing or importing it.',
      'Keeping only the columns a chart or database table needs.',
      'Dropping private or unused fields from a CSV without editing it by hand.',
    ],
    l: [
      'Names are matched without case, and unknown names are reported so a typo does not pass silently.',
      'Selecting or dropping uses header names only, so a blank or duplicate header cell is hard to target.',
      'The input needs a header row, and rows are copied as text without changing values.',
    ],
  },
});

Object.assign(ENTRIES, {
  /* ── CSS and design generators ──────────────────────────────────────── */
  'box-shadow-generator': {
    u: [
      'Tuning a card or dialogue shadow with sliders before pasting the CSS into a stylesheet.',
      'Making a lifted button or floating panel look softer without guessing offset and blur values.',
      'Comparing an inset shadow with a normal outer shadow on the same preview card.',
    ],
    l: [
      'Produces one box-shadow declaration per setting; layered shadows need separate declarations added by hand.',
      'The colour control offers one solid colour and opacity, with no gradient or multiple-spread controls.',
      'The preview shows the shadow on a sample card only, so check it against your own element size and background.',
    ],
  },
  'border-radius-generator': {
    u: [
      'Giving a card or button rounded corners with one CSS border-radius value.',
      'Trying a pill shape before setting the radius on a real component.',
      'Copying a ready border-radius declaration into a stylesheet or design token file.',
    ],
    l: [
      'Uses one slider that sets the corner curvature; each corner is not controlled separately here.',
      'The generated CSS is a single border-radius declaration with pixel values, not a percentage or elliptical slash syntax.',
      'Previews use sample button and card shapes, so the radius still needs checking on your own layout.',
    ],
  },
  'glassmorphism-generator': {
    u: [
      'Creating a frosted glass card for a landing page or dashboard header.',
      'Tuning backdrop blur, background opacity and border translucency together before shipping.',
      'Copying CSS rules with vendor prefixes so a glass panel looks consistent across browsers.',
    ],
    l: [
      'Uses backdrop-filter, so browsers or devices without support show the plain semi-transparent background instead.',
      'The preview sits over built-in colourful shapes; the effect depends on what is behind your real element.',
      'The generated rules cover background, blur and border only, without layout, text contrast or animation.',
    ],
  },
  'css-button-generator': {
    u: [
      'Making a button style for a landing page without writing CSS from scratch.',
      'Testing label length, padding and colours together on a live button preview.',
      'Copying a small CSS snippet into a component library or prototype.',
    ],
    l: [
      'Controls cover background colour, text colour, label text, padding and corner radius only.',
      'No hover, focus, active or disabled states are generated, so add those rules in your stylesheet.',
      'The CSS targets the preview button with a plain selector, so rename the class or element to match your markup.',
    ],
  },

  /* ── Writing helpers ────────────────────────────────────────────────── */
  'meeting-notes-formatter': {
    g: ['organise-notes-and-tasks-in-workspace', 'chain-tools-with-nova-flow'],
    u: [
      'Turning rough meeting notes into attendees, decisions, action items and general notes.',
      'Collecting action lines with @owner and due: fields into a tidy Markdown list.',
      'Sharing a clean follow-up note after a short team call.',
    ],
    l: [
      'Only reads simple labels and checkbox lines such as "- [ ]", "Action:" or "TODO:"; free-form prose stays under Notes.',
      'It does not invent decisions or attendees, so an empty section simply stays empty.',
      'Owner and due fields are extracted only when written as an @owner or owner: field and a due: field on the action line.',
    ],
  },

  /* ── Text utilities ─────────────────────────────────────────────────── */
  'word-counter': {
    u: [
      'Checking an essay or article against a word limit before submitting it.',
      'Estimating reading and speaking time for a blog post, script or presentation.',
      'Counting characters with and without spaces for a form field or social post.',
    ],
    l: [
      'Reading time uses 200 words per minute and speaking time uses 130 words per minute, so exact timing varies by person.',
      'Sentence count follows punctuation marks (. ! ?), so abbreviations and numbered lists can affect the total.',
      'Counts update from the text you paste and nothing is saved after the tab closes.',
    ],
  },
  'character-counter': {
    u: [
      'Fitting a post into the X/Twitter 280-character limit or an SMS 160-character segment.',
      'Checking how many letters, digits, spaces and symbols a draft contains.',
      'Trimming a meta description or bio to a platform limit.',
    ],
    l: [
      'Platform limits shown are fixed reference markers; the tool does not post or connect to any social network.',
      'Character counts follow Unicode characters, so emoji and combined accents may count differently on some platforms.',
      'Counts describe the text in the box only and are not saved between visits.',
    ],
  },
  'text-sorter': {
    u: [
      'Alphabetising a guest list, tag list or glossary in one click.',
      'Removing duplicate lines from an export before using it in a script.',
      'Sorting numbered items in natural order so item 10 comes after item 9.',
    ],
    l: [
      'Sorts whole lines and never splits or reorders words inside a line.',
      'Natural sorting follows the browser collator, so mixed languages and symbols may sort differently than expected.',
      'Deduplication compares full lines after cleaning; near-duplicates with different case or spacing stay separate.',
    ],
  },
  'text-diff': {
    u: [
      'Comparing two drafts of a document to see exactly what changed.',
      'Checking a revised code snippet or config against the previous version.',
      'Reviewing edits between two versions of a policy or article.',
    ],
    l: [
      'Shows changes between the two texts you paste; it does not load files or save revision history.',
      'The comparison is text-based, so formatting, images and layout changes are not represented.',
      'Both versions stay in browser memory only and are cleared when you leave the page.',
    ],
  },
  'lorem-ipsum-generator': {
    u: [
      'Filling a layout mockup with placeholder text to test spacing and line length.',
      'Checking how a long paragraph wraps in a new template or font.',
      'Adding sample copy to a design presentation before real content is ready.',
    ],
    l: [
      'Generates placeholder Latin-style text only; it is not real copy and needs replacing before publishing.',
      'You choose paragraphs, sentences or words and a count, with no custom vocabulary or exact character target.',
      'Each click produces a new random sample, so the same count will not give the same text twice.',
    ],
  },
  'text-to-slug': {
    u: [
      'Creating a clean URL slug from an article or product title.',
      'Turning a filename or tag into a lowercase hyphenated identifier.',
      'Checking that punctuation and accents are handled before saving a page address.',
    ],
    l: [
      'Performs regex normalisation only: lowercases text, removes non-alphanumeric characters and joins words with single hyphens.',
      'Accented characters are stripped or transliterated by the simple rule, so check names in other languages by hand.',
      'It does not check whether a slug is already used or generate a full URL.',
    ],
  },
  'text-template-generator': {
    u: [
      'Filling a message template with a customer name and order number.',
      'Turning a reusable email or document pattern into a ready-to-send text.',
      'Checking that every {{placeholder}} in a template has a value.',
    ],
    l: [
      'Only double-brace placeholders such as {{name}} are recognised.',
      'A missing value stays visible in the output with a warning, so review the result before sending it.',
      'Filled values are plain text; the tool does not run conditions, loops or formatting logic.',
    ],
  },

  /* ── Remaining core helpers ─────────────────────────────────────────── */
  'number-base-converter': {
    u: [
      'Converting a decimal value to binary, octal and hexadecimal for a programming task.',
      'Checking the hex value of a colour channel or a memory address.',
      'Reading a binary string from a subnet or bitmask note as a decimal number.',
    ],
    l: [
      'Takes a decimal integer as input and shows binary, octal and hex side by side; other input bases are not accepted in the same box.',
      'Uses JavaScript number conversion, so very large integers beyond the safe integer range lose precision.',
      'Outputs the four integer forms only, without fractional values or signed two-complement notation.',
    ],
  },
  'password-generator': {
    u: [
      'Creating a strong random password for a new account, router or password manager.',
      'Generating a long passcode with symbols for a work login that needs special characters.',
      'Making a temporary password to hand to a colleague through a secure channel.',
    ],
    l: [
      'Uses the browser Web Crypto API and never stores or syncs the result; if you lose it, generate a new one.',
      'Each result is random, so the same length and options will not repeat the same string.',
      'The entropy and strength readout is a guide only; it does not test the password against breach lists or account rules.',
    ],
  },
});

Object.assign(ENTRIES, {
  /* ── Image conversion and editing ───────────────────────────────────── */
  'webp-to-png': {
    u: [
      'Turning a WebP file into a PNG that an older editor or printer accepts.',
      'Keeping transparency when a design tool cannot open WebP directly.',
      'Saving a WebP graphic as a lossless PNG before further editing.',
    ],
    l: [
      'The PNG copy is lossless and usually larger than the WebP source.',
      'Transparency is kept, and PNG ignores any quality setting.',
      'Converts one image at a time and needs the browser to decode the source file.',
    ],
  },
  'webp-to-jpg': {
    u: [
      'Making a WebP photo usable in an app or print workflow that expects JPG.',
      'Shrinking a WebP image to a smaller JPG for an email attachment.',
      'Converting a downloaded WebP banner into a JPG for a slide deck.',
    ],
    l: [
      'JPEG has no transparency, so transparent areas of the WebP are flattened.',
      'A lower quality setting gives a smaller file but can add visible artefacts around edges and text.',
      'Converts one image at a time and replaces the source only when you save the download.',
    ],
  },
  'image-grayscale': {
    u: [
      'Making a colour photo black and white for a document or print layout.',
      'Previewing how a picture reads without colour before publishing it.',
      'Preparing a uniform monochrome image for a print-friendly page.',
    ],
    l: [
      'Applies a full grayscale filter only; partial desaturation and channel mixing are not offered.',
      'The image keeps its original pixel dimensions and is saved as a new file.',
      'The export is re-encoded through the canvas, so camera metadata such as EXIF is not carried over.',
    ],
  },
  'image-blur': {
    u: [
      'Softening a background image so text over it stays readable.',
      'Making a simple wallpaper or placeholder background from a busy photo.',
      'Blurring a whole image for a privacy-friendly preview before sharing.',
    ],
    l: [
      'Blur is a canvas filter applied to the whole image; there is no brush or selected-area blur.',
      'The intensity slider runs from 1 px to 40 px, and the preview updates as you change it.',
      'Blur is not secure redaction; do not rely on it alone to hide private text or faces.',
    ],
  },
  'image-rotate': {
    u: [
      'Fixing a sideways phone photo before uploading it.',
      'Turning a scanned page right-side up in quarter turns.',
      'Rotating a banner image by 90 degrees to fit a different layout.',
    ],
    l: [
      'Only right-angle rotations of 90, 180 and 270 degrees clockwise are offered; arbitrary angles and straightening are not supported.',
      'Width and height swap on a quarter turn, and the rotated image is saved as a new file.',
      'The result is redrawn on a canvas, so metadata from the original file is not kept.',
    ],
  },
  'image-flip': {
    u: [
      'Mirroring a selfie so text or a logo reads the right way round.',
      'Flipping a pattern or texture to match a layout direction.',
      'Creating a symmetrical pair from one icon with a vertical flip.',
    ],
    l: [
      'Mirrors the whole image; it does not flip a selected layer or region.',
      'Horizontal and vertical flips can be combined, and the output is saved as PNG or JPG.',
      'Redrawing through the canvas drops metadata from the source file.',
    ],
  },
  'color-picker-image': {
    u: [
      'Sampling a brand colour from a screenshot or logo for use in CSS.',
      'Checking the exact HEX or RGB value of a pixel in a design mockup.',
      'Picking a colour from a photo to build a matching slide or document theme.',
    ],
    l: [
      'Reads one pixel per click; it does not average an area or build a palette automatically.',
      'The eyedropper works on the uploaded image only and does not sample other windows or pages.',
      'Values come from the browser canvas, so an embedded colour profile may not be applied.',
    ],
  },
  'color-palette-generator': {
    u: [
      'Extracting a matching colour set from a photo or illustration for a design.',
      'Getting six HEX values to start a theme after uploading a cover image.',
      'Checking which tones dominate a brand image before choosing accent colours.',
    ],
    l: [
      'Returns six dominant colours from sampled pixel buckets, not an exact palette with coverage percentages.',
      'A near-uniform image can produce several similar tones instead of a wide range.',
      'Palette tiles copy HEX codes only; there is no export to a design file or token format.',
    ],
  },
  'image-base64': {
    u: [
      'Embedding a small icon or logo directly in HTML, CSS or a JSON fixture.',
      'Sending a tiny image inside a single-file prototype without extra requests.',
      'Checking the data URL length before adding an image to a stylesheet.',
    ],
    l: [
      'Reads the whole file as a data URL, so large images create very long strings that can slow a page or hit storage limits.',
      'The string is not compressed, so resize or compress the image first if you need a short value.',
      'The data URL carries the file type the browser reports for the uploaded file.',
    ],
  },
  'svg-previewer': {
    u: [
      'Checking an SVG icon or diagram renders correctly before adding it to a page.',
      'Inspecting hand-written SVG markup after changing a path or colour.',
      'Downloading a sanitised copy of a pasted SVG for a project.',
    ],
    l: [
      'Sanitises pasted SVG with DOMPurify, so scripts and embedded event handlers are removed before rendering.',
      'The preview checks rendering only; it does not validate against the SVG schema or optimise the markup.',
      'Remote references such as external images or fonts may not load inside the isolated preview.',
    ],
  },
  'image-crop-tool': {
    u: [
      'Cutting a profile photo or thumbnail out of a larger picture.',
      'Removing an unwanted border or screenshot edge at exact pixel coordinates.',
      'Extracting one region of a diagram for a document or slide.',
    ],
    l: [
      'Crops one rectangle by exact left, top, width and height values; drag handles and straightening are not offered.',
      'The output is a PNG of the chosen area, so the crop cannot recover pixels outside the box.',
      'Enter coordinates that fit inside the image; the source file stays unchanged on your device.',
    ],
  },
  'image-dpi-resizer': {
    u: [
      'Resizing a photo to print at a fixed width in inches at 300 DPI.',
      'Preparing a passport or print-order image for a size the shop requests.',
      'Making a screenshot wide enough to print clearly at a chosen physical size.',
    ],
    l: [
      'Changes the pixel size by resampling; it does not just write a DPI tag into the file metadata.',
      'The height follows the source aspect ratio and cannot be set separately.',
      'Upscaling beyond the source pixel count cannot add real detail.',
    ],
  },
  'image-format-converter': {
    u: [
      'Converting a PNG screenshot to JPEG to reduce its file size.',
      'Saving an image as WebP for a faster web page.',
      'Producing a format that an app or upload form accepts.',
    ],
    l: [
      'JPEG uses the quality value you choose, while PNG ignores it and saves a lossless file.',
      'Only formats the browser can encode are offered, and transparent areas are lost when saving to JPEG.',
      'Re-encoding an already compressed image can reduce quality further.',
    ],
  },
  'image-dpi-calculator': {
    u: [
      'Checking whether a 3000 px image is sharp enough to print 10 inches wide.',
      'Finding the DPI of a photo for a print order.',
      'Working out how large an image can print at a required quality.',
    ],
    l: [
      'Uses the printed width you enter to find the scale, then applies the same scale to the height.',
      'Reports DPI and PPI for the printed size; it does not read metadata from an image file.',
      'The printed width is entered in inches.',
    ],
  },
  'image-print-size-calculator': {
    u: [
      'Seeing how large a 2400 x 3000 px photo prints at 300 DPI.',
      'Comparing print sizes at 150 and 300 DPI before ordering prints.',
      'Writing the physical size of an image into a document or caption.',
    ],
    l: [
      'Divides the pixel sides by the DPI you enter; it does not read the DPI stored in the image file.',
      'Reports the size in inches and centimetres only.',
      'Both sides use the same DPI, so non-square pixels are not modelled.',
    ],
  },
  'image-megapixel-calculator': {
    u: [
      'Checking the megapixel count of a camera photo before buying or printing.',
      'Comparing a phone and a camera by their pixel dimensions.',
      'Confirming the printed aspect ratio from a known pixel size.',
    ],
    l: [
      'Counts pixels only; sensor megapixels and file size are not estimated.',
      'One megapixel is one million pixels, and the output also shows the aspect ratio.',
      'Enter pixel dimensions for the exact count; physical sensor size is not an input.',
    ],
  },
  'image-crop-ratio-calculator': {
    u: [
      'Finding the 1:1 or 16:9 crop box for a 1200 x 800 image.',
      'Planning a centred crop before opening the cropper.',
      'Checking the offset and size for a thumbnail with a fixed aspect ratio.',
    ],
    l: [
      'Returns the largest centred box for the target ratio, so the crop position cannot be moved off centre here.',
      'Offsets and sizes are rounded to whole pixels.',
      'It does not crop the image file; copy the returned box into the image cropper.',
    ],
  },
  'image-pixel-density-calculator': {
    u: [
      'Finding the PPI of a laptop or monitor from its resolution and diagonal.',
      'Comparing a 24 inch 1080p screen with a 27 inch 1440p screen.',
      'Checking the physical size of one pixel for a design note.',
    ],
    l: [
      'Uses the diagonal in pixels divided by the diagonal in inches; it does not read a device database.',
      'Assumes a rectangular screen and does not account for rounded corners or pixel sub-layouts.',
      'Reports PPI and millimetres per pixel only, not physical width and height.',
    ],
  },
  'image-fit-calculator': {
    u: [
      'Checking how a 1200 x 800 image fits a 600 x 600 box with contain or cover.',
      'Finding the empty space left by letterboxing before choosing a background colour.',
      'Seeing how much of an image gets cropped when a hero banner uses cover.',
    ],
    l: [
      'Compares one image size with one box size using contain or cover only.',
      'Contain keeps the whole image and reports the blank space; cover fills the box and reports the crop.',
      'It calculates the result only and does not resize or crop the actual file.',
    ],
  },
  'image-batch-size-planner': {
    g: ['convert-and-edit-images-in-the-browser', 'manage-local-data-and-performance'],
    u: [
      'Estimating the total upload size for 120 images of about 450 KB each.',
      'Checking whether a photo batch fits a storage plan or upload limit.',
      'Adding a small overhead margin for headers or thumbnails before sharing a batch.',
    ],
    l: [
      'Uses the average size you enter, so a mixed batch with large outliers needs a manual margin.',
      'Uses decimal megabytes (1 MB = 1000 KB), not binary MiB.',
      'The optional overhead is a flat percentage you choose, not a model of file headers or storage blocks.',
    ],
  },
  'svg-optimizer': {
    u: [
      'Shrinking an exported SVG icon before adding it to a website.',
      'Removing editor metadata and comments from an SVG file.',
      'Rounding long decimal path values to reduce file size.',
    ],
    l: [
      'Removes XML comments, metadata, script blocks, editor-only attributes, empty groups and extra whitespace.',
      'Long decimals are rounded, which can slightly change very fine paths, so keep the original copy.',
      'Requires a complete SVG document and does not rasterise or process CSS and scripts elsewhere.',
    ],
  },
  'image-sprite-sheet-generator': {
    u: [
      'Combining several icons into one PNG sprite to cut image requests.',
      'Using a fixed-size image set for a game or animation grid.',
      'Getting CSS background positions for each icon after packing a sheet.',
    ],
    l: [
      'Fits each image inside its cell while keeping its aspect ratio, so mixed orientations leave empty space in the cell.',
      'Outputs one PNG sheet plus CSS background positions; it does not generate HTML markup.',
      'Needs two or more images and a fixed cell size for the grid.',
    ],
  },
  'responsive-image-generator': {
    u: [
      'Making 320, 640 and 960 px copies of one hero image for a web page.',
      'Exporting WebP versions at several widths for a srcset attribute.',
      'Checking the file size of each responsive variant before publishing.',
    ],
    l: [
      'Never upscales beyond the source width, so a requested width above the original is skipped or capped at the source size.',
      'Generates the resized files and a srcset string, not the full HTML picture markup.',
      'Each width is encoded separately, so large source images use more memory and time.',
    ],
  },
});

Object.assign(ENTRIES, {
  /* ── Developer formatters and converters ────────────────────────────── */
  'html-formatter': {
    u: [
      'Indenting minified HTML so a copied page or email template is easy to read.',
      'Checking the nesting of a snippet before pasting it into a component.',
      'Tidying hand-written markup before sharing it with a teammate.',
    ],
    l: [
      'Indents with two spaces and handles void elements such as <br>, <img>, <input> and <meta> without adding closing tags.',
      'It reformats tag positions only; broken tags are not repaired and scripts are not executed.',
      'Whitespace inside text content can change when indentation is inserted, so check <pre> blocks after formatting.',
    ],
  },
  'css-formatter': {
    u: [
      'Making a minified stylesheet readable before debugging a rule.',
      'Tidying pasted CSS from a browser inspector or design tool.',
      'Checking brace and property spacing before committing a small stylesheet.',
    ],
    l: [
      'Normalises indentation and punctuation spacing; it does not validate property names or values.',
      'Runs as text formatting, so invalid or unknown CSS syntax is not rejected.',
      'At-rules and nested blocks keep their content but no vendor prefixing or minification is added.',
    ],
  },
  'csv-to-sql': {
    u: [
      'Writing INSERT statements for a product or contact list from a CSV export.',
      'Preparing seed rows for a small test database.',
      'Moving spreadsheet data into SQL without writing each row by hand.',
    ],
    l: [
      'Writes one INSERT statement per row using the header as column names and the table name you enter.',
      'Quotes are doubled and empty cells become NULL; numbers are written from the CSV text, so check column types first.',
      'Column names are cleaned to safe identifiers, and the tool does not create tables or validate against a schema.',
    ],
  },
  'json-to-sql': {
    u: [
      'Turning an API response array into INSERT statements for a test database.',
      'Preparing fixture rows from a JSON export.',
      'Loading a small JSON dataset into a SQL table by hand.',
    ],
    l: [
      'Uses the keys of the first object as columns, so later objects with different keys need checking.',
      'Nested values are written as JSON text rather than separate columns or tables.',
      'Produces INSERT statements only, not CREATE TABLE definitions or schema validation.',
    ],
  },
  'markdown-to-html': {
    u: [
      'Turning a README or note into HTML for a simple page or email.',
      'Checking how a Markdown table or list renders before publishing.',
      'Preparing a small content block for a CMS that expects HTML.',
    ],
    l: [
      'Supports headings, bold, italic, inline code, fenced code, links, lists and paragraphs.',
      'Raw HTML in the Markdown is escaped rather than passed through, so embedded tags will appear as text.',
      'Extensions such as footnotes, task lists and tables are not part of the supported set unless they use plain Markdown syntax.',
    ],
  },
  'html-to-markdown': {
    u: [
      'Turning a simple web article or documentation page into Markdown notes.',
      'Converting a pasted HTML snippet for a README or wiki page.',
      'Checking how headings and lists map before moving content into a Markdown editor.',
    ],
    l: [
      'Handles headings, paragraphs, lists, links, bold, italic and code; unknown tags keep their text.',
      'Complex tables, inline styles and scripts are not converted to Markdown syntax.',
      'The output is plain Markdown text, so review spacing and link targets before publishing.',
    ],
  },
  'csv-to-html-table': {
    u: [
      'Turning a CSV list into a simple HTML table for a page or email.',
      'Quickly previewing CSV rows as marked-up cells for a static site.',
      'Preparing a clean table block to paste into a CMS.',
    ],
    l: [
      'Writes a plain <table> with a header row and body rows using the CSV header as column names.',
      'Cells are HTML-escaped and quotes or newlines inside cells are handled, but no styling or classes are added.',
      'No sorting, filtering or caption options are offered.',
    ],
  },
  'html-table-to-csv': {
    u: [
      'Extracting a table from a pasted web page into CSV for a spreadsheet.',
      'Moving data out of an HTML report into a CSV viewer.',
      'Checking the rows of a small marked-up table without retyping them.',
    ],
    l: [
      'Extracts table rows from the HTML you paste; it does not fetch a URL or open a file.',
      'Reads nested tags and entities through the browser parser, but merged cells and row spans are not reconstructed into repeated values.',
      'Output is CSV text only, with no column selection or formatting options.',
    ],
  },
  'json-schema-generator': {
    u: [
      'Drafting a JSON Schema from a real API response sample.',
      'Getting a starting schema for request validation before editing it by hand.',
      'Documenting the shape of a configuration object for a teammate.',
    ],
    l: [
      'Builds the schema from the shape of the sample you paste and marks every key as required.',
      'Merges array items into one schema, so mixed item types may produce a broader type than your real data allows.',
      'It does not infer formats, patterns, enums or validation rules beyond the basic types present in the sample.',
    ],
  },
  'json-to-typescript': {
    u: [
      'Writing TypeScript interfaces from an API response without typing every field.',
      'Generating types for a JSON fixture in a front-end project.',
      'Checking the nested structure of an object before refactoring code.',
    ],
    l: [
      'Writes interfaces from the shape of one JSON sample, so optional fields and nulls reflect only that sample.',
      'Nested objects become their own interfaces, and arrays of mixed types use a union.',
      'Root interface name is yours to set; generated names and formatting need review before use in strict projects.',
    ],
  },
  'html-to-plain-text': {
    u: [
      'Copying readable text out of an HTML email or web page.',
      'Turning a pasted article into plain text for notes or a word counter.',
      'Removing markup before sharing a snippet with someone who needs plain text.',
    ],
    l: [
      'Removes tags and keeps the words; block tags become line breaks.',
      'Script and style content is removed, and entities are decoded.',
      'Links keep their visible text but lose their URL, and images have no alt text in the output.',
    ],
  },
  'toml-formatter': {
    u: [
      'Checking a Cargo.toml or app config file for syntax errors before committing it.',
      'Normalising spacing around keys, values and table headers in TOML.',
      'Reviewing a small TOML file without installing a command-line formatter.',
    ],
    l: [
      'Reads tables, array tables, dotted keys, strings, numbers, booleans, dates, arrays and inline tables.',
      'Reports duplicate keys, unclosed strings or brackets and unsupported values with a line number, but does not merge or validate against a project schema.',
      'Reformats spacing only; comments and key order are kept as written, so do not use it to rewrite content.',
    ],
  },
  'open-graph-preview': {
    u: [
      'Writing Open Graph and Twitter card meta tags for a new page.',
      'Checking how a link preview headline and description read together.',
      'Adding a share image and site name to a landing page head section.',
    ],
    l: [
      'Builds standard Open Graph and Twitter card tags from the values you enter and previews a card in the page.',
      'It checks that URLs use http or https, but it does not fetch the page or test the image with a social platform.',
      'Values are escaped for HTML attributes, and no other meta tags such as robots or canonical are added.',
    ],
  },
  'http-header-analyzer': {
    u: [
      'Checking which security headers a response includes after a deploy.',
      'Reviewing cookie flags and header values pasted from a browser network panel.',
      'Learning which common headers are missing from a site response.',
    ],
    l: [
      'Parses the raw headers you paste, including an optional HTTP status line, and lists OK, CHECK and MISSING findings.',
      'It is a static check and never contacts the server, so it cannot confirm what the server sends right now.',
      'Lines that do not match a Name: value pattern are listed as unparsed rather than guessed.',
    ],
  },
});

Object.assign(ENTRIES, {
  /* ── Study and grade calculators ────────────────────────────────────── */
  'gpa-calculator': {
    u: [
      'Calculating a semester GPA from course credits and grade points.',
      'Checking how one low grade changes the average before results are final.',
      'Comparing a 10.0 and a 4.0 scale result for the same course list.',
    ],
    l: [
      'Uses the formula Sum(Credits x Grade) / Sum(Credits), so the grade values you type must match the scale you selected.',
      'Each course needs a credit value above zero to affect the weighted average.',
      'It computes the number from your entries only and does not fetch marks or apply your school grade rules.',
    ],
  },
  'pomodoro-timer': {
    g: ['plan-a-balanced-study-session', 'create-a-daily-dashboard-routine'],
    u: [
      'Running a 25-minute focused study sprint followed by a short break.',
      'Timing revision blocks while reading or writing notes.',
      'Using a longer break after several focus sessions.',
    ],
    l: [
      'Presets are fixed at 25, 5 and 15 minutes; custom focus or break lengths are not offered.',
      'Runs on a browser timer in the open tab, so reloading or closing the page resets the session.',
      'Switching to a break is manual; the timer does not start the next mode by itself.',
    ],
  },
  'stopwatch': {
    u: [
      'Timing a workout or a set of practice questions.',
      'Measuring how long a study task takes without opening a phone timer.',
      'Checking elapsed time for a short experiment or reading block.',
    ],
    l: [
      'Shows elapsed time in MM:SS with start, pause and reset only; lap splits and saved history are not offered.',
      'The counter lives in the open tab, so a reload resets it to 00:00.',
      'It does not save sessions between visits or export a timing report.',
    ],
  },
  'fraction-calculator': {
    u: [
      'Checking a homework answer such as 1/2 + 3/4.',
      'Reducing a fraction to its simplest form and its decimal value.',
      'Comparing the results of multiplication and division of two fractions.',
    ],
    l: [
      'Handles two fractions at a time and requires a non-zero denominator.',
      'The reduced fraction is exact, while the decimal shown is rounded for display.',
      'Mixed numbers and longer expressions must be converted to improper fractions first.',
    ],
  },
  'random-question-picker': {
    u: [
      'Picking a revision topic or warm-up question for a study session.',
      'Choosing a random student or team name from a list fairly.',
      'Selecting one option from a short list when a group cannot decide.',
    ],
    l: [
      'Uses Math.random, which is fine for classroom picks but not for cryptographic or lottery use.',
      'Picks one item per click from the lines you paste and does not remember earlier picks, so repeats are possible.',
      'The list stays in browser memory only and is not saved between visits.',
    ],
  },
  'gpa-from-credits': {
    u: [
      'Weighting course grade points by their credits for a GPA.',
      'Checking a transcript calculation from a short course list.',
      'Seeing how a heavy-credit course pulls the average up or down.',
    ],
    l: [
      'Expects one course per line as credits then grade point, separated by a comma.',
      'Uses plain credit weighting only and does not convert letter grades or check your school scale.',
      'A course with zero credits adds nothing to the weight, so check that every line has a credit value.',
    ],
  },
  'grade-scale-converter': {
    u: [
      'Mapping an 85 percent result to a letter grade and a 4.0 point.',
      'Converting a letter grade back to its percentage band for a form.',
      'Comparing a score against a standard US grading scale.',
    ],
    l: [
      'Uses a standard US letter scale; your school may use different cut-offs.',
      'Choose the direction before typing, because the input box expects a percentage or a letter grade accordingly.',
      'Converts one grade at a time and does not build a transcript average.',
    ],
  },
  'cgpa-to-percentage': {
    u: [
      'Converting a CGPA of 8.2 to a percentage using your university factor.',
      'Checking a conversion before filling an application form.',
      'Comparing results from two boards that use different multipliers.',
    ],
    l: [
      'Multiplies the CGPA by the factor you choose; the tool never assumes a multiplier because universities differ.',
      'A wrong multiplier gives a wrong percentage with no warning, so use the factor your school publishes.',
      'Converts one CGPA value at a time and does not round according to a specific board rule.',
    ],
  },
  'percentage-to-cgpa': {
    u: [
      'Finding the CGPA that matches a percentage using a 9.5 multiplier.',
      'Checking the inverse of a CGPA to percentage conversion.',
      'Filling a form that asks for CGPA when only a percentage is known.',
    ],
    l: [
      'Divides the percentage by the multiplier you enter and never checks the factor against a board or university.',
      'A zero multiplier is invalid and must be corrected before a result appears.',
      'Rounds the shown value for display; the exact CGPA may differ slightly from your school rounding rule.',
    ],
  },
  'attendance-percentage': {
    u: [
      'Checking whether 72 attended classes out of 90 meets a 75 percent rule.',
      'Seeing how many more classes can be missed before attendance falls short.',
      'Preparing an attendance figure for a form or review meeting.',
    ],
    l: [
      'Divides attended classes by classes held using only the two counts you enter.',
      'Reports the percentage and the gap from your required level; it does not track a timetable across a term.',
      'Classes with different lengths or weights are not modelled.',
    ],
  },
  'classes-to-reach-attendance': {
    u: [
      'Finding how many classes in a row reach a 75 percent attendance target.',
      'Planning a catch-up schedule after missing several sessions.',
      'Checking whether a target can still be reached before the term ends.',
    ],
    l: [
      'Tries each extra class in turn, so the answer is exact for the two counts and target you enter.',
      'Assumes every future class counts equally and that you attend all of them.',
      'It does not plan missed classes or show the effect of skipping one.',
    ],
  },
  'marks-needed-to-pass': {
    u: [
      'Finding the marks needed in a final exam to reach a 40 percent pass mark.',
      'Checking whether passing a course is still possible after a weak first half.',
      'Planning how much of a final paper is needed for a minimum grade.',
    ],
    l: [
      'Uses the total maximum (current maximum plus final exam maximum) to find the pass mark.',
      'Reports when passing is no longer possible with the remaining exam.',
      'Treats the final exam as one block, so separate practical or internal weights need their own calculation.',
    ],
  },
  'final-score-needed': {
    u: [
      'Finding the final exam score needed to lift a 72 percent course grade to 80 percent.',
      'Checking what a 40 percent final is worth before planning revision.',
      'Seeing when a target is out of reach and what the best possible result is.',
    ],
    l: [
      'Solves for one final exam score at the weight you enter and reports when the target is impossible.',
      'The current percentage and final weight must refer to the same course total.',
      'It does not round to your school grade bands or include bonus marks.',
    ],
  },
  'exam-percentage': {
    u: [
      'Turning 68 marks out of 80 into a percentage.',
      'Getting a quick letter band for a test result.',
      'Checking a total before entering it into a grade calculator.',
    ],
    l: [
      'Rounds to two decimals and adds a letter band from a standard scale.',
      'It does not apply negative marking or weight the exam within a course.',
      'Enter the maximum marks for that exam, not the whole course total.',
    ],
  },
  'percentile-calculator': {
    u: [
      'Converting a rank of 250 among 10,000 candidates into a percentile.',
      'Reading a competitive exam result in percentile form.',
      'Comparing two ranks from different candidate pools.',
    ],
    l: [
      'Uses the common formula (total minus rank) divided by total times 100, so the last rank gives zero.',
      'Assumes ranks are unique and complete; tied ranks are not adjusted.',
      'It states where a rank sits and does not tell you how many candidates scored lower on the exact exam.',
    ],
  },
  'z-score-calculator': {
    u: [
      'Seeing how many standard deviations a score of 85 sits above a mean of 70.',
      'Checking a statistics homework answer for a z-score.',
      'Comparing a score with a class average in a standardised way.',
    ],
    l: [
      'Uses (score minus mean) divided by the standard deviation, and rejects a zero deviation.',
      'Takes the mean and standard deviation as inputs; it does not compute them from raw scores.',
      'The above or below average note is a plain guide, not a probability table or grade prediction.',
    ],
  },
  'study-hours-planner': {
    u: [
      'Sharing 8 study hours between subjects by their exam weight.',
      'Planning revision time before a set of papers with different marks.',
      'Giving a study group a fair split of limited hours.',
    ],
    l: [
      'Shares the total hours in proportion to the weights you enter and rounds each subject to the nearest half hour.',
      'Rounding can move the total slightly, so check the subject shares before using them.',
      'Shows hours per subject only and does not place them on a day or timetable.',
    ],
  },
  'reading-time-calculator': {
    u: [
      'Estimating how long a 900-word article takes at 200 words per minute.',
      'Planning reading time for a study text or assignment.',
      'Checking a chapter length against the hours available before class.',
    ],
    l: [
      'Uses the word count you enter or the words counted from pasted text.',
      'The estimate depends on your chosen reading speed and does not adjust for code, diagrams or difficult terms.',
      'It returns one duration and does not split the reading across sessions.',
    ],
  },
  'semester-gpa-projection': {
    u: [
      'Finding the GPA needed next semester to reach a target CGPA.',
      'Checking whether an 8.0 CGPA is still reachable after one result.',
      'Setting a realistic grade goal at the start of a new term.',
    ],
    l: [
      'Uses a credit-weighted average and reports when the target cannot be reached in one semester.',
      'Assumes every next-semester credit earns the solved GPA.',
      'Does not account for repeated courses, grade replacement or pass or fail credits.',
    ],
  },
  'quiz-average-calculator': {
    u: [
      'Averaging a set of quiz scores from a term.',
      'Finding the best, worst and spread of a list of marks.',
      'Checking the average of comma-separated scores quickly.',
    ],
    l: [
      'Gives every score equal weight, so a long quiz counts the same as a short one.',
      'Ignores blank entries and rejects values that are not numbers.',
      'Reports the average and range only, not a letter grade or weighted course mark.',
    ],
  },
  'time-per-question-planner': {
    u: [
      'Sharing 180 exam minutes across 60 questions with time reserved for reading.',
      'Planning a pace for a timed paper before walking into the hall.',
      'Checking how long to spend on each section of a multiple-choice test.',
    ],
    l: [
      'Reserves the reading time you enter first, then divides the rest by the question count.',
      'Assumes every question deserves the same time; longer sections need a manual split.',
      'Reports the pace in minutes and seconds only, with no per-section breakdown.',
    ],
  },
  'grade-curve-calculator': {
    u: [
      'Seeing how a flat 10-point bonus lifts a set of scores.',
      'Applying a square root curve to a hard test before reviewing the average.',
      'Comparing curved results with the original average.',
    ],
    l: [
      'Offers flat points or square root curves only; other curve formulas are not available.',
      'Caps every curved score at 100 and shows the new average.',
      'A flat bonus is added to each score as entered, so it is not a percentage-of-class curve.',
    ],
  },
  'weighted-average-marks': {
    u: [
      'Combining an assignment worth 30 percent and an exam worth 20 percent into one mark.',
      'Checking a course grade before the final assessments arrive.',
      'Spotting when assessment weights do not add up to 100.',
    ],
    l: [
      'Expects one assessment per line as marks then weight, separated by a comma.',
      'Warns when the weights do not add to 100, so a partial assessment can be reviewed before you rely on it.',
      'Uses the marks as raw scores; convert percentages first if your inputs differ.',
    ],
  },
  'marks-improvement-needed': {
    u: [
      'Finding how many extra marks reach the next grade band.',
      'Checking the gap between 85 percent and a 90 percent target.',
      'Planning a recheck or resubmission with a specific marks goal.',
    ],
    l: [
      'Rounds up because part marks do not count, so it gives the next whole mark needed.',
      'Compares your percentage with one target percentage at a time.',
      'It reports the gap only and does not predict what a future exam will score.',
    ],
  },
  'attendance-bunk-budget': {
    u: [
      'Finding how many of the next 10 classes can be missed while keeping 75 percent.',
      'Planning leave before a term ends without falling below the rule.',
      'Checking a safe margin after a run of absences.',
    ],
    l: [
      'Checks each possible miss count against the target and returns the largest that passes.',
      'Applies only to the number of future classes you enter, not the whole term.',
      'Assumes every class has equal weight and ignores holidays or cancelled sessions.',
    ],
  },
  'exam-countdown-days': {
    u: [
      'Counting days and weeks from today to an exam date.',
      'Turning remaining days into study hours at 3 hours a day.',
      'Checking how much study time is left before a deadline.',
    ],
    l: [
      'Uses your local date and counts whole days to the exam date.',
      'Study hours are days multiplied by the hours per day you enter, with no rest days.',
      'Counts calendar days only and does not include exam start times or time zones.',
    ],
  },
  'credits-to-graduation': {
    u: [
      'Finding how many semesters remain for 70 credits at 20 per semester.',
      'Checking the leftover credits after rounding to full terms.',
      'Planning when a degree can finish at the current pace.',
    ],
    l: [
      'Rounds up to a whole semester and reports the leftover credits.',
      'Assumes you pass every credit in each future semester.',
      'Uses one constant credits-per-semester value, so part-time or variable terms need a separate plan.',
    ],
  },
  'subject-grade-averager': {
    u: [
      'Averaging letter grades such as A, B+ and B into a grade point.',
      'Checking a simple subject average without credit weights.',
      'Getting a quick letter equivalent for a list of grades.',
    ],
    l: [
      'Uses the standard A=4.0 scale and rejects letters it does not know.',
      'Each subject has equal weight, so credit hours are not included.',
      'Returns an average point value and nearest letter, not a full transcript GPA.',
    ],
  },
  'test-score-calculator': {
    u: [
      'Calculating a net score with a 0.25 penalty per wrong answer.',
      'Checking a multiple-choice result before writing it in a record.',
      'Comparing raw correct marks with the penalty-adjusted score.',
    ],
    l: [
      'Unanswered questions score zero, and each wrong answer subtracts the penalty you enter.',
      'Uses the total questions you enter as the maximum and adds no bonus section.',
      'The penalty is marks lost per wrong answer, so enter 0.25 for a quarter-mark deduction.',
    ],
  },
});

Object.assign(ENTRIES, {
  /* ── Quick text utilities (kit) ─────────────────────────────────────── */
  'remove-line-breaks': {
    u: [
      'Joining lines copied from a PDF or email into one flowing paragraph.',
      'Turning a wrapped column of text into a single line for a form.',
      'Choosing a space, comma or custom separator between joined lines.',
    ],
    l: [
      'Drops empty lines and joins the parts with the separator you pick, so paragraph breaks are lost.',
      'It only replaces line breaks and double spacing; other repeated spaces stay as they are.',
      'The result is text in the box only and is not saved.',
    ],
  },
  'reverse-lines': {
    u: [
      'Reversing a list so the newest item appears at the top.',
      'Changing the order of a short line list for a countdown or ranking.',
      'Checking a list from bottom to top without retyping it.',
    ],
    l: [
      'Reverses the order of whole lines only and keeps each line unchanged.',
      'Blank lines stay in place as empty entries, so remove them first if you need a clean list.',
      'It does not sort, deduplicate or edit the text inside each line.',
    ],
  },
  'sort-lines-by-length': {
    u: [
      'Ordering tags or keywords from shortest to longest.',
      'Finding the longest lines in a list for trimming.',
      'Removing duplicate lines after sorting by character count.',
    ],
    l: [
      'Compares trimmed line lengths with a stable sort, so lines of equal length keep their original order.',
      'You choose the direction and whether to remove duplicates; it does not sort alphabetically or numerically.',
      'Each line is kept whole, so very long lines are not wrapped.',
    ],
  },
  'extract-numbers': {
    u: [
      'Pulling every price or quantity out of a paragraph or invoice note.',
      'Adding the numbers found in a block of text with the built-in total.',
      'Listing unique decimal or negative values from a log excerpt.',
    ],
    l: [
      'Matches number patterns such as decimals and negatives; words, fractions and units are not parsed.',
      'You pick a separator and whether to keep only unique values, and the total adds the matched numbers.',
      'Extracts from the pasted text only, so check thousands separators before trusting the total.',
    ],
  },
  'extract-hashtags': {
    u: [
      'Collecting the hashtags used in a caption or social post for a report.',
      'Listing unique hashtags before posting so you do not repeat one.',
      'Counting how many hashtags a draft contains.',
    ],
    l: [
      'Matches hash-prefixed words, lowercases them and keeps one copy of each, so the original casing is lost.',
      'It lists the tags found and does not suggest related tags or check whether a tag exists.',
      'Only text in the box is read; it does not connect to a social account.',
    ],
  },
  'duplicate-word-remover': {
    u: [
      'Fixing accidental repeated words such as "is is" or "test test" in a draft.',
      'Cleaning text that was typed quickly or copied twice.',
      'Tidying a transcript before running a word counter.',
    ],
    l: [
      'Collapses words that repeat directly after each other, ignoring letter case.',
      'Words that are not adjacent, such as repeated phrases with other words between them, are left alone.',
      'It edits the text only for this copy and does not check grammar or meaning.',
    ],
  },
  'vowel-consonant-counter': {
    u: [
      'Checking the vowel and consonant totals in a word game or puzzle.',
      'Breaking down the character mix of a short text for a lesson.',
      'Counting digits and other characters in a mixed string.',
    ],
    l: [
      'Checks each character against vowel, consonant and digit groups, so accented or non-Latin letters may count as other characters.',
      'Reports counts and per-vowel totals only, without positions or word-level detail.',
      'It does not save or share the input text.',
    ],
  },
  'palindrome-checker': {
    u: [
      'Checking whether a word or sentence reads the same both ways.',
      'Testing a phrase while ignoring spaces and punctuation.',
      'Checking homework answers for a language class.',
    ],
    l: [
      'Keeps letters and digits, lowercases them and compares both directions, so spaces and punctuation do not affect the result.',
      'Works on one entry at a time and shows the normalised text it compared.',
      'It tests text characters only and does not accept files.',
    ],
  },
  'leetspeak-converter': {
    u: [
      'Writing a playful password hint or gamer tag in leet symbols.',
      'Decoding a leet phrase a friend sent back into plain letters.',
      'Adding style to a username or handle.',
    ],
    l: [
      'Uses a fixed substitution table for the direction you select, so only the usual letter-to-symbol forms are supported.',
      'Decoding is best-effort because several symbols can stand for more than one letter.',
      'It is a style tool and does not make a phrase secure as a password.',
    ],
  },
  'nato-alphabet-converter': {
    u: [
      'Spelling a name or booking code clearly over a phone call.',
      'Checking the NATO code words for a word or list of digits.',
      'Learning the phonetic alphabet for a radio or aviation test.',
    ],
    l: [
      'Maps each letter and digit to its standard NATO word and keeps spaces between words.',
      'Only letters A to Z and digits 0 to 9 are mapped; punctuation and other symbols are not spelled out.',
      'It converts text in one direction only and does not read code words back to letters.',
    ],
  },
  'tabs-to-spaces': {
    u: [
      'Fixing tab-indented code so it aligns in an editor that uses spaces.',
      'Replacing tabs in copied text before pasting it into a CMS.',
      'Matching a team style guide with a chosen tab width.',
    ],
    l: [
      'Replaces each tab character with a fixed run of spaces at the width you choose.',
      'It only converts tabs; existing spaces and line breaks are left unchanged.',
      'Column alignment in tables can still shift because this is a plain character replacement.',
    ],
  },
  'text-to-json-array': {
    u: [
      'Turning a plain list of values into a JSON array for a fixture or config.',
      'Converting one item per line into quoted strings without hand-typing commas.',
      'Preparing a small list for an API test.',
    ],
    l: [
      'Splits the input by lines and writes a pretty-printed array of strings, so every value becomes text.',
      'Blank lines become empty strings unless you remove them first.',
      'It does not convert numbers, booleans or nested objects.',
    ],
  },
  'emoji-remover': {
    u: [
      'Removing emoji from a caption or chat export before formal use.',
      'Cleaning text for a document or email that shows boxes instead of emoji.',
      'Tidying extra spaces left after removing emoji.',
    ],
    l: [
      'Uses the Unicode extended pictographic property to find emoji, so some symbol characters may stay.',
      'Can tidy leftover spacing, but it does not remove emoticons made from plain punctuation such as :).',
      'It keeps all other characters and does not translate emoji into words.',
    ],
  },
  'camel-case-converter': {
    u: [
      'Turning "user profile name" into a camelCase variable name.',
      'Renaming a field or column for a JavaScript object.',
      'Checking a phrase before using it in code.',
    ],
    l: [
      'Splits on spaces, underscores, dashes and letter-case changes, then lowercases the first word.',
      'It does not check whether the result is a reserved word or already used in your code.',
      'Acronyms and numbers are treated as ordinary word parts, so review the result.',
    ],
  },
  'snake-case-converter': {
    u: [
      'Turning "User Profile Name" into user_profile_name.',
      'Naming a database column or Python variable in snake_case.',
      'Standardising field names before an import.',
      'Preparing a column name for a database export or CSV header.',
    ],
    l: [
      'Tokenises the input and joins lower-case words with underscores.',
      'Input with unusual punctuation or mixed scripts may not split into the words you expect.',
      'It converts text only and does not rename anything outside the text box.',
      'It works on one input at a time and does not check the result against reserved words.',
    ],
  },
  'kebab-case-converter': {
    u: [
      'Turning "Main Card Title" into a kebab-case CSS class or URL part.',
      'Naming a file or route in lowercase with hyphens.',
      'Standardising a component name for a style guide.',
      'Preparing a route segment or file name for a static site.',
    ],
    l: [
      'Tokenises the input and joins lower-case words with hyphens.',
      'It does not remove leading or trailing hyphens from already odd input.',
      'Only the words are changed; the output is plain text for you to copy.',
      'It works on one input at a time and does not check length or duplicate names.',
    ],
  },
  'pascal-case-converter': {
    u: [
      'Turning "user profile card" into UserProfileCard for a component name.',
      'Naming a class or type in PascalCase.',
      'Standardising a name from a title before code generation.',
      'Naming a component or type from a plain phrase.',
    ],
    l: [
      'Tokenises the input and capitalises every word, joining them without spaces.',
      'All-caps acronyms are treated as one word, so names such as API client need review.',
      'It returns one converted string and does not validate it as an identifier.',
      'It works on one input at a time and does not check whether the name is valid in your language.',
    ],
  },
  'constant-case-converter': {
    u: [
      'Turning "api base url" into API_BASE_URL for a constant name.',
      'Naming environment variables in upper snake case.',
      'Standardising a key before adding it to a config file.',
      'Preparing an environment variable key for a deployment file.',
    ],
    l: [
      'Tokenises the input and joins upper-case words with underscores.',
      'It does not check for clashes with existing variable names.',
      'Only the letter case and separators change; the words stay in their original order.',
      'It works on one input at a time and does not check for clashes with existing keys.',
    ],
  },
  'html-minifier': {
    u: [
      'Shrinking HTML markup before pasting it into an email or template.',
      'Seeing how many characters a minified page saves.',
      'Removing comments and extra spaces from a small static page.',
    ],
    l: [
      'Protects pre, textarea, script and style blocks, then removes comments and repeated spaces.',
      'It does not rename classes, rewrite CSS or compress JavaScript.',
      'Review the minified output before publishing, because some whitespace between inline elements can affect layout.',
    ],
  },
  'xml-to-json': {
    u: [
      'Turning a simple XML response into JSON for a script or test.',
      'Inspecting attributes and child elements of a small XML file.',
      'Checking parser errors in hand-written XML.',
    ],
    l: [
      'Uses the browser XML parser; attributes get an @ prefix and repeated tags become arrays.',
      'It does not support XML namespaces or schemas, and a parser error stops the conversion.',
      'Text values stay as strings, and mixed content may not map cleanly to JSON.',
    ],
  },
  'json-to-xml': {
    u: [
      'Writing simple XML elements from a nested JSON object.',
      'Preparing a small XML payload for a test or import.',
      'Checking that a key map produces the element names you expect.',
    ],
    l: [
      'Recurses through the object; arrays repeat the key and keys starting with @ become attributes.',
      'It reports key problems, but it does not validate against an XML schema or add a declaration.',
      'Keys that are not valid XML names need renaming before conversion.',
    ],
  },
  'json-escape-unescape': {
    u: [
      'Escaping a string before embedding it in a JSON value.',
      'Unescaping a copied string that shows \\n and \\" sequences.',
      'Checking a string for a log or test fixture.',
    ],
    l: [
      'Uses JSON.stringify for escaping and JSON.parse for a validated unescape, so malformed input reports an error.',
      'Escaping adds quotes around the whole string, as JSON string syntax requires.',
      'It works on one string at a time, not on a full JSON document.',
    ],
  },
  'query-string-to-json': {
    u: [
      'Reading the parameters inside a long tracking URL.',
      'Turning a pasted query string into key and value pairs for a test.',
      'Grouping repeated keys such as tag parameters into an array.',
    ],
    l: [
      'Uses URLSearchParams, which handles percent-decoding and plus signs.',
      'Repeated keys become arrays, so a single value is a string rather than an array.',
      'It accepts a query string or full URL and does not fetch the page.',
    ],
  },
  'json-to-query-string': {
    u: [
      'Writing a query string from a small JSON object for a URL test.',
      'Encoding spaces and symbols correctly before sharing a search link.',
      'Turning an array into repeated keys for a filter URL.',
    ],
    l: [
      'Uses URLSearchParams, so spaces become plus signs and values are encoded.',
      'Nested objects are not flattened into bracket notation, so flatten them first if needed.',
      'Input must be a JSON object; arrays at the top level are not a valid query map.',
    ],
  },
  'cron-expression-helper': {
    u: [
      'Checking a five-field cron schedule before adding it to a server.',
      'Reading a schedule such as every 15 minutes on weekdays in plain English.',
      'Previewing the next runs in your time zone.',
    ],
    l: [
      'Supports five-field expressions with lists, ranges and steps, and searches minute by minute for the next five matches.',
      'It does not run jobs or connect to a scheduler, and some special shortcuts such as @daily are not described.',
      'Next-run times use your local time zone, so check against the server zone.',
    ],
  },
  'css-specificity-calculator': {
    u: [
      'Comparing two selectors to see which rule wins a CSS conflict.',
      'Scoring a list of selectors while refactoring a stylesheet.',
      'Learning why an id selector beats several classes.',
    ],
    l: [
      'Shows an (a, b, c) score for each selector in a list, counting ids, classes, attributes, pseudo-classes, elements and pseudo-elements.',
      'It does not account for !important, source order or inline styles, which can override the score.',
      'Scores are a comparison aid and do not tell you which rule will apply in every browser.',
    ],
  },
  'mime-type-lookup': {
    u: [
      'Finding the MIME type for a file extension such as .webp.',
      'Checking which extension matches a type from a server header.',
      'Looking up the type for an upload or configuration file.',
    ],
    l: [
      'Searches a fixed reference list; it does not inspect your files or sniff their bytes.',
      'A type missing from the table is not an error; the row simply does not appear.',
      'Some extensions have more than one possible type, so read all matching rows.',
    ],
  },
  'regex-escape': {
    u: [
      'Escaping literal text before adding it to a regular expression in code.',
      'Fixing user input that contains characters such as $ or ? in a search pattern.',
      'Checking a literal string before a find-and-replace script.',
      'Escaping a file path or literal search term before building a pattern.',
    ],
    l: [
      'Adds backslashes before standard regular-expression metacharacters only.',
      'It does not build a full pattern, test a match or support a chosen regex flavour.',
      'The escaped text still needs quoting when inserted into a JavaScript string.',
      'It does not tell you whether the escaped text will match what you expect.',
    ],
  },
  'json-to-markdown-table': {
    u: [
      'Turning a JSON array into a Markdown table for a README or notes page.',
      'Sharing a small dataset in a document without a spreadsheet.',
      'Checking which object keys become table columns.',
    ],
    l: [
      'Collects keys in first-seen order and builds header and body rows, so missing keys leave empty cells.',
      'Nested objects and arrays are shown as values rather than split into extra columns.',
      'Pipes in cell values are escaped, but the result is plain Markdown with no alignment or width options.',
    ],
  },
  'wcag-contrast-checker': {
    u: [
      'Checking whether text passes WCAG AA or AAA on a background colour.',
      'Testing a brand palette before using it for body text or buttons.',
      'Comparing two candidate text colours on the same background.',
    ],
    l: [
      'Uses the WCAG relative-luminance formula with 4.5:1 and 3:1 thresholds for normal and large text.',
      'Checks two solid colours only, so transparency, gradients and images behind text are not composited.',
      'A pass here covers colour contrast only, not font size, spacing or the rest of an accessibility review.',
    ],
  },
  'seo-meta-length-checker': {
    u: [
      'Checking a page title stays within 60 characters before publishing.',
      'Trimming a meta description that runs past 160 characters.',
      'Comparing several candidate titles for search results.',
    ],
    l: [
      'Counts characters and reports pass, near-limit or over-limit status against 60 and 160 character thresholds.',
      'Search engines may cut or rewrite titles and descriptions, so the limits are guidelines, not guarantees.',
      'It checks length only and does not test keyword use, duplication or the actual page content.',
    ],
  },
  'heading-structure-checker': {
    u: [
      'Finding a missing H1 or a skipped heading level before publishing a page.',
      'Reviewing the heading outline of an article or documentation page.',
      'Checking a pasted HTML fragment for heading order.',
    ],
    l: [
      'Parses the markup with DOMParser and walks heading elements in document order, showing the heading tree and counts.',
      'It flags gaps and missing H1s, but it does not judge whether the heading text is clear or matches the outline.',
      'JavaScript that adds headings at runtime is not run, so only the pasted markup is checked.',
    ],
  },
  'hreflang-generator': {
    u: [
      'Writing alternate link tags for an English and Hindi version of a page.',
      'Adding an x-default tag for an international landing page.',
      'Checking language codes before pasting tags into a head section.',
    ],
    l: [
      'Validates language tags and combines each one with the base URL you enter.',
      'It generates the tags only and does not verify that the translated pages exist or return the right language.',
      'Codes are not checked against your site content, so confirm the language and region match each URL.',
    ],
  },
  'svg-to-data-uri': {
    u: [
      'Embedding a small SVG icon as a data URI in a CSS background.',
      'Checking the encoded size before adding an icon to a stylesheet.',
      'Making an inline SVG portable inside a single CSS file.',
    ],
    l: [
      'Collapses whitespace and percent-encodes the markup for use in CSS, and reports the resulting size.',
      'It does not minify paths, clean metadata or convert the SVG to another format.',
      'The input must be SVG markup; broken markup is encoded as given rather than validated.',
    ],
  },
  'base32-encoder': {
    u: [
      'Encoding a short text value for a system that accepts Base32 only.',
      'Preparing a test value for a TOTP or setup-code tool.',
      'Making an uppercase-safe encoded string for a label or configuration.',
    ],
    l: [
      'Groups UTF-8 bytes into five-bit symbols with the standard alphabet and padding.',
      'It encodes text only and does not add a line break or wrap long output.',
      'Output uses the RFC 4648 Base32 alphabet; other Base32 variants are not offered.',
    ],
  },
  'base32-decoder': {
    u: [
      'Decoding a Base32 value from a setup code or config file.',
      'Checking that a Base32 string is valid before using it.',
      'Turning an encoded label back into readable text.',
    ],
    l: [
      'Rebuilds bytes from five-bit groups and decodes them as UTF-8.',
      'Invalid characters or wrong padding produce an error instead of a partial result.',
      'It accepts the standard Base32 alphabet only and does not decode other Base32 variants.',
    ],
  },
  'base58-encoder': {
    u: [
      'Encoding a short identifier for a system that uses Base58.',
      'Preparing a test value for a Bitcoin-style address or key tool.',
      'Making a compact case-sensitive encoded string for a label.',
      'Checking how a short text value looks when encoded with Base58.',
    ],
    l: [
      'Converts UTF-8 bytes into a Base58 string and keeps leading zero bytes.',
      'Uses the Bitcoin Base58 alphabet; other Base58 alphabets are not offered.',
      'It encodes text only and does not add version bytes or checksums.',
      'It does not decode in the same panel, so use the Base58 Decoder for that.',
    ],
  },
  'base58-decoder': {
    u: [
      'Decoding a Base58 value back into readable text.',
      'Checking a Base58 string for invalid characters before using it.',
      'Inspecting a short encoded identifier from a test case.',
    ],
    l: [
      'Checks the Base58 alphabet and restores UTF-8 text, and shows an error for an invalid character.',
      'Restores bytes only and does not verify a checksum or address version.',
      'It supports the Bitcoin Base58 alphabet only.',
    ],
  },
});

Object.assign(ENTRIES, {
  /* ── Encoding, colour, date and finance helpers (kit) ───────────────── */
  'unicode-escape-converter': {
    u: [
      'Escaping accented characters such as café into \\u00e9 form for source code.',
      'Decoding \\uXXXX or \\u{...} escapes copied from a JSON file or log.',
      'Checking how non-ASCII text looks in an ASCII-only system.',
    ],
    l: [
      'Walks Unicode code points and formats them as four or six digit escapes in the direction you select.',
      'It handles \\u escapes only, not HTML entities or percent-encoded text.',
      'A malformed escape sequence is left as text or reported rather than guessed.',
    ],
  },
  'tsv-to-csv': {
    u: [
      'Converting tab-separated spreadsheet copy-paste into CSV.',
      'Preparing TSV output for a tool that accepts CSV only.',
      'Quoting fields that contain commas or line breaks.',
      'Pasting tab-separated rows from a spreadsheet into a CSV file.',
    ],
    l: [
      'Splits rows on tabs and applies CSV quoting rules per field.',
      'Quoted cells that contain a tab or newline are not reconstructed, so clean such data first.',
      'It writes text only and does not convert numbers or check column counts.',
      'It works on the pasted text only and does not read or save files.',
    ],
  },
  'csv-to-markdown-table': {
    u: [
      'Turning a CSV list into a Markdown table for a README or wiki.',
      'Sharing a small table in a Markdown note without a spreadsheet.',
      'Checking how quoted CSV fields appear as table cells.',
    ],
    l: [
      'Parses quoted fields, pads short rows and escapes pipes in cell values.',
      'Uses the first row as the header and does not support row spans, multi-line cells or column alignment.',
      'Output is Markdown text only, not an HTML table or a styled table.',
    ],
  },
  'rgb-to-hex': {
    u: [
      'Turning a sampled RGB colour into a HEX value for CSS.',
      'Checking the HEX form of a colour from a design hand-off.',
      'Preparing colour values for a design token file.',
      'Converting a colour picked in a paint program into a CSS value.',
    ],
    l: [
      'Clamps each channel to 0 to 255 and formats each as two hexadecimal digits.',
      'It accepts whole RGB numbers only and does not convert alpha transparency.',
      'Output is a six-digit uppercase HEX value with a leading #.',
      'It handles one colour at a time and does not read colours from an image.',
    ],
  },
  'hex-to-hsl': {
    u: [
      'Getting the HSL values for a brand HEX colour for a theme.',
      'Checking hue, saturation and lightness before adjusting a shade.',
      'Converting a short three-digit HEX value to full RGB and HSL.',
    ],
    l: [
      'Accepts a three or six digit HEX colour and converts sRGB channels to hue, saturation and lightness.',
      'It does not handle alpha or named CSS colours, and values are rounded for display.',
      'Shows HSL and RGB values only; it does not adjust or export a palette.',
    ],
  },
  'color-shades-generator': {
    u: [
      'Building a light-to-dark colour scale for a UI theme.',
      'Generating hover and border shades from one brand colour.',
      'Copying HEX values into a design token file.',
    ],
    l: [
      'Mixes the base colour with white and black at fixed ratios to build ten shades.',
      'The mix ratios are fixed, so custom steps or a different number of shades are not offered.',
      'Shades are pure white and black mixes, so the result can look flat compared with a hand-tuned palette.',
    ],
  },
  'px-to-rem-converter': {
    u: [
      'Converting a 24px heading size to 1.5rem at a 16px root.',
      'Checking spacing values against a different root font size.',
      'Moving a stylesheet from pixels to rem units.',
    ],
    l: [
      'Divides or multiplies by the root font size you set and rounds to four decimals.',
      'It converts one value at a time and does not handle CSS shorthand with mixed units.',
      'The root size is your input, not a value read from your page, so keep it in step with your CSS.',
    ],
  },
  'aspect-ratio-calculator': {
    u: [
      'Reducing 1920 x 1080 to the 16:9 ratio for a video or image crop.',
      'Getting the decimal ratio and a CSS aspect-ratio snippet.',
      'Checking whether a new image size keeps the same proportion.',
    ],
    l: [
      'Reduces width and height by their greatest common divisor, so both values must be whole numbers in the same unit.',
      'It does not compute a new size or crop an image.',
      'The CSS snippet copies the reduced ratio as given, with no box sizing or object-fit rules.',
    ],
  },
  'date-add-days': {
    u: [
      'Finding the date 30 days after a start date for a deadline.',
      'Checking the weekday of a due date after adding or subtracting days.',
      'Counting the weeks between two dates for a plan.',
    ],
    l: [
      'Adds or subtracts a day count with calendar arithmetic that handles month ends and leap years.',
      'It works with whole days only and does not add months or working days.',
      'Dates use your local calendar and are shown in ISO form; time of day is not included.',
    ],
  },
  'week-number-calculator': {
    u: [
      'Finding the ISO week number of a date for a rota or report.',
      'Checking which Monday starts a given week.',
      'Planning a weekly schedule across a year boundary.',
    ],
    l: [
      'Uses the ISO-8601 Thursday rule to find the week year and number.',
      'The week year can differ from the calendar year near January and December, so read both labels.',
      'It reports the week and its start date only, without a full week calendar.',
    ],
  },
  'leap-year-checker': {
    u: [
      'Checking whether a year has 366 days for a date plan.',
      'Listing the next leap years for a school or coding task.',
      'Confirming a February 29 birthday year.',
    ],
    l: [
      'Applies the full rule: divisible by 4, except centuries not divisible by 400.',
      'It checks the year you enter and lists upcoming leap years only, without a date calculator.',
      'Year values must be valid positive years on the Gregorian calendar.',
    ],
  },
  'day-of-week-finder': {
    u: [
      'Checking which weekday a future event date falls on.',
      'Finding the day number in the year and how many days remain.',
      'Checking a historical date for a quiz or document.',
    ],
    l: [
      'Uses local calendar fields and the day difference from January 1.',
      'It reports the weekday and year progress only, without time zones or time of day.',
      'Dates are read from the calendar picker, so very old or far-future years may be limited by the browser picker.',
    ],
  },
  'timezone-converter': {
    u: [
      'Converting a 10:00 meeting in Asia/Kolkata to Europe/London time.',
      'Checking a call time across two zones before sending an invite.',
      'Comparing offsets during daylight saving changes.',
    ],
    l: [
      'Resolves the source offset with Intl and applies the target zone rules, including daylight saving.',
      'It converts wall-clock times between two zones only and does not schedule recurring meetings.',
      'Timezone rules come from the browser data, so very recent rule changes may need a browser update.',
    ],
  },
  'tip-calculator': {
    u: [
      'Adding a 10 percent tip to a 2,000 bill and splitting it four ways.',
      'Checking the tip amount before paying at a restaurant.',
      'Splitting a shared bill fairly between friends.',
    ],
    l: [
      'Multiplies the bill by the tip rate and divides the total by the group size.',
      'It uses one flat tip percentage for the whole bill and does not round each share to a note or coin.',
      'Amounts are plain numbers with no currency symbol or tax handling.',
    ],
  },
  'cagr-calculator': {
    u: [
      'Finding the yearly growth rate when a value doubles in 10 years.',
      'Comparing compound growth across two investments over different periods.',
      'Checking a business revenue growth claim.',
    ],
    l: [
      'Uses (end / start)^(1 / years) - 1 and rejects zero or negative bases.',
      'Assumes smooth compounding between the start and end values and ignores deposits or withdrawals in between.',
      'The result is a mathematical growth rate, not a forecast or investment advice.',
    ],
  },
  'roi-calculator': {
    u: [
      'Finding the return on a 10,000 investment that returned 12,500.',
      'Checking net profit and ROI on a small project or ad campaign.',
      'Comparing two investments with different costs and returns.',
    ],
    l: [
      'Uses ROI = (return - cost) / cost x 100 with the two values you enter.',
      'It ignores the time period, so a 25 percent return in one year and in five years look the same.',
      'Costs such as fees and taxes must be included in the cost figure to get an honest result.',
    ],
  },
  'break-even-calculator': {
    u: [
      'Finding how many units cover fixed costs at a given price and variable cost.',
      'Checking the contribution margin before setting a product price.',
      'Seeing how a price or variable cost change moves the break-even point.',
    ],
    l: [
      'Divides fixed costs by price minus variable cost per unit.',
      'A price at or below variable cost cannot produce a break-even quantity and is reported as an error.',
      'Assumes one product and constant costs, with no tiered pricing, discounts or taxes.',
    ],
  },
  'inflation-calculator': {
    u: [
      'Projecting what 100 becomes in 10 years at 6 percent inflation.',
      'Checking the real value of savings after rising prices.',
      'Comparing two inflation scenarios for a budget.',
    ],
    l: [
      'Uses compound growth: amount x (1 + rate)^years and its inverse for the real value.',
      'Applies one constant inflation rate for the whole period, though real rates change every year.',
      'It is a projection only and does not use official price index data.',
    ],
  },
  'overtime-pay-calculator': {
    u: [
      'Totalling pay for 40 regular hours and 5 overtime hours at 1.5x.',
      'Checking a payslip that separates regular and overtime pay.',
      'Comparing two overtime multipliers in a shift offer.',
    ],
    l: [
      'Regular pay plus overtime hours x rate x multiplier is the whole calculation.',
      'Taxes, allowances, shift differentials and holiday rates are not included.',
      'It expects a single hourly rate for both regular and overtime hours.',
    ],
  },
  'salary-to-hourly-calculator': {
    u: [
      'Breaking a yearly salary into hourly, weekly and monthly amounts.',
      'Comparing an hourly contractor rate with an annual offer.',
      'Checking a 1,200,000 salary at 40 hours and 52 weeks.',
    ],
    l: [
      'Divides the salary by paid weeks and weekly hours, and shows each pay period derived from that.',
      'It assumes the same weekly hours all year and ignores unpaid leave, bonuses and taxes.',
      'Values are plain numbers with no currency symbol.',
    ],
  },
  'savings-goal-calculator': {
    u: [
      'Finding how many months to reach 100,000 with monthly deposits.',
      'Checking how a 5,000 monthly deposit and annual return speed up a goal.',
      'Comparing two monthly deposit amounts before choosing one.',
    ],
    l: [
      'Simulates monthly compounding until the balance reaches the target, up to 100 years.',
      'Assumes deposits are made every month and the annual return stays fixed.',
      'It projects one account only and ignores taxes, fees and irregular deposits.',
    ],
  },
  'standard-deviation-calculator': {
    u: [
      'Finding the spread of test scores or quiz results.',
      'Comparing population and sample standard deviation for a dataset.',
      'Checking a statistics homework answer.',
      'Checking the variation in a small set of lab measurements.',
    ],
    l: [
      'Accepts numbers separated by commas or spaces and uses n or n-1 as you choose.',
      'It computes the standard deviation only, without mean, variance or a chart.',
      'Non-numeric entries are rejected, so clean labels from the data first.',
      'It needs at least two values for a sample result and reports the standard deviation only.',
    ],
  },
  'pace-calculator': {
    u: [
      'Finding the pace for a 5 km run finished in 25:00.',
      'Planning a finish time for a race distance.',
      'Checking average speed in kilometres per hour.',
    ],
    l: [
      'Converts the finish time to seconds and divides by the distance in kilometres.',
      'It assumes a steady pace and does not account for hills, rests or splits.',
      'Distance is entered in kilometres only, and the result is pace and average speed.',
    ],
  },
  'electricity-cost-calculator': {
    u: [
      'Estimating the monthly cost of a 1500 W heater at 2 hours a day.',
      'Comparing appliance running costs at a local unit rate.',
      'Checking kWh use for a period before reading an electricity bill.',
    ],
    l: [
      'Uses kWh = watts x hours x days / 1000, then multiplies by your rate.',
      'It assumes the appliance runs at full labelled power and ignores standby use, duty cycles and tiered tariffs.',
      'The rate is a single number you enter, and the result is an estimate only.',
    ],
  },
  'passphrase-generator': {
    u: [
      'Creating a memorable multi-word passphrase for a password manager.',
      'Generating a shared team phrase with a chosen separator.',
      'Making a backup login phrase that is easier to type than random characters.',
    ],
    l: [
      'Draws words from a fixed built-in word list with crypto.getRandomValues and optional digits.',
      'It shows the passphrase only and does not save, sync or test it against breach lists.',
      'Word count and separator are configurable, but custom words and full sentences are not supported.',
    ],
  },
  'card-number-validator': {
    u: [
      'Checking that a card number has no typing error before saving it.',
      'Learning how the Luhn checksum and card brand detection work.',
      'Validating a test card number in a payment form mockup.',
    ],
    l: [
      'Doubles alternate digits from the right and checks the total modulo 10 for the Luhn result.',
      'A valid checksum does not prove that a card exists, is active or belongs to the user.',
      'The number is processed only in the page; nothing is sent to a payment network or stored.',
    ],
  },
  'iban-validator': {
    u: [
      'Checking an IBAN for typos before sending a bank transfer.',
      'Formatting a long IBAN into readable groups for a form.',
      'Confirming the country code and length of an international account number.',
    ],
    l: [
      'Moves the first four characters to the end, converts letters to numbers and checks mod 97.',
      'A passing check confirms the structure and checksum only, not that the account exists or accepts transfers.',
      'It supports standard IBAN rules in the browser and does not contact any bank.',
    ],
  },
  'email-validator': {
    u: [
      'Checking an email address format before adding it to a mailing list.',
      'Catching a missing @ or domain dot in a contact form entry.',
      'Validating a list of addresses by simple syntax rules.',
    ],
    l: [
      'Checks length, one @ sign, valid characters and a dotted domain; it does not contact the mail server.',
      'A valid syntax result does not prove the mailbox exists or can receive mail.',
      'It validates one address at a time and does not clean or split a list.',
    ],
  },
});

/** Convert the compact source above into ToolDefinition patches. */
export const TOOL_SEO_DEPTH_3: Record<string, Partial<ToolDefinition>> = {};
for (const [slug, entry] of Object.entries(ENTRIES)) {
  TOOL_SEO_DEPTH_3[slug] = {
    useCases: entry.u,
    limitations: entry.l,
    ...(entry.h ? { howToUse: entry.h } : {}),
    ...(entry.g ? { guideSlugs: entry.g } : {}),
  };
}
