import type { ToolDefinition } from '../types';

/**
 * Hand-written search metadata and depth content for thin older tool pages.
 *
 * Everything here describes behaviour that the tool handler already has.
 * Each entry is unique: no shared template paragraphs, no invented features.
 * Merged into TOOLS_DATA after the older override maps.
 */
export const TOOL_SEO_DEPTH: Record<string, Partial<ToolDefinition>> = {};

Object.assign(TOOL_SEO_DEPTH, {
  'simple-interest-calculator': {
    seoTitle: 'Simple Interest Calculator — Principal, Rate & Time',
    seoDescription: 'Work out simple interest and the total repayment from a principal amount, annual interest rate and number of years. Runs in your browser.',
    whatItDoes: [
      'Calculates flat simple interest from a principal amount, an annual interest rate and a time in years.',
      'Shows the interest amount and the total repayment (principal plus interest) so you can compare a loan or savings estimate.',
    ],
    howToUse: [
      'Type the principal amount into the first field.',
      'Enter the annual interest rate as a percentage, such as 7.5.',
      'Enter the number of years and read the interest and total amount below.',
    ],
    useCases: [
      'Estimating the interest on a short-term personal loan before agreeing to a flat rate.',
      'Checking the total repayment on a fixed-rate advance quoted by a lender.',
      'Comparing a simple-interest estimate with a compound-interest figure for the same rate and term.',
    ],
    limitations: [
      'Uses the simple interest formula only: interest = principal × rate ÷ 100 × years. Interest is never added to the principal during the term.',
      'There is no currency selector, fee field or tax field; the result is a plain number in the unit you enter.',
      'Year fractions are entered as a decimal number of years, not as months or days.',
    ],
    privacyInfo: 'The principal, rate and term stay in the page and are calculated on your device. Nothing is sent to a server or saved after you close the tab.',
  },
  'compound-interest-calculator': {
    seoTitle: 'Compound Interest Calculator — Compounding Growth',
    seoDescription: 'See how a lump sum grows with compound interest at a chosen compounding frequency, from yearly down to daily. Shows final balance and interest earned.',
    whatItDoes: [
      'Projects the future value of a lump sum using compound interest and the compounding frequency you pick.',
      'Reports both the interest earned and the final balance, so you can see the effect of more frequent compounding.',
    ],
    howToUse: [
      'Enter the starting principal.',
      'Enter the annual interest rate and the number of years.',
      'Choose a compounding frequency from yearly to daily, then read the final amount and interest.',
    ],
    useCases: [
      'Estimating how a savings balance or certificate of deposit could grow over several years.',
      'Comparing monthly and yearly compounding for the same quoted annual rate.',
      'Checking the growth projection printed on a savings product before you open the account.',
    ],
    limitations: [
      'Applies A = P × (1 + r ÷ n)^(n × t) to a single lump sum; it does not model regular deposits or withdrawals.',
      'Fees, taxes, inflation and changing interest rates are not included, and the quoted rate is treated as fixed for the whole term.',
      'Results are a mathematical projection, not a guarantee of returns or financial advice.',
    ],
    privacyInfo: 'Your amounts and rate are processed entirely in your browser. No financial details are transmitted or stored.',
  },
  'profit-loss-calculator': {
    seoTitle: 'Profit and Loss Calculator — Margin & Markup',
    seoDescription: 'Find profit or loss, percentage margin and percentage markup from cost price, selling price and quantity. Works for single items or a batch.',
    whatItDoes: [
      'Compares cost price with selling price to show profit or loss for the quantity you enter.',
      'Reports margin as a share of the selling price and markup as a share of cost, so the two percentages are not confused.',
    ],
    howToUse: [
      'Enter the cost price and the selling price for one item.',
      'Set the quantity if you are checking a batch of units.',
      'Read the profit or loss amount, then the margin and markup percentages.',
    ],
    useCases: [
      'Pricing a product in a shop or online store and checking the margin at a proposed sale price.',
      'Spotting a selling price that sits below cost before a promotion goes live.',
      'Converting a target margin into the markup needed on a wholesale cost.',
    ],
    limitations: [
      'Profit is (selling price − cost price) × quantity; margin divides by selling price and markup divides by cost, so they always differ.',
      'Shipping, fees, commissions, taxes and discounts are not included; add them to the cost price yourself.',
      'A selling price of zero or a negative cost can produce a division error instead of a meaningful percentage.',
    ],
    privacyInfo: 'Cost and price values are evaluated locally. Nothing is uploaded or added to an account.',
  },
  'average-calculator': {
    seoTitle: 'Average Calculator — Mean, Median, Mode & Range',
    seoDescription: 'Paste a list of numbers to get count, sum, mean, median, mode, minimum, maximum and range. Accepts spaces, commas or new lines.',
    whatItDoes: [
      'Summarises a list of numbers with count, sum, mean, median, mode, minimum, maximum and range.',
      'Shows every tied mode when several values repeat most often, and says so plainly when no value repeats.',
    ],
    howToUse: [
      'Paste or type your numbers, separated by spaces, commas or line breaks.',
      'Check that non-numeric text has been ignored by the parser.',
      'Read the statistics panel; each figure updates as the list changes.',
    ],
    useCases: [
      'Working out the typical value and spread of a set of test scores or survey answers.',
      'Checking the median when one unusually high value would distort the mean.',
      'Summarising a column of readings copied from a spreadsheet or log file.',
    ],
    limitations: [
      'Treats the input as one flat list of numbers; it does not understand weights, grouped frequencies or table columns.',
      'When no value repeats, the mode field reports that instead of returning a number, and ties are all listed as modes.',
      'Separators must be spaces, commas or new lines; other separators such as semicolons are not split automatically.',
    ],
    privacyInfo: 'The number list is parsed in browser memory and is not sent anywhere.',
  },
  'ratio-calculator': {
    seoTitle: 'Ratio Calculator — Simplify Ratios (a:b)',
    seoDescription: 'Simplify a ratio by dividing both values by their greatest common divisor and see the equivalent decimal relationship.',
    whatItDoes: [
      'Reduces two values to the simplest whole-number ratio by dividing both by their greatest common divisor.',
      'Shows the decimal value of the relationship so you can compare the proportion with a calculator result.',
    ],
    howToUse: [
      'Enter the first value of the ratio.',
      'Enter the second value.',
      'Read the simplified ratio and its decimal equivalent.',
    ],
    example: {
      input: '16 : 24',
      output: '2 : 3',
      note: 'Both numbers are divided by their greatest common divisor, 8, which gives 2 : 3.',
    },
    howItWorks: 'Divides both values by their greatest common divisor and shows the decimal value of the first value divided by the second.',
    useCases: [
      'Simplifying screen sizes, ingredient mixes, map scales or payment shares before sharing them.',
      'Checking whether two pairs of numbers are proportional.',
      'Turning a part-to-part ratio into a decimal factor for a spreadsheet formula.',
    ],
    limitations: [
      'Accepts two values only and reduces whole-number ratios with the greatest common divisor; it does not solve for an unknown term.',
      'Both values must be non-negative, and a ratio of 0 : 0 cannot be simplified.',
      'It does not add units or convert between different units before comparing.',
    ],
    privacyInfo: 'Both values are processed on your device and are never transmitted.',
  },
  'percentage-change-calculator': {
    seoTitle: 'Percentage Change Calculator — Increase or Decrease',
    seoDescription: 'Measure the percentage increase or decrease between an original value and a new value, with the signed change and absolute difference.',
    whatItDoes: [
      'Calculates the signed percentage change from an original value to a new value.',
      'Shows whether the change is an increase or a decrease, alongside the absolute difference between the two numbers.',
    ],
    howToUse: [
      'Enter the original value.',
      'Enter the new value.',
      'Read the percentage change and the absolute difference.',
    ],
    useCases: [
      'Checking how much a price, metric or score rose or fell between two reports.',
      'Confirming the percentage change before quoting it in a summary or slide.',
      'Measuring a decrease after applying a discount or saving energy.',
    ],
    limitations: [
      'Uses ((new − old) ÷ |old|) × 100; the original value cannot be zero because the form guard stops that calculation.',
      'The sign shows direction only: −20% means a fall of 20% relative to the original value, not a 20-point drop.',
      'It does not calculate percentage points, compound annual growth or reverse percentages.',
    ],
    privacyInfo: 'Values are sent nowhere; the calculation happens in the current page only.',
  },
  'prime-number-checker': {
    seoTitle: 'Prime Number Checker — Test & Factor Any Number',
    seoDescription: 'Test whether a whole number is prime by trial division, and list its factors when it is composite.',
    whatItDoes: [
      'Checks whether a whole number is prime by testing divisors from 2 up to its square root.',
      'Lists the factors of composite numbers so you can see why the number is not prime.',
    ],
    howToUse: [
      'Enter a whole number.',
      'Read the prime or composite result.',
      'When the number is composite, review the factor list beneath it.',
    ],
    useCases: [
      'Checking a number for a maths homework task or a quick number theory question.',
      'Confirming that a value is prime before using it in a simple hashing or modulus exercise.',
      'Finding the factors of a small composite number without rewriting long division.',
    ],
    limitations: [
      'Trial division is exact for everyday numbers but slows down as the input grows, so very large integers are not practical.',
      'Decimal input is rounded down to a whole number before testing.',
      'Values below 2, including 0, 1 and negatives, are reported as not prime because primes are whole numbers greater than 1.',
    ],
    privacyInfo: 'The number is tested locally in the page; nothing is sent to a server.',
  },
  'factorial-calculator': {
    seoTitle: 'Factorial Calculator — Exact n! with BigInt',
    seoDescription: 'Calculate n! exactly for whole numbers up to 10,000 using BigInt arithmetic, with a copy or download button for the result.',
    whatItDoes: [
      'Calculates the factorial n! for a whole number by multiplying every integer from 1 to n.',
      'Uses BigInt arithmetic so the exact value is returned instead of a rounded floating-point number.',
    ],
    howToUse: [
      'Enter a whole number n.',
      'Read the exact factorial in the result panel.',
      'Copy the value or download it as a text file.',
    ],
    useCases: [
      'Checking permutations or combinations by hand for probability and statistics questions.',
      'Producing the exact large number for a combinatorics exercise without a scientific calculator rounding it.',
      'Verifying the output of a program that computes factorials.',
    ],
    limitations: [
      'Accepts whole numbers up to 10,000; larger values are outside the supported range.',
      'The result is displayed as a full integer string, so very large results take many digits to display and copy.',
      'It does not compute binomial coefficients or permutations directly, and negative or fractional inputs are not valid factorials.',
    ],
    privacyInfo: 'Arithmetic runs in your browser using built-in BigInt; no value leaves the device.',
  },
  'gcd-lcm-calculator': {
    seoTitle: 'GCD and LCM Calculator — Greatest Common Divisor',
    seoDescription: 'Find the greatest common divisor and least common multiple for two or more positive whole numbers, using the Euclidean algorithm.',
    whatItDoes: [
      'Calculates the greatest common divisor (GCD) and least common multiple (LCM) for a list of positive whole numbers.',
      'Folds the Euclidean algorithm across the whole list, so it works for two numbers or many.',
    ],
    howToUse: [
      'Enter the numbers separated by commas.',
      'Read the GCD and LCM results.',
      'Edit the list to try another set; the values update as you type.',
    ],
    useCases: [
      'Simplifying fractions or ratios by finding the greatest common divisor.',
      'Finding a common denominator for several fractions with the least common multiple.',
      'Solving number theory or scheduling problems that share a common factor or cycle.',
    ],
    limitations: [
      'Accepts positive whole numbers only; decimals, negatives and zero are not valid inputs.',
      'Returns one GCD and one LCM for the whole list rather than pairwise results.',
      'It does not show the intermediate working steps.',
    ],
    privacyInfo: 'Your numbers are processed in local browser memory and are not uploaded.',
  },
  'working-days-calculator': {
    seoTitle: 'Working Days Calculator — Count Weekdays & Holidays',
    seoDescription: 'Count Monday-to-Friday working days between two dates, with weekends and optional public holidays excluded.',
    whatItDoes: [
      'Counts working days between a start date and an end date, skipping Saturdays and Sundays.',
      'Also reports weekend days and lets you exclude holidays that you list in YYYY-MM-DD form.',
    ],
    howToUse: [
      'Choose the start date and the end date.',
      'Check the weekday-only count and the weekend total.',
      'If you need holidays excluded, paste them into the holiday field, one YYYY-MM-DD date per line.',
    ],
    useCases: [
      'Estimating how many business days are left before a deadline or delivery date.',
      'Working out a project schedule or leave entitlement across a holiday period.',
      'Checking a quoted delivery window that counts weekdays only.',
    ],
    limitations: [
      'Only Saturday and Sunday are treated as weekends; your local weekend pattern is not configurable.',
      'Public holidays are not built in. You must add the holidays that apply to your country or company.',
      'Dates are plain calendar dates with no time-zone handling, and both the start and end date are counted if they are weekdays.',
    ],
    privacyInfo: 'Start, end and holiday dates stay on your device and are not stored or shared.',
  },
  'pressure-converter': {
    seoTitle: 'Pressure Converter — Pa, bar, psi, atm & torr',
    seoDescription: 'Convert pressure between pascal, bar, psi, atmosphere and torr with a single value and instant results.',
    whatItDoes: [
      'Converts a pressure value between five common units: pascal, bar, psi, atmosphere and torr.',
      'Reads the value in one unit and returns the same pressure expressed in the others.',
    ],
    howToUse: [
      'Enter the pressure value.',
      'Select the unit it is currently in.',
      'Read the converted pressure, or change the target unit to compare.',
    ],
    example: {
      input: '2 bar to psi',
      output: 'About 29.01 psi',
      note: 'Each unit converts through a common pressure base so the conversion is consistent between any pair.',
    },
    useCases: [
      'Checking a tyre or compressor specification quoted in psi against a gauge marked in bar.',
      'Converting a weather pressure reading in hectopascals or bar to another report unit.',
      'Interpreting a datasheet that lists vacuum or pressure limits in pascals or torr.',
    ],
    limitations: [
      'Covers only pascal, bar, psi, atmosphere and torr; units such as millibar, mmHg or inches of water are not listed.',
      'Results are rounded for display, so very small or very large values can lose trailing precision.',
      'Values are absolute-scale conversions with no gauge-pressure offset and no temperature correction.',
    ],
    privacyInfo: 'The value and unit selection are handled in your browser; no conversion request is sent to a server.',
  },
  'energy-converter': {
    seoTitle: 'Energy Converter — Joules, Calories, kWh & BTU',
    seoDescription: 'Convert energy between joules, calories, watt-hours, kilowatt-hours and BTU with instant browser-based results.',
    whatItDoes: [
      'Converts an energy value between joules, calories, watt-hours, kilowatt-hours and BTU.',
      'Converts through a shared energy base, so every pair of units gives a consistent result.',
    ],
    howToUse: [
      'Type the energy value you start with.',
      'Pick the source unit and the unit you want.',
      'Read the converted energy value.',
    ],
    useCases: [
      'Checking an appliance label that states energy use in kilowatt-hours against one quoted in joules or BTU.',
      'Comparing the energy content of two sources quoted in different units.',
      'Converting a heating or cooling figure between BTU and kilowatt-hours for a comparison.',
    ],
    limitations: [
      'Uses the standard calorie (4.184 J) rather than the nutritional Calorie, and does not include therm or erg units.',
      'Results are plain numbers with rounding for display; no currency or tariff calculation is included.',
      'The conversion covers energy only. Converting to power requires a separate time value.',
    ],
    privacyInfo: 'Conversion happens on your device in local code and no input is transmitted.',
  },
  'power-converter': {
    seoTitle: 'Power Converter — Watts, kW, HP & BTU/h',
    seoDescription: 'Convert power between watts, kilowatts, megawatts, horsepower and BTU per hour. Runs locally in your browser.',
    whatItDoes: [
      'Converts a power value between watts, kilowatts, megawatts, mechanical horsepower and BTU per hour.',
      'Uses the watt as the common base, so you can move between electrical, mechanical and heating units.',
    ],
    howToUse: [
      'Enter the power value.',
      'Choose the unit it is written in and the unit you need.',
      'Read the converted result, such as horsepower to kilowatts.',
    ],
    example: {
      input: '1 hp',
      output: '745.7 W',
      note: 'Mechanical horsepower equals 745.7 watts, and the converter uses that ratio through the watt base.',
    },
    useCases: [
      'Comparing a motor rated in horsepower with a specification written in kilowatts.',
      'Checking an air-conditioner or heater rating quoted in BTU per hour against watts.',
      'Converting a small power supply rating between megawatts, kilowatts and watts for documentation.',
    ],
    limitations: [
      'Horsepower here means mechanical horsepower (745.7 W); metric horsepower (735.5 W) is not a separate option.',
      'Covers five power units only and does not convert energy or torque.',
      'Values are rounded for display and no efficiency factor is applied.',
    ],
    privacyInfo: 'The value and conversion run in the page only. No values are sent to or stored by NOVA Tools.',
  },
  'angle-converter': {
    seoTitle: 'Angle Converter — Degrees, Radians & Gradians',
    seoDescription: 'Convert angles between degrees, radians, gradians, turns and arcminutes for trigonometry, geometry and CSS work.',
    whatItDoes: [
      'Converts an angle between degrees, radians, gradians, turns and arcminutes.',
      'Shows the same angle in the other supported units so you can copy the value your formula expects.',
    ],
    howToUse: [
      'Enter the angle value.',
      'Pick the unit it is measured in.',
      'Read the converted angle, for example degrees to radians.',
    ],
    example: {
      input: '180 degrees',
      output: 'π radians',
      note: 'A straight angle is 180° or π radians, and the converter uses the 180/π relationship.',
    },
    useCases: [
      'Converting a rotation written in degrees into radians for a programming or physics formula.',
      'Translating a survey or mechanical angle quoted in gradians into degrees.',
      'Converting turns or arcminutes from a specification into decimal degrees.',
    ],
    limitations: [
      'Provides decimal output rather than degrees-minutes-seconds notation.',
      'Covers five angle units and does not perform trigonometric calculations.',
      'Very small arcminute values are shown as rounded decimals.',
    ],
    privacyInfo: 'Angle conversion is performed locally; the input is not uploaded or saved.',
  },
  'frequency-converter': {
    seoTitle: 'Frequency Converter — Hz, kHz, MHz, GHz & RPM',
    seoDescription: 'Convert frequency between hertz, kilohertz, megahertz, gigahertz and revolutions per minute, including Hz to RPM.',
    whatItDoes: [
      'Converts a frequency between hertz, kilohertz, megahertz, gigahertz and revolutions per minute.',
      'Uses hertz as the base unit, so rotational speed in RPM can be compared with electrical or radio frequencies.',
    ],
    howToUse: [
      'Enter the frequency value.',
      'Select the source unit and the target unit.',
      'Read the converted frequency.',
    ],
    example: {
      input: '60 rpm',
      output: '1 Hz',
      note: 'Revolutions per minute are divided by 60 to reach hertz before the unit conversion is applied.',
    },
    useCases: [
      'Checking how a motor speed in RPM compares with a drive or signal frequency quoted in hertz.',
      'Converting a radio or clock frequency from megahertz to kilohertz or gigahertz.',
      'Turning a rotational speed into revolutions per second for a physics calculation.',
    ],
    limitations: [
      'Covers five frequency units only; angular frequency (rad/s) and period (seconds) are not included.',
      'RPM is treated as one revolution per minute, so cycles per revolution other than one are not considered.',
      'Results are rounded decimals, not fractions.',
    ],
    privacyInfo: 'Frequency conversion runs in your browser; no values are transmitted or stored.',
  },
  'fuel-economy-converter': {
    seoTitle: 'Fuel Economy Converter — MPG, L/100 km & km/L',
    seoDescription: 'Compare fuel economy in km/L, litres per 100 km, US miles per gallon and imperial miles per gallon.',
    whatItDoes: [
      'Converts between four fuel-economy measures: kilometres per litre, litres per 100 km, US miles per gallon and imperial miles per gallon.',
      'Handles the inverse relationship between distance-per-volume and volume-per-distance units, so the direction of the comparison stays correct.',
    ],
    howToUse: [
      'Enter the fuel economy figure you have.',
      'Choose the unit it is written in and the unit you want to see.',
      'Read the converted figure; higher distance-per-volume values mean better economy, while lower L/100 km values mean better economy.',
    ],
    example: {
      input: '5.5 L/100 km',
      output: 'About 18.2 km/L',
      note: 'Litres per 100 km is an inverse measure, so the converter inverts through kilometres per litre.',
    },
    useCases: [
      'Comparing a car brochure figure in L/100 km with a review quoted in US or imperial MPG.',
      'Checking fuel consumption figures when moving between countries that use different measures.',
      'Estimating how far a given efficiency in km/L would travel on a full tank.',
    ],
    limitations: [
      'US MPG and imperial MPG are different units and the converter keeps them separate.',
      'Assumes steady combined consumption; real driving, load, terrain and fuel type are not modelled.',
      'It does not convert fuel price or total trip cost.',
    ],
    privacyInfo: 'Fuel-economy values are calculated on your device and are not sent to or stored by NOVA Tools.',
  },
});

