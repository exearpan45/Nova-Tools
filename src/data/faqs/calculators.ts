import { defineFaqs } from './defineFaqs';

export const CALCULATORS_FAQS = defineFaqs({
  'calculator': [
    [
      'Can I use my physical keyboard with the basic Calculator?',
      'Yes, when focus is not inside a text field. Digits and the operators +, -, *, /, ., %, ( and ) are entered from the keyboard; Enter or = evaluates, Backspace deletes the last character and Escape clears the display.',
    ],
    [
      'Does the Calculator follow the order of operations?',
      'Yes. Expressions are parsed and evaluated with normal precedence — parentheses first, then multiplication, division, percentage and exponent handling, then addition and subtraction — through a safe expression evaluator rather than JavaScript eval().',
    ],
    [
      'What happens to the calculator tape when I reload the page?',
      'The tape keeps the most recent entries only while the page stays open, with older ones dropping off, and clicking an entry reloads its expression. Reloading or closing the tab clears the history, and nothing is sent to a server.'
    ],
    [
      'Which functions are missing from this basic calculator?',
      'It handles arithmetic and parentheses for everyday sums, not trigonometry, logarithms, factorials or scientific constants. Use the Scientific Calculator for those functions, DEG/RAD modes and memory keys.',
    ],
  ],
  'percentage-calculator': [
    [
      'Which percentage questions can I solve here?',
      'There are four modes: what X% of Y is, X is what percentage of Y, the percentage increase or decrease from X to Y, and the percentage difference between two values. Select the matching tab and enter the two numbers.',
    ],
    [
      'What is the difference between percentage change and percentage difference?',
      'Change divides the signed difference by the original value, so direction matters and 80 to 100 is +25%. Difference divides the absolute gap by the average of the absolute values, so it is always non-negative and is useful when neither value is a clear baseline.',
    ],
    [
      'Why do I get N/A in some modes?',
      'Percentage of and percentage change need a non-zero denominator: if the base value is zero the tool shows N/A instead of dividing by zero. Percentage difference also guards the case where both values are zero.',
    ],
    [
      'How are results rounded and can I copy them?',
      'The first mode shows the raw result, while the other modes round to two decimals and include the signed difference where relevant. Use the Copy button next to the result to paste it elsewhere; the calculation runs locally.',
    ],
  ],
  'age-calculator': [
    [
      'How does Age Calculator handle leap-year birthdays?',
      'It uses Gregorian leap-year rules for the years, months and days breakdown. For a 29 February birthday, the next-birthday countdown lands on 1 March in non-leap years, because that is when the calendar date rolls over.',
    ],
    [
      'What is the Age as of Date field for?',
      'It sets the target date for the age calculation and defaults to the current date. Change it to work out someone’s age on a past or future date, such as a school cutoff or a historical record; a date before birth shows a message instead of a negative age.',
    ],
    [
      'Which statistics are included besides years, months and days?',
      'The page shows total days, total hours, total minutes, the weekday of birth and the number of days until the next birthday. It does not give a separate months-and-days countdown or account for birth time zones.',
    ],
    [
      'Is my birth date uploaded or stored?',
      'No. The calculation uses your browser’s local date engine and the dates are not sent to a server or saved in cookies or storage.',
    ],
  ],
  'bmi-calculator': [
    [
      'How do I enter height in feet and inches?',
      'Imperial mode expects pounds and total inches. Convert 5 ft 8 in to 68 inches (5 × 12 + 8) and enter 68. There are no separate feet and inches fields.',
    ],
    [
      'Does BMI Calculator show a healthy weight range or growth chart?',
      'No. It reports the BMI score to one decimal place and an adult category only. It has no healthy-weight range, trend chart or child/teen percentile charts, and it does not replace the UK/page-specific assessment your clinician would use.',
    ],
    [
      'Is the BMI result suitable for children or a diagnosis?',
      'No. The adult categories are not valid for anyone under 18, and athletes, pregnancy and some health conditions need different assessment. BMI is a rough screening measure, not a medical diagnosis; consult a qualified professional for health decisions.',
    ],
    [
      'Which formulas and categories does it use?',
      'Metric BMI is weight in kilograms divided by height in metres squared; imperial BMI is 703 × pounds ÷ inches squared. Categories are underweight below 18.5, normal 18.5–24.9, overweight 25–29.9 and obese 30 or above.',
    ],
  ],
  'temperature-converter': [
    [
      'Which temperature fields can I edit?',
      'Celsius, Fahrenheit and Kelvin fields are linked: type into any one and the other two update. The Fahrenheit and Kelvin outputs are rounded to two decimals, and the common benchmark buttons set Celsius values for freezing, room temperature, body temperature and boiling.',
    ],
    [
      'Why doesn’t Kelvin use the degree symbol?',
      'Kelvin is an absolute thermodynamic temperature scale defined without the degree symbol in SI style; the unit is simply K. It still changes in the same size steps as Celsius, which is why K = °C + 273.15.',
    ],
    [
      'Can I enter values below absolute zero?',
      'The converter applies the formulas directly and does not block inputs below absolute zero, so it will display mathematically converted values for them. For scientific work, check that your inputs are physically valid before using the output.',
    ],
    [
      'Are the benchmark buttons switchable to Fahrenheit or Kelvin?',
      'The four presets set Celsius values (0, 21, 37 and 100 °C) and the other fields update from that. There is no separate Absolute Zero preset button; enter -273.15 °C or 0 K if you need that reference.',
    ],
  ],
  'discount-calculator': [
    [
      'Is sales tax applied before or after the discount?',
      'Tax is calculated on the discounted price, not the original price. With an original price of $120, a 20% discount gives $96, and 8% tax adds $7.68 for a final price of $103.68.',
    ],
    [
      'Can I enter a fixed dollar discount or stack two discounts?',
      'No. The calculator accepts one percentage discount and one tax rate; it has no fixed-amount “$ off” option, stacked discounts or preset percentage buttons. Use the Discount Stack Calculator for multiple percentage discounts applied in order.',
    ],
    [
      'Does it round cents or handle other currencies?',
      'Savings, tax and final price are displayed to two decimals with a dollar sign, which you can read as any currency of the same unit. The tool does not apply regional rounding, shipping or other fees and always labels totals with $.',
    ],
    [
      'Are my prices saved or sent anywhere?',
      'No. The three figures are processed in local browser memory and are not stored or uploaded.',
    ],
  ],
  'gst-calculator': [
    [
      'What is the difference between Add GST and Remove GST?',
      'Exclusive (Add GST) treats your amount as the net base and adds tax to it. Inclusive (Remove GST) treats the amount as the tax-inclusive total and extracts the net and tax using amount ÷ (1 + rate/100).',
    ],
    [
      'How are CGST and SGST calculated?',
      'The total GST is split equally into Central GST and State GST, each at half the entered rate. This matches the common intra-state split; it does not model IGST or a different central/state ratio.',
    ],
    [
      'Can I use a rate other than the presets?',
      'Yes. The 5%, 12%, 18% and 28% buttons fill common rates, and the input below them accepts any rate you type. Amount and rate are clamped at zero, and results are shown to two decimals with a dollar sign.',
    ],
    [
      'Does GST Calculator store my financial amounts?',
      'No. The tax figures are calculated locally in the browser and nothing is uploaded or saved.',
    ],
  ],
  'emi-calculator': [
    [
      'Does this use the standard reducing-balance method?',
      'Yes. The monthly EMI uses the reducing-balance formula EMI = P × r × (1 + r)^n ÷ ((1 + r)^n − 1), where r is the annual rate divided by 12 and 100 and n is the tenure in months. Total payment is EMI × n and total interest is that minus principal.',
    ],
    [
      'Does the EMI formula still work when the annual interest rate is 0%?',
      'A zero annual rate falls back to principal divided by the tenure in months, so there is no interest and the total payment equals the principal. Enter the tenure as a whole positive number of months.',
    ],
    [
      'Does it include processing fees, insurance or taxes?',
      'No. The three outputs cover monthly EMI, total interest payable and total payment of principal plus interest. Fees, insurance, prepayment charges and taxes are not modelled, and negative inputs are clamped to zero.',
    ],
    [
      'Is the loan amount private?',
      'The calculation runs locally in your browser; the principal, rate and tenure are not stored or uploaded.',
    ],
  ],
  'date-difference-calculator': [
    [
      'Are both the start and end dates counted?',
      'No. Total days is the difference between the dates, so the end date is excluded from the interval. From 1 January to 31 December 2026 gives 364 days; add one day yourself if you need an inclusive count of both endpoints.',
    ],
    [
      'How are business and weekend days counted?',
      'Business days are Monday to Friday dates in that same start-inclusive, end-exclusive interval, and weekend days are total days minus business days. The tool does not remove public holidays; use the Working Days Calculator when you need holiday exclusions.',
    ],
    [
      'What if I enter the dates in reverse order?',
      'The earlier date is used as the start and the later date as the end, so the counts stay positive and the order you pick does not matter. If both dates are the same, the difference is zero.',
    ],
    [
      'Is the date calculation local?',
      'Yes. It runs in your browser from the selected dates, with no upload or stored history.',
    ],
  ],
  'roman-numeral-converter': [
    [
      'What is the maximum supported number?',
      'The converter handles whole numbers from 1 to 3999, which is the range of standard Roman numerals using M, D, C, L, X, V and I. Zero, negative values, fractions and numbers above 3999 return an error instructing you to stay in range.',
    ],
    [
      'How does it decide whether I entered a number or a Roman numeral?',
      'If the input consists only of digits, it converts the integer to Roman numerals. If it contains Roman letters, it converts the letters to an integer; mixed or invalid characters are rejected with a message. The output is updated live and can be copied.',
    ],
    [
      'Does it validate non-standard Roman spellings such as IIII?',
      'It sums letter values with the subtractive rule, so a letter before a larger one is subtracted. That accepts some non-canonical sequences if the total lands in 1–3999; output generated by the tool always uses standard subtractive notation such as IV, IX, XL, XC, CD and CM.',
    ],
    [
      'Is the converter private?',
      'Yes. Conversion happens in local page memory and nothing is sent to a server.',
    ],
  ],
  'simple-interest-calculator': [
    [
      'What formula does the Simple Interest Calculator use?',
      'Interest = principal × annual rate ÷ 100 × years. The total amount is principal plus that interest. For example, 10,000 at 7.5% for 3 years gives 2,250 interest and a total of 12,250.',
    ],
    [
      'Does it allow fractional years or compounding?',
      'Years accept decimals such as 0.25 or 1.5, giving proportional simple interest for part of a year. The rate is always applied to the original principal without compounding; use the Compound Interest Calculator for interest on interest.',
    ],
    [
      'How are negative or blank values handled?',
      'Principal, rate and year values are clamped at zero during the calculation, so a negative entry contributes nothing rather than subtracting interest. Enter non-negative numbers for meaningful results.',
    ],
    [
      'Is the loan calculation uploaded?',
      'No. The formula runs locally in the browser and the inputs are not stored.',
    ],
  ],
  'compound-interest-calculator': [
    [
      'Which compounding frequencies can I choose?',
      'The frequency menu offers yearly, half-yearly, quarterly, monthly, weekly and daily compounding per year. The formula is A = P(1 + r/n)^(nt), with no additional contributions, fees or taxes.',
    ],
    [
      'Why does more frequent compounding give a slightly higher amount?',
      'Interest is added more often and starts earning interest sooner, so the effective annual rate rises with frequency. The difference is small at low rates and grows with higher rates and longer periods.',
    ],
    [
      'Can I model monthly deposits or withdrawals?',
      'No. This calculator compounds one starting principal only. For regular contributions you would need a separate future-value-of-annuity tool or spreadsheet that adds each deposit at its own compounding time.',
    ],
    [
      'Is my financial input stored anywhere?',
      'No. The calculation happens in local browser memory and nothing is sent to a server.',
    ],
  ],
  'profit-loss-calculator': [
    [
      'How are profit, margin and markup calculated?',
      'Profit = (selling price − cost price) × quantity. Margin uses the selling price as its base ((price − cost) ÷ price), while markup uses the cost as its base ((price − cost) ÷ cost). For cost 80 and price 100, margin is 20% and markup is 25%.',
    ],
    [
      'Why do margin and markup show different percentages?',
      'They answer different questions: margin is the share of the sale price that is profit, and markup is the percentage added to cost. The same profit therefore gives a smaller margin percentage than markup percentage.',
    ],
    [
      'How does quantity affect the result?',
      'Quantity multiplies the per-unit profit or loss for the headline amount, while margin and markup percentages stay per-unit and do not change with quantity. Quantity below one is clamped to one.',
    ],
    [
      'Does the tool include overheads or taxes?',
      'No. It compares cost price with selling price only; shipping, platform fees, overheads and taxes need to be added to your cost or deducted from price separately for a true net result.',
    ],
  ],
  'average-calculator': [
    [
      'Which statistics does Average Calculator return?',
      'It returns count, sum, mean, median, mode, minimum, maximum and range for the numbers you enter. If no value repeats, the mode field says "No repeated value"; if several values tie for most frequent, all modes are listed.',
    ],
    [
      'How are numbers separated and non-numeric text handled?',
      'Numbers can be separated by spaces, commas or new lines. The parser extracts decimal and negative numeric tokens and ignores other characters, so a list such as 12, 18, 9, 24 is accepted; text without numbers shows an error.',
    ],
    [
      'How are the median and mode found?',
      'The list is sorted and the median is the middle value, or the average of the two middle values for an even count. The mode is the value or values with the highest frequency, shown only when at least one value repeats.',
    ],
    [
      'Is my number list saved or uploaded?',
      'No. The list is analysed locally as you type and is not transmitted or stored.',
    ],
  ],
  'ratio-calculator': [
    [
      'How does it simplify a ratio such as 16 : 24?',
      'It finds the greatest common divisor of the two values (using thousandths precision for decimals) and divides both sides by it. 16 : 24 becomes 2 : 3, and the page also shows how many times A is of B.',
    ],
    [
      'Can I enter decimal ratios?',
      'Yes. Decimals are rounded to thousandths before the common divisor is found, so 1.5 : 2.5 simplifies to 3 : 5. The simplified sides are displayed to up to four decimals.',
    ],
    [
      'What if the second value is zero?',
      'The ratio display can still show a value, but the page warns that the second value must not be zero and does not show the A-is-B-times relation. Enter both values above zero for a meaningful ratio.',
    ],
    [
      'Can Ratio Calculator find a missing term in a proportion?',
      'No. It takes two values, simplifies them and shows how many times A is of B; it does not solve A : B = C : ? equations. Cross-multiply and divide to find a missing term, then check the simplified ratio here.',
    ],
  ],
  'percentage-change-calculator': [
    [
      'How is the percentage increase or decrease calculated?',
      'Change = ((new − old) ÷ |old|) × 100, rounded to four decimals. The label switches between increase and decrease, the result carries a sign, and the absolute change (new − old) is shown below.',
    ],
    [
      'Why must the original value be non-zero?',
      'Percentage change is relative to the original value, so dividing by zero has no meaning. If original is zero the page shows an error instead of a result; use the Percentage Difference mode or describe the change as an absolute amount.',
    ],
    [
      'Is 120 to 150 a 25% increase?',
      'Yes. (150 − 120) ÷ 120 × 100 = 25%, and the absolute change is 30. Going back from 150 to 120 is a 20% decrease, because the base changes; percentage change is not symmetric.',
    ],
    [
      'Does Percentage Change Calculator remember values after a reload?',
      'No. The calculation runs locally in the browser and nothing is uploaded. Values are cleared when you reload or close the page, so copy the result first.'
    ],
  ],
  'prime-number-checker': [
    [
      'How does Prime Number Checker decide whether a number is prime?',
      'It divides the number by every integer from 2 up to its square root; if none divides evenly, the number is prime. This trial-division method is exact for everyday numbers but slows down for very large integers.',
    ],
    [
      'What happens to decimals, negatives and 0 or 1?',
      'Decimal input is rounded down to a whole number before testing. Values below 2, including 0, 1 and negatives, are reported as not prime because primes are defined as whole numbers greater than 1.',
    ],
    [
      'Which factors are listed for composite numbers?',
      'For composite numbers of 2 or more it lists the factors below the number itself, sorted from smallest to largest. For a prime it shows no factor list, and for 0 or 1 the factor section is omitted.',
    ],
    [
      'Is there a limit on the size of number I can test?',
      'The page warns that trial division is intended for everyday numbers rather than huge integers. Extremely large values can take a noticeable time in the browser; cryptographic-size primes should be tested with dedicated tools.',
    ],
  ],
  'factorial-calculator': [
    [
      'How large a factorial can the calculator compute?',
      'It accepts whole numbers from 0 up to 10,000, keeping the browser responsive, and computes the result with BigInt exact integer arithmetic. Values above 10,000 are rejected with an explanatory message.',
    ],
    [
      'What is 0! and how are decimals treated?',
      '0! is 1 by definition and the tool shows that value. Decimal input is rounded down to a whole number first, and negative numbers are rejected because factorials are defined for non-negative integers.',
    ],
    [
      'Why is the result shown as a long string of digits?',
      'Factorials grow very quickly, so the exact result is printed in full rather than in scientific notation. You can copy or download it as a text file; for very large n the output is long.',
    ],
    [
      'Does the page round or approximate the answer?',
      'No. BigInt multiplication gives an exact integer result with no rounding. The only limit is the 10,000 input cap and the practical length of the output for large values.',
    ],
  ],
  'gcd-lcm-calculator': [
    [
      'What do GCD and LCM mean in this calculator?',
      'GCD is the greatest common divisor — the largest number that divides all your values evenly. LCM is the least common multiple — the smallest number that all your values divide into evenly. For 12, 18 and 24 they are 6 and 72.',
    ],
    [
      'How many numbers can I enter and how should I separate them?',
      'Enter two or more positive whole numbers separated by commas or spaces. The parser collects positive digit sequences and ignores other characters; at least two valid values are needed for a result.',
    ],
    [
      'Can I use negatives or decimals?',
      'No, only positive whole numbers are intended. Negative signs and decimal points are not parsed as signs or fractions, so inputs such as -12 or 2.5 can be split or misread; convert them to positive integers first.',
    ],
    [
      'Does GCD and LCM Calculator send my numbers anywhere?',
      'No. GCD and LCM are calculated in local browser memory as you type, with nothing uploaded or stored.',
    ],
  ],
  'scientific-notation-converter': [
    [
      'What does Scientific Notation Converter output for a number?',
      'It writes the number in normalized scientific notation (one non-zero digit before the decimal point) and also in engineering notation, where the exponent is a multiple of three. For 0.00042 with four significant figures it shows 4.200 × 10^-4 and 420.0 × 10^-6.',
    ],
    [
      'How many significant figures can I request?',
      'You can choose 1 to 12 significant figures; the mantissa is rounded to that many digits. The input is capped at 12 so the displayed digits stay bounded and readable.',
    ],
    [
      'What does the converter do with zero or invalid input?',
      'Zero has no non-zero leading digit, so the output is simply 0. Blank or non-numeric input shows an error asking for a valid number; very large or small values that JavaScript reads as non-finite are also rejected.',
    ],
    [
      'Can I convert scientific notation back to a normal number?',
      'This page converts an ordinary or exponent-form number into display notation only; it does not parse "4.2e-4" style strings into a plain decimal. Enter the value in standard numeric form to convert it.',
    ],
  ],
  'working-days-calculator': [
    [
      'Are the start and end dates included in the working-day count?',
      'Yes, unlike the Date Difference Calculator, this page counts both endpoints. A Monday-to-Friday range gives 5 working days, and if the dates are reversed the tool swaps them automatically.',
    ],
    [
      'How are holidays entered and counted?',
      'Enter dates as YYYY-MM-DD separated by commas, spaces or new lines. A listed holiday is excluded only when it falls on a weekday; a holiday on a Saturday or Sunday is already a weekend day and is not deducted twice.',
    ],
    [
      'Which weekdays count as working days?',
      'Monday through Friday, with Saturday and Sunday treated as weekends. There are no country-specific weekend patterns such as Friday–Saturday, and no automatic public-holiday calendars for a region.',
    ],
    [
      'Is there a maximum date range?',
      'The day-by-day loop is practical for ranges up to about 20,000 days (roughly 54 years) and stops counting beyond that. For longer spans, count in smaller ranges or use a spreadsheet.',
    ],
  ],
  'unit-price-calculator': [
    [
      'How does Unit Price Calculator compare two offers?',
      'Enter the price and quantity for Offer A and Offer B, plus the unit you are comparing (such as g, kg, ml, L or sheets). Each offer’s price per unit is price ÷ quantity, rounded to two decimals, and the lower unit price is marked cheaper.',
    ],
    [
      'Why should both offers use the same unit?',
      'The comparison is numeric and does not convert between units. Comparing 500 g against 1 kg would misleadingly treat kilograms as larger numbers; convert both quantities to the same unit first.',
    ],
    [
      'What does the cheaper-offer message show?',
      'It names the cheaper offer and, when both unit prices are above zero, the percentage difference between the two unit prices. It does not estimate total savings unless you compare prices for the same quantity.',
    ],
    [
      'Can I use currencies other than dollars?',
      'Yes, the calculation is currency-agnostic even though the display uses a dollar sign. Enter both prices in the same currency and read the result in that currency.',
    ],
  ],
  'profit-margin-calculator': [
    [
      'How is profit margin calculated here?',
      'Margin = ((selling price − cost) ÷ selling price) × 100, rounded to two decimals. The page shows the profit amount per unit and the margin percentage; selling price must be greater than zero.',
    ],
    [
      'How is margin different from markup?',
      'Margin expresses profit as a percentage of the selling price, while markup expresses it as a percentage of cost. A product costing 60 and selling for 100 has a 40% margin but a 66.67% markup; the Markup Calculator reports the second figure.',
    ],
    [
      'Can margin be negative or above 100%?',
      'If selling price is lower than cost, the profit is negative and the margin is negative, indicating a loss. A positive margin cannot exceed 100% because cost cannot be negative in the input.',
    ],
    [
      'Does margin include shipping, fees or taxes?',
      'No. Only the cost and selling price you enter are used. Include freight, payment fees and other direct costs in your cost figure for a fuller picture.',
    ],
  ],
  'markup-calculator': [
    [
      'What formula does the Markup Calculator use?',
      'Selling price = cost × (1 + markup ÷ 100). For a cost of 120 and a 25% markup, the selling price is 150 and the profit amount is 30.',
    ],
    [
      'Is markup the same as profit margin?',
      'No. Markup is calculated on cost, while margin is calculated on selling price. A 25% markup on 120 gives a price of 150, which is a 20% profit margin; use the Profit Margin Calculator for the selling-price basis.',
    ],
    [
      'Can markup be negative or more than 100%?',
      'A negative markup reduces the price, which can be used to model a discount below cost. Markup above 100% is allowed and simply multiplies the cost by more than two; the tool does not impose a cap.',
    ],
    [
      'Does the result include sales tax or shipping?',
      'No. The calculator returns the pre-tax selling price and profit from cost and markup only; add tax, shipping or marketplace fees separately.',
    ],
  ],
  'target-selling-price': [
    [
      'How do I find a selling price from a target margin?',
      'The calculator solves price = cost ÷ (1 − margin ÷ 100). For a cost of 60 and a 40% target margin, the price is 100 and the profit is 40.',
    ],
    [
      'Why is there an error at 100% margin or higher?',
      'A margin of 100% would require a price of cost ÷ 0, which is undefined, and a margin above 100% would produce a nonsensical negative price. Enter a margin below 100%, or use the Markup Calculator if you know the markup on cost instead.',
    ],
    [
      'What if cost is zero or negative?',
      'Inputs are clamped at zero, so a zero cost gives a zero selling price and profit. Enter positive cost and a margin between 0 and 99.99% for a useful result.',
    ],
    [
      'Are taxes and other costs included?',
      'No. Cost here is your unit cost before tax and the calculated price excludes tax, shipping and commissions; add those as needed.',
    ],
  ],
  'sales-tax-calculator': [
    [
      'How do I calculate sales tax on a purchase?',
      'Enter the pre-tax amount and the tax rate percentage. The page computes tax = amount × rate ÷ 100 and total = amount + tax, showing both to two decimals.',
    ],
    [
      'Can this page remove tax from a tax-inclusive total?',
      'No, it only adds tax to a net amount. If you have a gross total that already includes tax, use the Reverse Tax Calculator to extract the net and tax portions.',
    ],
    [
      'Does it support different tax jurisdictions or compounding?',
      'It uses one flat rate that you enter, with no state or country presets, exemptions, multiple tax layers or rounding rules beyond two-decimal display. Amounts and rates are clamped at zero.',
    ],
    [
      'Is my purchase data stored?',
      'No. The calculation is local to your browser session and is not saved or transmitted.',
    ],
  ],
  'reverse-tax-calculator': [
    [
      'How do I work out the net price before tax from a gross amount?',
      'Enter the tax-inclusive total and the tax rate. Net = gross ÷ (1 + rate ÷ 100), and tax = gross − net. For a gross of 1,180 at 18%, net is 1,000 and tax is 180.',
    ],
    [
      'Why doesn’t subtracting 18% of the gross give the right answer?',
      'Because 18% was charged on the smaller net amount, not on the gross. Taking 18% off 1,180 gives 967.60, but the true net is 1,000; dividing by 1.18 reverses the markup correctly.',
    ],
    [
      'Which inputs are rejected?',
      'A negative gross or rate is clamped at zero, and a rate that would make the divisor zero or negative (such as -100% or lower) cannot produce a valid result. Enter a non-negative gross and a rate above -100%.',
    ],
    [
      'Does it show both net and tax amounts?',
      'Yes. The result shows the extracted tax and the net amount before tax alongside your gross total, to two decimals with a dollar sign.',
    ],
  ],
  'discount-stack-calculator': [
    [
      'How does Discount Stack Calculator apply multiple discounts?',
      'Discounts are applied one after another to the running price, not added together. Enter percentages separated by commas: 20, 10 on a 2,000 item gives 1,600 after the first and 1,440 after the second, a 28% total reduction.',
    ],
    [
      'Why is 20% + 10% not 30% off?',
      'The second discount applies to the already reduced price, so it removes 10% of 80% — that is 8 percentage points — for a combined 28% off. Click the preset buttons to fill common stacks and watch the combined percentage update.',
    ],
    [
      'Can discounts exceed 100% or be negative?',
      'Each discount is clamped to the 0–100% range, so a stack cannot reduce the price below zero. The tool accepts up to several comma-separated entries and silently ignores non-numeric pieces.',
    ],
    [
      'Does the stack include tax or fixed coupon amounts?',
      'No. It stacks percentage discounts only and does not add sales tax, shipping or fixed-amount coupons; apply tax after the final discounted price using the Sales Tax Calculator.',
    ],
  ],
  'invoice-total-calculator': [
    [
      'How does Invoice Total Calculator compute the total due?',
      'Each line item is quantity × unit price, summed into a subtotal. A discount percentage is taken off the subtotal, tax is applied to the discounted subtotal, and shipping is added last. For 1,000 subtotal, 10% discount, 18% tax and 50 shipping, the total is 1,377.50.',
    ],
    [
      'Can I add new line items to the invoice?',
      'Yes, use Add item to create additional rows, each with a description, quantity and unit price; empty rows can be removed. Line items are not saved, so keep your invoice records in your billing system.',
    ],
    [
      'Is tax applied before or after the discount and shipping?',
      'Tax is calculated after the discount but before shipping. Shipping is added once at the end and is not taxed by this calculator, and the whole invoice uses a single discount and tax rate rather than per-item rates.',
    ],
    [
      'Which currency does it use?',
      'All amounts are formatted with a dollar sign and two decimals. The tool does not convert currencies or apply local tax rules and does not store customer details.',
    ],
  ],
  'invoice-due-date-calculator': [
    [
      'How is the invoice due date calculated?',
      'The due date is the invoice date plus the number of calendar days entered as payment terms. For an invoice dated 1 December 2026 with Net 30, the due date is 31 December 2026; weekends and holidays are not skipped.',
    ],
    [
      'What do the due-date presets do?',
      'Preset buttons fill common payment terms such as Net 15, Net 30 and Net 45 into the days field; you can still type a custom number of days. The due date updates immediately.',
    ],
    [
      'How is the days-left figure determined?',
      'It compares the due date with your device’s current date and reports how much time remains; once the due date is in the past it shows the elapsed/overdue position. Open the tool on the date you want to measure from to check status.',
    ],
    [
      'Can it handle end-of-month or business-day terms?',
      'No. Terms are simple calendar days from the invoice date, with no end-of-month roll or business-day adjustment. For business-day deadlines use the Working Days Calculator with a holiday list.',
    ],
  ],
  'late-fee-calculator': [
    [
      'How does Late Fee Calculator work out the charge?',
      'It uses a simple monthly rate on a 30-day month: fee = overdue amount × monthly rate ÷ 100 × days late ÷ 30. For 5,000 at 1.5% per month for 20 days, the fee is 50.',
    ],
    [
      'Is the late fee compounded or tiered?',
      'No. Interest is simple and calculated directly on the original overdue amount for the number of days entered, with no compounding, grace periods, daily rate changes or tiered schedules.',
    ],
    [
      'How are partial months counted?',
      'Every day counts proportionally against a 30-day month, so 15 days is half a month and 45 days is one and a half months. This is a simple pro-rata convention and may differ from a contract or lender’s actual day-count rule.',
    ],
    [
      'Should I rely on this figure for a legal or credit decision?',
      'No. It is an estimate for planning only and may not match contractual terms, statutory limits or compounding rules. Check the agreement or a professional before charging or paying a late fee.',
    ],
  ],
  'commission-calculator': [
    [
      'How is sales commission calculated?',
      'Commission = sale amount × commission rate ÷ 100, rounded to two decimals, and the sale amount minus commission is the net amount to the seller. For a 5,000 sale at 8%, commission is 400 and net is 4,600.',
    ],
    [
      'Does it support tiered commission rates or splits?',
      'No. It applies one flat percentage to the whole sale amount. For tiered bands, split deals or different rates per product, calculate each portion separately and add the commissions.',
    ],
    [
      'Can I work backwards from a desired commission?',
      'No, the tool takes sale amount and rate as inputs. To find the sale needed for a target commission, divide the target by the rate percentage. Negative values are clamped at zero.',
    ],
    [
      'Is commission calculated before or after tax?',
      'It applies your rate directly to the sale amount you enter, so enter the commissionable base (typically pre-tax). The tool does not add tax, withholding or currency conversion.',
    ],
  ],
  'salary-hike-calculator': [
    [
      'How is my new salary after a raise calculated?',
      'New annual salary = current salary × (1 + hike ÷ 100). For 50,000 with a 10% hike, the raise is 5,000 and the new salary is 55,000; the page also shows old, new and increased monthly amounts (annual ÷ 12).',
    ],
    [
      'Can I enter a flat raise amount instead of a percentage?',
      'No, this page takes a percentage hike only. Convert a flat raise to a percentage first by dividing it by your current salary and multiplying by 100.',
    ],
    [
      'Does the calculator account for tax or inflation?',
      'No. It is a simple percentage increase on gross annual salary with monthly figures derived by dividing by 12. It does not adjust for tax brackets, inflation, bonuses or mid-year effective dates.',
    ],
    [
      'Can I use it for a pay cut?',
      'A negative hike is clamped at zero on this page, so it cannot model a reduction. Enter a positive percentage only; for a cut, calculate the new figure from the difference separately.',
    ],
  ],
  'payroll-deduction-calculator': [
    [
      'In what order are pension and tax deducted?',
      'Pension is deducted first from gross monthly pay. Tax is then calculated on the pay remaining after pension, and take-home is gross minus both deductions. For 5,000 gross with 5% pension and 10% tax: pension 250, taxable 4,750, tax 475, take-home 4,275.',
    ],
    [
      'Does it use progressive tax brackets?',
      'No. Tax is one flat percentage you enter, applied after the pension deduction. It does not model income bands, personal allowances, credits or local payroll rules.',
    ],
    [
      'Are there other deductions such as insurance or loans?',
      'No. The calculator handles only the pension percentage and the tax percentage. Add any other deductions separately from the take-home figure.',
    ],
    [
      'Is my salary information private?',
      'Yes. Payroll figures are processed in local browser memory and are not uploaded, stored or shared.',
    ],
  ],
  'straight-line-depreciation': [
    [
      'How is annual straight-line depreciation calculated?',
      'Depreciation per year = (cost − salvage value) ÷ useful life in years. For an asset costing 120,000 with a 20,000 salvage value and 5-year life, the annual charge is 20,000 and the book value after year one is 100,000.',
    ],
    [
      'What does the year-by-year schedule show?',
      'It lists each year with opening book value, depreciation charge and closing book value, ending at the salvage value. The charge stays the same each full year and the book value never falls below salvage.',
    ],
    [
      'Can I model a partial first year or monthly depreciation?',
      'No. The tool assumes full-year periods from the start of the asset’s life, with no mid-year convention or monthly schedule. For a part-year, prorate the annual charge yourself or use a more detailed accounting template.',
    ],
    [
      'Does it account for tax rules or impairment?',
      'No. It is a simple book-depreciation illustration using your cost, salvage and life inputs, not a tax depreciation schedule; tax rules and impairments vary by jurisdiction.',
    ],
  ],
  'declining-balance-depreciation': [
    [
      'How does declining-balance depreciation work here?',
      'Each year’s charge is the rate you enter multiplied by the opening book value. For an asset of 10,000 at 20%, year-one depreciation is 2,000 and the closing book value is 8,000; year two charges 20% of 8,000, which is 1,600.',
    ],
    [
      'Does the tool switch to straight-line or stop at salvage value?',
      'No. It keeps applying the chosen percentage to the reducing book value each year and stops the balance from dropping below zero. There is no salvage-value input, automatic straight-line switch or half-year convention.',
    ],
    [
      'Is this the same as double-declining balance?',
      'It can be: enter 200 ÷ useful life as the rate for double-declining balance. The calculator itself accepts any percentage rate and does not label or enforce a particular accounting method.',
    ],
    [
      'How many years are shown?',
      'The schedule covers the useful life you specify, showing opening book value, the year’s charge and the closing value. Because the balance shrinks by a constant percentage, it approaches zero but does not reach it unless rounded.',
    ],
  ],
  'loan-payment-summary': [
    [
      'What does Loan Payment Summary show for my loan?',
      'It uses the standard amortizing formula to show the fixed monthly payment, total interest over the term and total amount paid (principal plus interest). For a 200,000 loan at 7% over 15 years, the monthly payment is about 1,797.66 and total interest about 123,578.82.',
    ],
    [
      'Does it include taxes, insurance or fees in the payment?',
      'No. The payment covers principal and interest only, with no escrow for property tax or insurance, origination fees, PMI or prepayment penalties. Add those separately if you are comparing a real mortgage offer.',
    ],
    [
      'How does Loan Payment Summary handle a 0% interest loan?',
      'At 0% annual interest the payment is simply principal divided by the number of months, and total interest is zero. Negative principal or rate inputs are clamped at zero, and tenure is at least one month.',
    ],
    [
      'Is this page an amortization schedule?',
      'It gives the summary figures, not a month-by-month balance table. Use it for a quick affordability check, then ask your lender or a spreadsheet schedule for the full amortization breakdown.',
    ],
  ],
  'npv-calculator': [
    [
      'How does NPV Calculator discount future cash flows?',
      'It subtracts your initial investment from the sum of each future cash flow discounted to today: NPV = −Initial + Σ CFₜ ÷ (1 + r)^t, where r is the discount rate as a decimal and t starts at year 1. Invest 10,000 with 3,000 per year for 5 years at 10% and NPV is about 1,372.36.',
    ],
    [
      'What does a positive or negative NPV mean?',
      'A positive NPV means the projected flows are worth more than the initial outlay at your chosen discount rate, after accounting for the time value of money. A negative NPV means they are worth less; the page labels the result accordingly, but it is only as reliable as your cash-flow estimates.',
    ],
    [
      'Can I include cash flows in year zero or uneven amounts?',
      'The initial investment is treated as the year-zero outflow and the comma-separated list starts at year one. Uneven amounts are fine — enter each year’s flow in order — but the tool does not compute IRR, payback period or fractional-year timing.',
    ],
    [
      'Which discount rate should I use?',
      'Enter the annual rate you want to test, such as your cost of capital or a required return. The result changes with the rate; the tool offers no preset rates or risk adjustment and does not account for taxes or inflation separately.',
    ],
  ],
  'future-value-calculator': [
    [
      'What is Future Value Calculator used for?',
      'It projects how one lump sum grows over time with compound interest. Enter present value, annual rate, years and choose yearly or monthly compounding; the page shows the future value and the interest earned. 10,000 at 8% for 10 years compounded monthly reaches about 22,196.40.',
    ],
    [
      'Can I add regular monthly contributions?',
      'No. The formula compounds a single starting amount only: FV = PV × (1 + r/n)^(nt). Recurring deposits are not modelled, so you would need an annuity calculator for a savings plan with contributions.',
    ],
    [
      'What is the difference between yearly and monthly compounding?',
      'Monthly compounding adds interest twelve times a year, so interest starts earning interest sooner and the ending value is slightly higher than with one annual addition at the same nominal rate. Both options are available in the calculator.',
    ],
    [
      'Does the projection adjust for tax, fees or inflation?',
      'No. It shows nominal growth at a constant rate with no tax on interest, account fees or inflation adjustment. Actual returns vary, so treat the figure as an illustration rather than a guarantee.',
    ],
  ],
  'present-value-calculator': [
    [
      'How does Present Value Calculator discount a future amount?',
      'It uses PV = FV ÷ (1 + r)^n, with r as the annual rate in decimal form and n as years, assuming annual compounding. For 50,000 due in 10 years at a 6% discount rate, present value is about 27,919.74 and the discount is about 22,080.26.',
    ],
    [
      'What does the discount amount tell me?',
      'It is the difference between the future amount and its present value — how much of the future total is effectively interest over the period. A higher discount rate or longer wait increases the discount and lowers present value.',
    ],
    [
      'Can I discount a stream of payments?',
      'No. This page handles a single future lump sum with annual compounding. For several payments, discount each one separately or use the NPV Calculator, which accepts a list of yearly cash flows.',
    ],
    [
      'Is the discount rate the same as inflation?',
      'Not necessarily. You can enter an expected inflation rate to express a future amount in today’s purchasing power, or an opportunity-cost/required-return rate for an investment decision. The calculator does not prescribe which rate to use.',
    ],
  ],
  'rental-yield-calculator': [
    [
      'How are gross and net rental yields calculated?',
      'Gross yield = (monthly rent × 12) ÷ property value × 100. Net yield = ((monthly rent × 12) − annual costs) ÷ property value × 100. For 1,500 monthly rent on a 300,000 property with 3,600 annual costs, gross yield is 6% and net yield is 4.8%.',
    ],
    [
      'Which costs belong in the annual costs field?',
      'Include recurring ownership costs you want to subtract, such as maintenance, management, insurance, service charges and void periods. Mortgage payments, purchase taxes and one-off purchase costs are not added automatically; include only what you enter.',
    ],
    [
      'Can net yield be negative?',
      'Yes. If annual costs exceed annual rent, the net yield is negative, showing a loss before any financing or appreciation. Gross yield ignores costs and will still be positive when rent is received.',
    ],
    [
      'Does it account for property price growth or leverage?',
      'No. It is a static income yield based on the values you enter, with no capital appreciation, mortgage leverage, tax or currency effects. Use it to compare rental income relative to property price, not as a full investment return.',
    ],
  ],
  'cac-calculator': [
    [
      'How is customer acquisition cost (CAC) calculated?',
      'CAC = total acquisition spend ÷ number of new customers acquired in the period. If you spend 10,000 on sales and marketing and win 200 new customers, CAC is 50 per customer.',
    ],
    [
      'What spending should I include in CAC?',
      'Include the sales and marketing costs used to win those customers — advertising, commissions, tools and campaign fees — for the same period as the new-customer count. The tool uses one blended figure and does not separate organic customers or channels.',
    ],
    [
      'What if the number of new customers is zero?',
      'Division by zero is not meaningful, so the calculator requires a positive new-customer count; if it is zero or the spend is zero the result will be zero or unavailable. Enter both figures above zero for a valid CAC.',
    ],
    [
      'Can I compare CAC with customer lifetime value here?',
      'Not directly. This page only calculates CAC; use the LTV Calculator separately and compare the two results, keeping in mind that its simplified LTV is a gross-margin estimate over a chosen number of years.',
    ],
  ],
  'ltv-calculator': [
    [
      'How is customer lifetime value estimated on this page?',
      'It multiplies average order value × orders per year × expected customer years for revenue-based LTV, then applies your gross margin percentage for margin-based LTV. For an 80 order value, 6 orders a year, 3 years and 30% margin: revenue LTV is 1,440 and margin LTV is 432.',
    ],
    [
      'What is the difference between revenue LTV and margin LTV?',
      'Revenue LTV is total sales you expect from a customer; margin LTV is the gross profit left after cost of goods, which is the amount available to cover acquisition, overheads and profit. Margin LTV is usually the more useful figure to compare with CAC.',
    ],
    [
      'Does LTV account for churn or discounting?',
      'No. It uses a simple retained-years assumption with constant order value and frequency, and does not discount future cash flows or explicitly apply a churn rate. For a churn-based lifetime estimate, use the Churn Rate Calculator’s average lifetime figure.',
    ],
    [
      'Can I change the currency or add refunds?',
      'The output follows the currency of your order-value input and displays with a dollar sign. Refunds, returns and variable margins are not modelled separately; use net figures for order value and margin for a more conservative estimate.',
    ],
  ],
  'churn-rate-calculator': [
    [
      'How is customer churn rate calculated?',
      'Churn rate = customers lost during the period ÷ customers at the start of the period × 100. Losing 20 of 500 starting customers gives a 4% churn rate. The page also shows average customer lifetime as 1 ÷ churn rate, which is 25 periods at 4%.',
    ],
    [
      'What period does the lifetime figure use?',
      'The lifetime is expressed in the same period as the churn rate: if you enter a monthly churn rate, 25 means about 25 months on average; if quarterly, about 25 quarters. Label your inputs consistently before comparing with other metrics.',
    ],
    [
      'How many customers should I use for the calculation?',
      'Use the number of active customers at the start of the period and the number who cancelled or did not renew during it. New customers added during the period are not in the starting count, which keeps this a simple period churn calculation rather than a cohort or revenue churn model.',
    ],
    [
      'What if no customers churned?',
      'A zero churn rate means no lost customers in that period; the average-lifetime calculation divides by zero and has no finite answer, reflecting that a constant zero-churn assumption implies customers never leave. The tool does not forecast future churn.',
    ],
  ],
  'conversion-rate-calculator': [
    [
      'How do I calculate conversion rate?',
      'Conversion rate = conversions ÷ visitors × 100. With 120 conversions from 4,000 visitors, the rate is 3%, and the page notes one conversion for roughly every 33 visitors (rounded).',
    ],
    [
      'What counts as a visitor or a conversion?',
      'You define both: a visitor could be sessions, users or landing-page views, and a conversion could be purchases, sign-ups or leads. Use consistently defined counts for the same period; the calculator does not connect to analytics or deduplicate users.',
    ],
    [
      'Can conversion rate exceed 100%?',
      'If conversions exceed visitors, the percentage goes above 100% because the tool divides the two figures directly. That usually signals different counting methods or multiple conversions per visit; the calculator does not cap the result and shows the raw ratio.',
    ],
    [
      'Does it account for revenue or statistical significance?',
      'No. It returns the rate and visitor-per-conversion figure only, with no confidence intervals, A/B test significance or revenue weighting. Use it as a quick arithmetic check for a single period.',
    ],
  ],
  'roas-calculator': [
    [
      'How is ROAS calculated and how do I read it?',
      'ROAS (return on ad spend) = revenue from ads ÷ ad spend. Spending 20,000 to generate 80,000 in revenue gives a 4x ROAS, meaning four dollars in revenue for each dollar spent.',
    ],
    [
      'What is break-even ROAS and how is it shown?',
      'Break-even ROAS = 100 ÷ gross margin percentage. At a 40% margin, you need 2.5x to cover ad spend; the page shows this so you can see whether the current ROAS is profitable.',
    ],
    [
      'How is estimated ad profit calculated?',
      'Profit = revenue × margin percentage − ad spend. In the 80,000 revenue, 20,000 spend, 40% margin example, profit is 12,000. This uses your entered margin for all other costs, not just ad spend.',
    ],
    [
      'Does ROAS include organic sales or store costs?',
      'No. Only the ad revenue and ad spend you enter are used, and margin covers product and other costs as a single percentage. The calculator does not attribute sales across platforms or subtract fixed overheads separately.',
    ],
  ],
  'eoq-calculator': [
    [
      'What is Economic Order Quantity and which formula is used?',
      'EOQ is the order size that balances ordering costs against holding costs. The calculator uses EOQ = √(2 × annual demand × order cost ÷ holding cost per unit per year). For demand 12,000, order cost 500 and holding cost 30, EOQ is about 632.46 units, or roughly 19 orders a year.',
    ],
    [
      'Which assumptions does the EOQ model make?',
      'It assumes steady annual demand, a fixed cost per order, a constant annual holding cost per unit, instant replenishment and no quantity discounts or stockouts. Real demand and lead times vary, so treat the result as a starting point.',
    ],
    [
      'Does it include safety stock or lead time?',
      'No. EOQ covers the economic order size only. Lead time and safety stock belong in the Reorder Point Calculator, and the number of orders per year is simply annual demand ÷ EOQ.',
    ],
    [
      'Can I use monthly holding costs or demand?',
      'Only if you convert everything to the same time basis. Annual demand and annual holding cost per unit are expected; for monthly holding cost, multiply by 12 before entering, and do the same for any monthly demand figure.',
    ],
  ],
  'reorder-point-calculator': [
    [
      'How is the reorder point calculated?',
      'Reorder point = (average daily demand × lead time in days) + safety stock. For 25 units per day, a 10-day lead time and 130 units of safety stock, reorder when inventory falls to 380 units.',
    ],
    [
      'What is safety stock and how do I choose it?',
      'Safety stock is extra inventory held to absorb demand spikes or late deliveries; it is a direct input here. The calculator does not derive it from service levels or demand variability, so choose a buffer based on your own delivery and forecast reliability.',
    ],
    [
      'Does it tell me how many units to order?',
      'No. It only gives the trigger level; order quantity is a separate decision. Use the EOQ Calculator for an economic order size, and note that this reorder point assumes steady demand during lead time.',
    ],
    [
      'What happens with zero demand or zero lead time?',
      'Zero daily demand or zero lead time leaves only safety stock as the reorder point. Negative inputs are clamped to zero, so the result never falls below the safety stock value.',
    ],
  ],
  'inventory-turnover-calculator': [
    [
      'How do I calculate inventory turnover and days of inventory?',
      'Inventory turnover = cost of goods sold ÷ average inventory value. Days of inventory = 365 ÷ turnover. With 600,000 COGS and 100,000 average inventory, turnover is 6 times a year and inventory sits for about 61 days.',
    ],
    [
      'Should I use cost of goods sold or revenue?',
      'This calculator expects cost of goods sold, which is the standard basis for inventory turnover and keeps the ratio consistent with inventory valued at cost. Enter average inventory value for the same period, not a single period-end figure if stocks fluctuate.',
    ],
    [
      'What does a high or low turnover indicate?',
      'A higher turnover means inventory is sold and replaced more often, generally tying up less cash; a lower turnover can indicate slow-moving stock or overstocking. Interpret it against your industry and seasonality, since the calculator gives no benchmark.',
    ],
    [
      'Can it handle zero inventory or negative COGS?',
      'A zero average inventory would make turnover undefined, so the tool requires a positive inventory value, and cost of goods sold is clamped at zero. Use positive figures for the same accounting period.',
    ],
  ],
  'cash-runway-calculator': [
    [
      'How is cash runway calculated?',
      'Cash runway = cash on hand ÷ monthly net burn rate. With 120,000 in the bank and 15,000 net monthly burn, runway is 8 months. Net burn is the amount by which monthly cash expenses exceed monthly cash revenue.',
    ],
    [
      'What happens if monthly net burn is zero or negative?',
      'Zero burn means cash is not decreasing from operations, and negative burn means you are generating cash, so there is no finite runway from this formula. The page treats those cases as indefinite/no burn rather than showing a misleading number of months.',
    ],
    [
      'Does the runway figure include upcoming raises or revenue growth?',
      'No. It assumes the net burn you enter stays constant, with no seasonality, hiring plans, financing inflows or one-off expenses. Recalculate with updated burn figures as your plan changes.',
    ],
    [
      'Which cash balance should I enter?',
      'Use unrestricted cash available to fund operations, excluding money you cannot spend or that is reserved for something else. The tool does not subtract debt, receivables or committed costs, so a conservative cash figure is safer.',
    ],
  ],
  'price-per-unit-comparator': [
    [
      'How do I compare which product is cheaper per unit?',
      'Enter the total price and package size for each of the two products, using the same unit for both sizes (such as grams or millilitres). The tool divides price by size for each and highlights the lower price per unit. For 4.50 for 500 g (9 per kg) versus 7.20 for 1 kg (7.20 per kg), the second is cheaper.',
    ],
    [
      'Why does it say the cheaper option is 20% cheaper?',
      'The comparison shows the percentage difference between the two unit prices relative to the higher unit price: 1.80 saved on 9.00 is 20%. Use the per-unit prices directly if you want to compare against a third product or your budget.',
    ],
    [
      'Do the two packages have to use the same units?',
      'Yes. The calculator compares the size numbers directly without converting units, so 500 g and 1 kg must both be entered as grams (500 and 1000) or both as kilograms (0.5 and 1). Mixing units gives the wrong cheaper product.',
    ],
    [
      'Can I compare different currencies, coupons or product quality?',
      'No. Both prices should be in the same currency and the tool ignores coupons, loyalty points, delivery charges and quality differences. Enter the effective price after any discount you want to include, and treat the result as a price-per-quantity comparison only.',
    ],
  ],
});