Object.assign(TOOL_SEO_DEPTH, {
  'number-to-words': {
    seoTitle: 'Number to Words — Spell Numbers in English',
    seoDescription: 'Write a number in English words for cheques, invoices and contracts. Converts whole numbers up to one quadrillion locally.',
    whatItDoes: [
      'Spells out a number in English words, from single digits up to one quadrillion.',
      'Splits the number into three-digit chunks so each group is named with its scale, such as thousand, million or billion.',
    ],
    howToUse: [
      'Type or paste a number into the input field.',
      'Read the English wording in the output area.',
      'Copy the words for a cheque, invoice or document.',
    ],
    example: {
      input: '1234567',
      output: 'one million, two hundred thirty-four thousand, five hundred sixty-seven',
      note: 'Each three-digit chunk is named in order and joined with commas.',
    },
    useCases: [
      'Writing the amount in words on a cheque or bank transfer form.',
      'Checking how a large figure should be spelled in an invoice or legal document.',
      'Preparing readable numbers for a screen reader script or voice-over.',
    ],
    limitations: [
      'Covers whole numbers up to one quadrillion; decimals, currency symbols and negative signs are not converted into cents or minus wording.',
      'Uses US-style short scale naming (million, billion, trillion) and does not localise to other numbering conventions.',
      'Does not add currency words such as dollars or rupees.',
    ],
    privacyInfo: 'The number is converted in your browser. Nothing is sent to or saved by NOVA Tools.',
  },
  'scientific-notation-converter': {
    seoTitle: 'Scientific Notation Converter — Standard Form',
    seoDescription: 'Convert a decimal number into scientific and engineering notation with a chosen number of significant figures.',
    whatItDoes: [
      'Rewrites a decimal number as a mantissa and a power of ten in scientific notation.',
      'Also shows the engineering variant, where the exponent is a multiple of three, using the number of significant figures you select.',
    ],
    howToUse: [
      'Enter a decimal number, including very small or very large values.',
      'Choose how many significant figures to show.',
      'Read the scientific and engineering forms together.',
    ],
    example: {
      input: '0.00042',
      output: '4.200 × 10^-4',
      note: 'The mantissa is normalised so one non-zero digit sits before the decimal point.',
    },
    useCases: [
      'Writing a very large or very small measurement in standard form for a lab report.',
      'Checking how a value should be rounded and written at a set number of significant figures.',
      'Converting an engineering value such as capacitance or resistance into a form with an exponent that is a multiple of three.',
    ],
    limitations: [
      'Accepts ordinary decimal or scientific input; it does not evaluate expressions or convert units.',
      'Rounding follows the chosen significant figures, so digits beyond that point are lost in the displayed output.',
      'Extremely large exponents beyond normal JavaScript number range are not supported.',
    ],
    privacyInfo: 'Conversion runs locally in the page; the number is never uploaded.',
  },
  'word-density-checker': {
    seoTitle: 'Word Density Checker — Repeated Words & Share',
    seoDescription: 'See the most repeated words in pasted text with their counts and percentage share of the total word count.',
    whatItDoes: [
      'Counts how often each word appears in your text and lists the top 20 with density bars.',
      'Shows each word as a percentage of the total number of words, so you can spot repetition at a glance.',
    ],
    howToUse: [
      'Paste or type your text into the input area.',
      'Read the ranked word list with counts and percentage bars.',
      'Revise any word that appears more often than the topic needs.',
    ],
    example: {
      input: 'the cat and the dog',
      output: 'the appears 2 times',
      note: 'The word “the” is 40% of the five words in this short sample.',
    },
    useCases: [
      'Spotting accidental repetition in an article or caption before publishing.',
      'Checking keyword frequency in copy without stuffing the text.',
      'Reviewing a speech or script for overused filler words.',
    ],
    limitations: [
      'Treats words as case-insensitive tokens, so “The” and “the” count together, and it does not group stemmed forms such as “run” and “running”.',
      'Density is a count divided by total words; it is not a search ranking score or an SEO guarantee.',
      'Only the top 20 words are listed, and punctuation is stripped for counting.',
    ],
    privacyInfo: 'Your text is analysed in the page and is not uploaded, saved or shared.',
  },
  'unit-price-calculator': {
    seoTitle: 'Unit Price Calculator — Compare Cost per Unit',
    seoDescription: 'Compare two offers by price per unit to see which product is the better value. Enter price and quantity for each item.',
    whatItDoes: [
      'Calculates the price per unit for two products from their price and quantity.',
      'Highlights which offer has the lower unit price so the better value is clear.',
    ],
    howToUse: [
      'Enter the price and quantity for the first offer.',
      'Enter the price and quantity for the second offer.',
      'Read both unit prices and see which one is lower.',
    ],
    example: {
      input: '10 for 2 kg vs 4 for 500 g',
      output: '5 vs 8 per kg',
      note: 'Each price is divided by its quantity, so 500 g is entered as 0.5 kg or 500 g consistently in both offers.',
    },
    useCases: [
      'Checking whether a larger pack is actually cheaper than a smaller one at the supermarket.',
      'Comparing bulk and single-item prices before ordering supplies.',
      'Confirming that a two-for-one promotion beats a smaller pack.',
    ],
    limitations: [
      'Compares two offers only and assumes both quantities use the same unit.',
      'It does not account for quality, shipping, wastage or multi-buy rules.',
      'A quantity of zero cannot be priced, so each offer needs a positive amount.',
    ],
    privacyInfo: 'Price and quantity entries stay in your browser and are never transmitted.',
  },
  'base64-to-image': {
    seoTitle: 'Base64 to Image — Decode Data URL to PNG/JPG',
    seoDescription: 'Paste Base64 text or an image data URL to preview the decoded image and download it as a file, all inside your browser.',
    whatItDoes: [
      'Decodes a Base64 image string or a data URL into a viewable image.',
      'Checks the payload and shows a preview with a download button when the data represents a supported image.',
    ],
    howToUse: [
      'Paste the Base64 string or a data:image/... URL into the input box.',
      'Review the image preview that appears once the data is decoded.',
      'Download the image file to your device.',
    ],
    example: {
      input: 'iVBORw0KGgo...',
      output: 'Visible PNG preview and download link',
      note: 'A data URL works the same way as the raw Base64 string.',
    },
    useCases: [
      'Recovering an image stored inline in a CSS file, HTML email or JSON response.',
      'Checking that an image data URL is valid before adding it to a page.',
      'Saving a small inline icon or logo as a normal image file.',
    ],
    limitations: [
      'Only raster image payloads that the browser can display (such as PNG, JPEG, GIF and WebP) are useful here; arbitrary binary data is not an image.',
      'The output format follows the original payload and cannot be chosen in advance.',
      'Large Base64 strings can be slow to paste and preview on low-memory devices.',
    ],
    privacyInfo: 'The image data is decoded entirely in your browser; it is not uploaded or stored on a server.',
  },
  'favicon-generator': {
    seoTitle: 'Favicon Generator — App, Touch & PWA Icons',
    seoDescription: 'Turn one square image into favicon, Apple touch icon and PWA icon PNGs from 16 to 512 px, with individual downloads.',
    whatItDoes: [
      'Creates six PNG icon sizes from one square source image, covering favicons, an Apple touch icon and PWA icons.',
      'Shows a preview of each size and lets you download the files you need.',
    ],
    howToUse: [
      'Choose a square image, ideally at least 512 × 512 pixels.',
      'Check the preview for each generated size.',
      'Download the sizes that match your site or app manifest.',
    ],
    example: {
      input: 'square logo',
      output: '16 to 512 px PNG icons',
      note: 'The source is drawn into each target canvas size and exported as PNG.',
    },
    useCases: [
      'Preparing the icon files needed by a browser tab, an iPhone home screen and a PWA manifest.',
      'Refreshing a site icon set after a logo change.',
      'Producing a quick app icon for a prototype from a single square logo.',
    ],
    limitations: [
      'Expects a square source image; a non-square logo is not letterboxed automatically, so it can look distorted.',
      'Outputs PNG only, with no .ico container and no editable mask or padding options.',
      'Transparency is kept from the source, but background colour cannot be added.',
    ],
    privacyInfo: 'Your image is resized on canvas in the browser and never leaves the device.',
  },
  'image-metadata-viewer': {
    seoTitle: 'Image Metadata Viewer — Size & Dimensions',
    seoDescription: 'Inspect an image file name, type, size, modified date and pixel dimensions without uploading it to a server.',
    whatItDoes: [
      'Shows the browser-reported file name, MIME type, size and last-modified date for an image.',
      'Displays the pixel width and height next to a preview so you can confirm the real dimensions.',
    ],
    howToUse: [
      'Choose or drop an image file.',
      'Review the file details and the pixel dimensions.',
      'Check the preview to confirm it is the image you expected.',
    ],
    example: {
      input: 'photo.jpg',
      output: '1920 × 1080, 2.4 MB',
      note: 'File size is the actual byte count reported by the browser.',
    },
    useCases: [
      'Checking the pixel dimensions of an image before uploading it to a website or form.',
      'Confirming the file type of an image whose extension looks wrong.',
      'Reading the file size and modification date when organising photos.',
    ],
    limitations: [
      'Lists file and dimension details only; EXIF camera data, GPS coordinates, colour profile and orientation tags are not parsed.',
      'The modified date comes from the file metadata reported by the browser, which some systems do not preserve.',
      'Very large images may take a moment to decode for the dimension preview.',
    ],
    privacyInfo: 'The image is read locally in the browser. It is not uploaded, and the file contents are not transmitted anywhere.',
  },
  'pdf-page-counter': {
    seoTitle: 'PDF Page Counter — Count Pages Online Privately',
    seoDescription: 'Count the pages in a PDF file locally in your browser and see the page count beside the file size. No upload required.',
    whatItDoes: [
      'Opens a PDF in the browser and reports how many pages it contains.',
      'Also shows the file size so you can judge whether the document needs optimisation.',
    ],
    howToUse: [
      'Choose or drop a PDF file.',
      'Read the page count and the file size shown in the result card.',
      'Pick another PDF to check a different file.',
    ],
    example: {
      input: 'report.pdf',
      output: '12 pages',
      note: 'The count comes from the PDF page tree read with pdf-lib.',
    },
    useCases: [
      'Checking the page count of a print job before sending it to a printer.',
      'Verifying the length of a merged or split PDF after another operation.',
      'Confirming a form or report meets a page limit.',
    ],
    limitations: [
      'Reports the page tree count only; it does not detect blank pages, show thumbnails or read text.',
      'Damaged or password-protected PDFs may fail to open and show an error instead of a count.',
      'Very large PDFs are read into memory, so they need enough free browser memory.',
    ],
    privacyInfo: 'The PDF is parsed in your browser with pdf-lib and is never uploaded to a server.',
  },
  'pdf-metadata-viewer': {
    seoTitle: 'PDF Metadata Viewer — Title, Author & Dates',
    seoDescription: 'Read the title, author, subject, producer, creator and dates stored inside a PDF document, locally in your browser.',
    whatItDoes: [
      'Displays the standard document information stored in a PDF, such as its title, author, producer and creation date.',
      'Reads the metadata through pdf-lib without editing or rewriting the original file.',
    ],
    howToUse: [
      'Choose or drop a PDF file.',
      'Review the metadata rows shown for the document.',
      'Treat missing fields as absent metadata: the PDF simply does not contain them.',
    ],
    example: {
      input: 'report.pdf',
      output: 'title, author, created date',
      note: 'Fields that were never set in the document are left empty.',
    },
    useCases: [
      'Checking a document title and author before publishing or sharing a PDF.',
      'Reviewing creation and modification dates on a received file.',
      'Confirming which producer created a PDF when troubleshooting export problems.',
    ],
    limitations: [
      'Shows only the standard PDF information dictionary; embedded XMP metadata and custom fields are not displayed.',
      'The viewer is read-only and cannot edit or remove metadata; use PDF Metadata Editor for changes.',
      'Encrypted PDFs may not open for reading.',
    ],
    privacyInfo: 'The file is read in your browser and is not uploaded or stored.',
  },
  'pdf-watermark': {
    seoTitle: 'PDF Watermark Tool — Add Text to Every Page',
    seoDescription: 'Stamp text such as DRAFT or CONFIDENTIAL on every page of a PDF with adjustable size and opacity, then download a new copy.',
    whatItDoes: [
      'Adds a centred text watermark to each page of a PDF.',
      'Lets you adjust the watermark text, size and opacity, then saves the result as a new PDF.',
    ],
    howToUse: [
      'Choose or drop a PDF file.',
      'Enter the watermark text and adjust the size and opacity.',
      'Download the new watermarked copy; the original stays unchanged.',
    ],
    example: {
      input: 'DRAFT on every page',
      output: 'new watermarked PDF',
      note: 'A standard PDF font is embedded and drawn on each page before saving.',
    },
    useCases: [
      'Marking a draft or confidential document before sending it to a client.',
      'Adding a company name or review status across every page of a proof.',
      'Stamping a copy for internal circulation while keeping the original clean.',
    ],
    limitations: [
      'Supports text watermarks only; image or logo watermarks and per-page positions are not available.',
      'The watermark is drawn as a new layer, so a reader could still extract or cover it; it is not tamper-proof redaction.',
      'Very long watermark text can run outside the page area instead of wrapping.',
    ],
    privacyInfo: 'The PDF is opened, stamped and saved entirely in your browser; it is never uploaded.',
  },
});

Object.assign(TOOL_SEO_DEPTH, {
  'world-clock': {
    seoTitle: 'World Clock — Live Time in Any Time Zone',
    seoDescription: 'View the current local time in cities around the world. Add or remove time zones and see each live clock and date.',
    howToUse: [
      'Pick a time zone to add it to the clock list.',
      'Read the live time and date for each zone.',
      'Remove zones you no longer need to keep the list short.',
    ],
    useCases: [
      'Checking the right hour to call a colleague or client in another country.',
      'Planning a meeting across several time zones before sending invites.',
      'Watching a release, match or event that starts at a foreign local time.',
    ],
    limitations: [
      'Uses the time-zone list provided by your browser through Intl.DateTimeFormat, so the available zones and rules depend on the browser version.',
      'Shows time only; it does not convert or schedule events across zones.',
      'The list is not synced between devices.',
    ],
    privacyInfo: 'The clock reads the time on your device and the browser time-zone database. Nothing about your zones is uploaded.',
  },
  'countdown-timer': {
    seoTitle: 'Countdown Timer — Minutes & Seconds Countdown',
    seoDescription: 'Run a countdown timer with start, pause, resume and reset controls plus a progress bar. Set any number of minutes and seconds.',
    howToUse: [
      'Set the minutes and seconds for the countdown.',
      'Start the timer and pause or resume as needed.',
      'Use reset to return to the starting time.',
    ],
    useCases: [
      'Timing a short task, break or classroom exercise.',
      'Keeping a presentation or cooking step to an exact duration.',
      'Running a quick countdown during a test or practice session.',
    ],
    limitations: [
      'Runs in the current tab only; closing or reloading the page cancels the countdown.',
      'No sound alarm or system notification is sent when the time reaches zero.',
      'Accuracy depends on the browser keeping the tab active; background throttling can affect the display.',
    ],
    privacyInfo: 'The timer runs locally in your browser and no data is transmitted or stored.',
  },
  'pin-generator': {
    seoTitle: 'PIN Generator — Random Secure Numeric PINs',
    seoDescription: 'Create random numeric PIN codes with a chosen length and quantity using cryptographic randomness in your browser.',
    howToUse: [
      'Choose how many digits each PIN should have.',
      'Set how many PINs you want.',
      'Generate the codes and copy the PINs you need.',
    ],
    useCases: [
      'Creating one-time setup PINs for test accounts or devices.',
      'Generating numeric codes for a classroom activity or giveaway.',
      'Producing several candidate PINs before choosing one to set.',
    ],
    limitations: [
      'Produces digits only; it cannot include letters or symbols. Use the Password Generator for mixed-character secrets.',
      'Generated PINs are not saved, so copy them before leaving the page.',
      'A short numeric PIN has few possible values; use a longer length where the device allows it.',
    ],
    privacyInfo: 'PINs are generated with crypto.getRandomValues on your device and are never stored or sent.',
  },
  'username-generator': {
    seoTitle: 'Username Generator — Name & Handle Ideas',
    seoDescription: 'Create username ideas from word lists with optional separators and numbers. Pick how many to generate and copy the handles.',
    howToUse: [
      'Choose how many names to generate.',
      'Pick a separator and decide whether to add digits.',
      'Generate the list and copy the username you like.',
    ],
    useCases: [
      'Finding an available-looking handle for a new game account or forum profile.',
      'Brainstorming display names for a side project or social account.',
      'Getting several name ideas at once instead of guessing one at a time.',
    ],
    limitations: [
      'Combines random dictionary words; it does not check whether a username is available on any service.',
      'Suggestions may contain real words by chance and are not screened for meaning.',
      'The list is not saved after you reload the page.',
    ],
    privacyInfo: 'Names are assembled in your browser from local word lists; nothing is transmitted or saved.',
  },
  'random-date-generator': {
    seoTitle: 'Random Date Generator — Pick Dates in a Range',
    seoDescription: 'Generate up to 100 random calendar dates between two dates, with an option for unique results. Dates are picked locally.',
    howToUse: [
      'Choose the earliest and latest dates for the range.',
      'Set how many dates you want, up to 100.',
      'Generate the list; turn on uniqueness if duplicates are not wanted.',
    ],
    useCases: [
      'Creating sample dates for a form test, spreadsheet template or mock data set.',
      'Picking random days for a reading challenge or study schedule.',
      'Testing how a calendar feature handles scattered dates.',
    ],
    limitations: [
      'Picks whole calendar days only, with no time of day and no time-zone handling.',
      'A range smaller than the requested count cannot give unique dates.',
      'The result is a date list for practical use, not a certified draw for prizes.',
    ],
    privacyInfo: 'Dates are generated in your browser from the range you enter and are not sent anywhere.',
  },
  'sitemap-xml-generator': {
    seoTitle: 'Sitemap XML Generator — Build sitemap.xml Online',
    seoDescription: 'Build a valid sitemap.xml file from a list of page URLs. Validates each URL, escapes XML and lets you download the result.',
    howToUse: [
      'Paste one complete URL per line, starting with https://.',
      'Choose change frequency and priority hints if you need them.',
      'Generate the XML and download the sitemap.xml file.',
    ],
    useCases: [
      'Creating a first sitemap for a small static website.',
      'Assembling a sitemap for a short URL list during a migration.',
      'Generating a valid urlset to check against your server output.',
    ],
    limitations: [
      'Produces one <urlset> file; it does not create a sitemap index or split large lists past the search-engine limits.',
      'Only URLs you list are included; the tool does not crawl a site or detect pages.',
      'Change frequency and priority are hints only and do not control how search engines crawl.',
    ],
    privacyInfo: 'Your URL list is processed in your browser and is not uploaded or saved.',
  },
  'utm-builder': {
    seoTitle: 'UTM Builder — Create Campaign Tracking URLs',
    seoDescription: 'Add UTM parameters such as utm_source and utm_medium to a destination link using proper URL encoding.',
    howToUse: [
      'Enter the destination URL.',
      'Fill in the campaign fields you need, such as source, medium and campaign name.',
      'Copy the finished tracking link.',
    ],
    useCases: [
      'Tagging links in a newsletter so analytics can attribute the visits.',
      'Building consistent campaign URLs for social posts and partner placements.',
      'Checking that existing query parameters are kept intact when tracking values are added.',
    ],
    limitations: [
      'Only builds the URL; it does not shorten links or track clicks.',
      'It does not validate campaign names against your analytics convention.',
      'Destination sites may strip or ignore UTM parameters.',
    ],
    privacyInfo: 'Links are built locally with the URL API; nothing is sent to a server or saved.',
  },
});

Object.assign(TOOL_SEO_DEPTH, {
  'rot13-converter': {
    seoTitle: 'ROT13 Converter — Encode & Decode ROT13 Text',
    seoDescription: 'Convert text with the ROT13 letter-substitution cipher in your browser. Letters shift by 13 places while digits and symbols stay as they are.',
    useCases: [
      'Hiding a spoiler, puzzle answer or punchline in a forum thread where readers can decode it themselves.',
      'Checking ROT13 examples for a cryptography or programming lesson.',
      'Quickly encoding short test strings without an online account.',
    ],
    limitations: [
      'Shifts A–Z letters only; digits, punctuation and non-Latin characters are unchanged.',
      'ROT13 is easily reversible and is not encryption. Never use it to protect secrets or passwords.',
      'Uppercase and lowercase letters keep their case through the shift.',
    ],
    privacyInfo: 'Text is transformed in the page with local JavaScript and is not uploaded.',
  },
  'morse-code-converter': {
    seoTitle: 'Morse Code Converter — Text to Morse & Back',
    seoDescription: 'Translate text into Morse code or decode Morse back into letters, numbers and common punctuation in your browser.',
    useCases: [
      'Learning Morse patterns for a hobby, scout activity or radio practice.',
      'Checking a Morse phrase for a puzzle or film prop.',
      'Decoding a message a friend sent as dots and dashes.',
    ],
    limitations: [
      'Uses standard International Morse for letters, digits and common punctuation; unsupported characters are skipped or left unmapped.',
      'Decoding expects dot and dash groups separated by spaces and words separated consistently.',
      'It translates text only and does not play audio tones.',
    ],
    privacyInfo: 'Translation runs locally; the message is never sent to a server.',
  },
  'binary-text-converter': {
    seoTitle: 'Binary to Text Converter — UTF-8 Encode & Decode',
    seoDescription: 'Convert UTF-8 text to 8-bit binary and turn binary groups back into readable text. Runs locally in your browser.',
    useCases: [
      'Showing how a word is stored as bytes for a computer science lesson.',
      'Checking a binary string found in a log or puzzle.',
      'Producing 8-bit binary output for a test fixture or exercise.',
    ],
    limitations: [
      'Expects complete 8-bit byte groups when decoding; stray bits or wrong lengths return an error message.',
      'Encodes text as UTF-8 bytes, so non-ASCII characters can use more than one 8-bit group.',
      'It is a formatting converter, not a file or image encoder.',
    ],
    privacyInfo: 'The conversion happens in your browser and no text or bits leave the page.',
  },
  'hmac-generator': {
    seoTitle: 'HMAC Generator — SHA-256, SHA-384 & SHA-512',
    seoDescription: 'Create an HMAC signature from a message and secret key using SHA-1, SHA-256, SHA-384 or SHA-512 in your browser.',
    whatItDoes: [
      'Signs a message with a secret key using the Web Crypto HMAC algorithm.',
      'Offers SHA-1, SHA-256, SHA-384 and SHA-512, with the signature shown as hex or Base64.',
    ],
    howToUse: [
      'Enter the message text.',
      'Enter the secret key and choose the hash algorithm.',
      'Copy the hex or Base64 signature for comparison or testing.',
    ],
    useCases: [
      'Testing how a webhook provider signs its payload before writing server verification code.',
      'Cross-checking an HMAC value in a test fixture or API documentation example.',
      'Learning the difference between a plain hash and a keyed signature.',
    ],
    limitations: [
      'Signs UTF-8 text only; it does not accept files or binary payloads.',
      'SHA-1 is offered for legacy compatibility and should not be chosen for new authentication systems.',
      'The key stays in memory, so avoid pasting live production secrets into any web page.',
    ],
    privacyInfo: 'The message and key are processed with Web Crypto on your device. They are not sent to a server or stored.',
  },
  'crc32-checksum': {
    seoTitle: 'CRC32 Checksum Calculator — Text Integrity',
    seoDescription: 'Calculate the CRC-32 checksum of text as an eight-character hexadecimal value for quick integrity checks.',
    useCases: [
      'Comparing a short text string against a CRC-32 value quoted in a protocol document.',
      'Generating a compact checksum for a test message or configuration fragment.',
      'Checking that a copied string was not altered in transmission.',
    ],
    limitations: [
      'CRC-32 detects accidental corruption only. It is not a cryptographic hash and must not be used for security or passwords.',
      'Processes pasted text, not files; use the File Hash Checker for files.',
      'A matching CRC-32 does not prove that two strings are identical in every possible case.',
    ],
    privacyInfo: 'The checksum is computed locally on your device. The text is not transmitted or saved.',
  },
  'daily-task-planner': {
    seoTitle: 'Daily Task Planner — Time-Blocked Day Plan',
    seoDescription: 'Plan your day with timed tasks, low, normal and high priorities, and tick items off as you complete them in the browser.',
    useCases: [
      'Laying out a study or workday with a start time for each task.',
      'Focusing on the high-priority items first and keeping low-priority tasks visible.',
      'Ticking off completed items through the day to see what is left.',
    ],
    limitations: [
      'The plan is stored in this browser only; it does not sync between devices or to an account.',
      'Tasks are organised by time and priority and do not carry over automatically to the next day.',
      'Clearing browser site data removes the saved plan.',
    ],
    privacyInfo: 'Your tasks are saved only in this browser localStorage. Nothing is uploaded or shared.',
  },
  'sentence-case-converter': {
    seoTitle: 'Sentence Case Converter — Fix Capital Letters',
    seoDescription: 'Convert pasted text to sentence case: each sentence starts with a capital and the rest is lowercase. Keeps line breaks intact.',
    whatItDoes: [
      'Lowercases the input and then capitalises the first letter of each sentence.',
      'Starts a new sentence after sentence-ending punctuation and after line breaks, so lists and paragraphs stay readable.',
    ],
    howToUse: [
      'Paste text that has inconsistent or all-caps capitalisation.',
      'Read the corrected sentence-case copy in the output panel.',
      'Copy or download the result.',
    ],
    example: {
      input: 'the QUICK fox. it jumps.',
      output: 'The quick fox. It jumps.',
      note: 'Each sentence keeps its wording; only the capital letters change.',
    },
    useCases: [
      'Fixing subtitles, captions or notes that were typed in all caps.',
      'Standardising sentences copied from a document with mixed casing.',
      'Preparing readable copy before checking it with a readability tool.',
    ],
    limitations: [
      'Uses simple sentence boundary rules; abbreviations such as “e.g.” or “Dr.” can start a new capital it should not.',
      'Proper nouns and acronyms are lowercased unless they begin a sentence, so brand names and initials need a manual check.',
      'It does not add missing punctuation or correct spelling.',
    ],
    privacyInfo: 'Text is converted in browser memory and is not uploaded or saved.',
  },
});

Object.assign(TOOL_SEO_DEPTH, {
  'text-repeater': {
    seoTitle: 'Text Repeater — Repeat Words & Lines Online',
    seoDescription: 'Repeat a word, sentence or block of lines up to 500 times with a separator of your choice. Each line can also repeat separately.',
    howToUse: [
      'Type or paste the text you want to repeat.',
      'Set the repeat count and choose a separator.',
      'Choose whether to repeat the whole block or each line, then copy the output.',
    ],
    useCases: [
      'Filling a test field or fixture with repeated placeholder text.',
      'Creating a quick list of repeated labels or filler lines for a mock-up.',
      'Building a padding string without retyping the same text many times.',
    ],
    limitations: [
      'Repeats text up to 500 times per run, so much larger outputs need several runs.',
      'The separator is inserted literally; it is not auto-escaped for a particular file format.',
      'Very large outputs can be slow to copy on mobile devices.',
    ],
    privacyInfo: 'The repeated text is built in your browser and is not uploaded or saved.',
  },
  'word-frequency-counter': {
    seoTitle: 'Word Frequency Counter — Count Repeated Words',
    seoDescription: 'Count how often each word appears in your text and see its share of the total word count. Optionally ignore common words.',
    howToUse: [
      'Paste the text you want to analyse.',
      'Set how many words to list and turn on the option to ignore common words if needed.',
      'Read each word, its count and its percentage share.',
    ],
    useCases: [
      'Spotting overused words before publishing an article or transcript.',
      'Checking which topics dominate a batch of feedback comments.',
      'Comparing vocabulary in two drafts for a school assignment.',
    ],
    limitations: [
      'Counts whole word tokens with a letter-and-number pattern, so “run” and “running” are counted separately.',
      'Tokens are matched case-insensitively, and punctuation is ignored.',
      'Only the requested number of top words is listed; the full vocabulary is not exported.',
    ],
    privacyInfo: 'The text is tokenised and counted locally in the page; nothing is sent to a server.',
  },
  'line-numbering-tool': {
    seoTitle: 'Line Numbering Tool — Add Numbers to a List',
    seoDescription: 'Add sequential line numbers to pasted lines with a custom start value and separator, useful for numbered lists and references.',
    useCases: [
      'Number lines in a plan, checklist or reference list before sharing.',
      'Adding line numbers to a code excerpt or log sample for review comments.',
      'Continuing a list from a chosen start value after a first numbered section.',
    ],
    limitations: [
      'Splits on line breaks only and numbers every line, including blank lines.',
      'The separator and start number are literal text and cannot be styled per line.',
      'It does not wrap long lines or renumber existing numbers already present in the text.',
    ],
    privacyInfo: 'The pasted lines are numbered in browser memory and are not uploaded or saved.',
  },
  'email-extractor': {
    seoTitle: 'Email Extractor — Pull Email Addresses from Text',
    seoDescription: 'Extract every email address from pasted text, remove duplicates and sort them into a clean list you can copy.',
    useCases: [
      'Collecting contact addresses from a long email thread or document.',
      'Turning a mixed list of names and notes into a plain address list.',
      'Removing duplicate addresses from two combined mailing lists.',
    ],
    limitations: [
      'Uses a practical pattern to find addresses; unusual formats or addresses written with spaces can be missed.',
      'It does not verify whether an address exists or is deliverable.',
      'Only extracts addresses present in the pasted text; it does not scan files or websites.',
    ],
    privacyInfo: 'Pasted text is scanned locally and the addresses are not uploaded or stored.',
  },
  'url-extractor': {
    seoTitle: 'URL Extractor — Find & Deduplicate Links in Text',
    seoDescription: 'Find every http or https link in a block of text and produce a clean, unique list that you can copy or download.',
    useCases: [
      'Collecting reference links from a research document or chat log.',
      'Turning a list of mixed notes into a clean set of URLs for review.',
      'Removing repeated links from a combined list before sharing.',
    ],
    limitations: [
      'Matches http and https addresses only; bare domains without a scheme are not extracted.',
      'Links are read as text and are not opened or checked for availability.',
      'Trailing punctuation next to a link can be trimmed or kept depending on the surrounding text.',
    ],
    privacyInfo: 'Links are found in your browser and are not opened, fetched or uploaded by the tool.',
  },
  'remove-punctuation': {
    seoTitle: 'Remove Punctuation — Clean Text Instantly',
    seoDescription: 'Strip punctuation from text while optionally keeping apostrophes and hyphens. Spacing is normalised as punctuation is removed.',
    useCases: [
      'Preparing text for word counts, sorting or keyword analysis.',
      'Cleaning speech-to-text output before pasting it into a script or subtitle file.',
      'Creating plain word lists from sentences for a game or flashcard set.',
    ],
    limitations: [
      'Keeps letters, digits and whitespace only, apart from the apostrophe and hyphen options you enable.',
      'Symbols such as currency signs, emoji and accented punctuation are removed along with ordinary punctuation.',
      'It does not correct spelling or rebuild sentences after punctuation is gone.',
    ],
    privacyInfo: 'Text is cleaned in browser memory and is not uploaded or stored.',
  },
  'css-minifier': {
    seoTitle: 'CSS Minifier — Compress CSS & Remove Comments',
    seoDescription: 'Shrink CSS by removing comments and unnecessary whitespace and see how many characters were saved. Runs in your browser.',
    howToUse: [
      'Paste the CSS you want to shrink.',
      'Run the minifier and compare the output size with the input size.',
      'Copy the result for use in your project.',
    ],
    useCases: [
      'Trimming a small stylesheet before pasting it into a page or inline style block.',
      'Checking how much space comments and indentation take in a hand-written CSS file.',
      'Preparing a compact CSS snippet for a test or documentation example.',
    ],
    limitations: [
      'Removes comments, collapses whitespace and trims space around punctuation; it does not rename classes or restructure rules.',
      'Runs on pasted CSS text only and does not read files or preprocessors such as Sass or Less.',
      'Review the output before publishing, because hand-written CSS with unusual syntax can be changed by aggressive whitespace removal.',
    ],
    privacyInfo: 'Your CSS stays in the browser and is not uploaded or stored.',
  },
  'javascript-minifier': {
    seoTitle: 'JavaScript Minifier — Shrink JS & Strip Comments',
    seoDescription: 'Reduce JavaScript size with a basic comment and whitespace minifier that keeps string contents intact. Runs locally.',
    useCases: [
      'Compacting a short helper script before embedding it in a page or bookmarklet.',
      'Checking the size difference comments and formatting make in a snippet.',
      'Cleaning code pasted from a notes app for a quick test.',
    ],
    limitations: [
      'Removes comments and unnecessary whitespace without renaming identifiers; it is not a full production optimiser or bundler.',
      'Modern syntax and template literals are passed through; always test the minified output in a console before shipping.',
      'It does not minify CSS, HTML, TypeScript or JSX.',
    ],
    privacyInfo: 'Code is processed locally in the page and is not sent to a server or saved.',
  },
  'xml-formatter': {
    seoTitle: 'XML Formatter — Validate & Pretty-Print XML',
    seoDescription: 'Validate XML and format it with clear indentation. Parser errors are reported with a message so you can fix malformed markup.',
    howToUse: [
      'Paste the XML you want to check.',
      'Choose the indent size.',
      'Format the document and read any parser error if it is invalid.',
    ],
    useCases: [
      'Making a minified XML response readable before debugging it.',
      'Checking a feed, SVG or configuration file for missing closing tags.',
      'Preparing a tidy XML example for documentation or a support ticket.',
    ],
    limitations: [
      'Requires well-formed XML; unknown entities or HTML-style loosely closed tags are reported as errors.',
      'It formats and validates syntax only and does not check against an XSD or DTD schema.',
      'Comments and text content are kept, while attribute order is left as written.',
    ],
    privacyInfo: 'The XML is parsed with the browser parser and is not uploaded or stored.',
  },
  'html-to-text': {
    seoTitle: 'HTML to Text — Extract Readable Plain Text',
    seoDescription: 'Turn HTML markup into readable plain text with sensible line breaks for paragraphs, headings and list items.',
    useCases: [
      'Copying the text from a web page or email template without the markup.',
      'Checking what a newsletter will read like with styles and images removed.',
      'Preparing a plain-text version of an HTML snippet for a message or document.',
    ],
    limitations: [
      'Uses the browser parser in DOMParser mode and reads text content; scripts are not run.',
      'Images, links and formatting are dropped, so link targets are not preserved in the text output.',
      'Tables are flattened into text lines, and visual layout is not reproduced.',
    ],
    privacyInfo: 'The markup is parsed locally in your browser and is never uploaded.',
  },
});

// Unique copy for pages that previously shared identical privacy or step text.
Object.assign(TOOL_SEO_DEPTH, {
  'png-to-jpg': {
    privacyInfo: 'Your PNG is decoded on a canvas in this tab and encoded to JPEG locally. The file is never uploaded or stored.',
  },
  'number-base-converter': {
    privacyInfo: 'Each base conversion is computed in browser memory from the decimal value you type and is not transmitted.',
  },
  'palindrome-checker': {
    privacyInfo: 'The palindrome check runs on the text in this tab and is not uploaded.',
  },
  'leap-year-checker': {
    privacyInfo: 'The year is tested for leap-year rules in your browser; no date or year is sent to a server.',
  },
  'base32-decoder': {
    privacyInfo: 'The Base32 string is decoded in this browser tab; the encoded data is not uploaded.',
  },
  'base58-decoder': {
    privacyInfo: 'Base58 decoding runs in local browser memory and the input is never sent to a server.',
  },
  'text-to-slug': {
    privacyInfo: 'The slug is generated from your headline in local browser memory and no text is uploaded.',
  },
  'roman-numeral-converter': {
    privacyInfo: 'Numeral conversion happens in the page on your device; the value you enter is not sent anywhere.',
  },
  'vowel-consonant-counter': {
    privacyInfo: 'Character counts are computed in the page from the pasted text and nothing is uploaded.',
  },
  'json-to-ini': {
    howToUse: [
      'Paste a JSON object whose top-level keys are section names.',
      'Run the converter to build [section] headers with key=value lines beneath them.',
      'Copy the INI text into your configuration file.',
    ],
  },
  'json-to-properties': {
    howToUse: [
      'Paste a JSON object into the input box.',
      'Run the converter to flatten nested keys with dots and escape values.',
      'Copy the key=value lines into a .properties file.',
    ],
  },
});

const GENERIC_PRIVACY = 'Everything runs in your browser. This tool sends no input to a server.';

/**
 * Replace the shared legacy privacy sentence on one-line utility tools with a
 * statement that names the tool and the kind of input it handles. The factual
 * claim is unchanged: the tool runs locally. This prevents one identical
 * paragraph from appearing on more than a hundred different tool pages.
 */
export function resolveToolPrivacyInfo(input: {
  name: string;
  category?: string;
  slug: string;
  privacyInfo?: string;
  isLocal?: boolean;
  requiresServer?: boolean;
}): string | undefined {
  if (input.privacyInfo !== GENERIC_PRIVACY) return input.privacyInfo;
  if (input.isLocal === false || input.requiresServer) return input.privacyInfo;
  const name = input.name;
  const category = input.category || '';
  const slug = input.slug;
  if (category === 'PDF Tools' || /^pdf-/.test(slug)) {
    return `${name} reads and writes the PDF in this browser tab. The file is not uploaded to a server.`;
  }
  if (category === 'Image Tools') {
    return `${name} processes the image on this device. The file stays in the browser and is not uploaded.`;
  }
  if (category === 'Calculators' || category === 'Student Tools') {
    return `${name} performs its calculation in this browser tab. No numbers or grades are sent to a server.`;
  }
  if (category === 'Converters' || category === 'Data Tools') {
    return `${name} converts the pasted data in this browser tab. The input is not sent to a server.`;
  }
  if (category === 'Developer Tools') {
    return `${name} runs locally in this browser tab. The pasted code, URL or markup is not sent to a server.`;
  }
  if (category === 'Text Tools' || category === 'Writing Tools') {
    return `${name} edits the text in this browser tab. The text is not uploaded or stored on a server.`;
  }
  return `${name} runs in this browser tab and does not send your input to a server.`;
}
