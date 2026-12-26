import { defineFaqs } from './defineFaqs';

export const UTILITY_FAQS = defineFaqs({
  'unit-converter': [
    [
      'Which measurement categories and units are supported?',
      'The tabs cover Length (kilometres, metres, centimetres, millimetres, miles, yards, feet, inches), Weight & Mass (metric tons, kilograms, grams, milligrams, pounds, ounces), Area, Volume and Speed. Volume uses US gallons, quarts, cups and fluid ounces, and speed includes km/h, mph, m/s and knots. Temperature is not included.',
    ],
    [
      'How do I convert in the opposite direction?',
      'Choose the source unit under From Value and the target unit under Target Value, or press the swap button between them to reverse the two selections. The result updates instantly and can be copied with the copy icon.',
    ],
    [
      'How accurate is the converted value?',
      'Each unit is converted through a single base unit and the displayed result is rounded to six decimal places. The constants are standard definitions, but rounding and the precision of the value you type still limit the final digits.',
    ],
    [
      'Why is a US gallon different from an imperial gallon?',
      'The Volume tab uses US customary measures: 1 US gallon is about 3.78541 litres, not the 4.54609 litres of an imperial gallon. If your recipe or source uses UK gallons, convert through litres or use a dedicated imperial converter.',
    ],
    [
      'Is the Unit Converter processed on a server?',
      'No. All arithmetic happens in the browser tab, so your measurements are not transmitted anywhere.',
    ],
  ],
  'data-converter': [
    [
      'What is the difference between Decimal and Binary mode?',
      'Decimal mode uses base 10, so 1 KB is 1,000 bytes and 1 GB is 1,000,000,000 bytes. Binary mode uses base 1024, so 1 KB in this table is 1,024 bytes and 1 GB is 1,073,741,824 bytes. The table labels stay KB, MB, GB and so on in both modes, so check the active base before reading the numbers.',
    ],
    [
      'Why does my 1 TB drive appear smaller in Windows?',
      'Drive makers advertise decimal terabytes (1,000,000,000,000 bytes), while Windows reports binary units (1024-based) using the same TB label. Dividing 1 decimal TB by 1024 four times gives about 0.909 TB, or roughly 931 binary GB, which is the familiar shortfall.',
    ],
    [
      'Which storage units can I enter and convert?',
      'You can enter a non-negative amount in B, KB, MB, GB, TB or PB. The page then shows the value across all six units under the selected base. Bits, kilobits and other data-rate units are not supported.',
    ],
    [
      'How precise are the converted values and how do I copy one?',
      'Results are displayed to about eight significant digits to keep the grid readable. Click or tap any converted card to copy its value. Very large amounts may lose tiny fractions because of JavaScript number precision.',
    ],
    [
      'Does Data Converter send my amounts anywhere?',
      'No. The conversion runs locally in the browser and the amounts you type are not stored or uploaded.',
    ],
  ],
  'time-converter': [
    [
      'Which unit do I enter the duration in?',
      'The single input field always takes a duration in seconds. Enter 5400 for 1.5 hours, for example, and read the equivalent minutes, hours, days and other units from the result cards. There is no separate unit dropdown to choose the input unit.',
    ],
    [
      'Which time units are shown in the breakdown?',
      'The cards show milliseconds, minutes, hours, days, weeks, average months, years and the raw seconds value. Click a card to copy its value. The layout is read-only rather than offering separate editable fields for each unit.',
    ],
    [
      'How are months and years calculated?',
      'Months use an average month of 2,629,746 seconds (about 30.44 days) and years use 31,556,952 seconds (365.2425 days). These averages suit rough duration maths, not calendar dates, leap-year schedules or daylight-saving changes.',
    ],
    [
      'Can I enter a negative or fractional duration?',
      'Negative values are clamped to zero. Decimal seconds are accepted by the number input and the fractional results are rounded to four decimal places for minutes, hours, days, weeks, months and years.',
    ],
  ],
  'random-number': [
    [
      'Are the minimum and maximum values included in the results?',
      'Yes. Each draw is a whole number from the minimum to the maximum inclusive, so a 1 to 6 range can return 1 and 6. The same number can appear more than once because every draw is independent.',
    ],
    [
      'What if I enter the maximum in the minimum field and vice versa?',
      'The generator orders the two bounds automatically with a minimum and maximum swap, so a range entered backwards still produces values inside the intended span. Bounds must be whole safe integers.',
    ],
    [
      'How many numbers can I generate at once?',
      'Set Count from 1 to 50. Decimals in the count are truncated and out-of-range counts are clamped, while non-integer or empty bounds show an error asking for whole numbers.',
    ],
    [
      'Is Random Number Generator suitable for a lottery or security token?',
      'No. It uses Math.random(), which is not cryptographically secure and has no audit trail. Use the Password Generator, PIN Generator or another crypto-backed tool for security values, and do not use this page for regulated draws or lotteries.',
    ],
  ],
  'random-choice': [
    [
      'Does every option have the same chance of being picked?',
      'Yes. The list is split into non-empty trimmed lines and each line is chosen with the same probability using Math.random(). Extra spaces around a line are removed, and two identical lines count as two separate entries.',
    ],
    [
      'How are blank lines and duplicates handled?',
      'Blank lines and lines containing only spaces are ignored, so they do not water down the odds. Duplicate entries are not merged; if you enter Pizza twice, Pizza has twice the chance of being selected.',
    ],
    [
      'Can I give one option a higher weight?',
      'No. There is no weighted mode. To bias the result towards an option, repeat that line the desired number of times or use a separate weighted picker. The tool is also not suitable for audited lotteries or security tokens.',
    ],
    [
      'Is my list saved when I close or reload the page?',
      'No. The text area keeps the current list only for the open page, and only the most recent pick is displayed. Copy the list or result if you need to keep it before closing the tab.',
    ],
  ],
  'number-base-converter': [
    [
      'Which number bases does the converter show?',
      'Enter a base-10 whole number and the page shows Binary (base 2), Octal (base 8) and Hexadecimal (base 16, using uppercase digits A–F) side by side. The converter does not accept binary, octal or hex as input.',
    ],
    [
      'Can I convert negative numbers or decimals?',
      'Negative integers are accepted and keep a leading minus sign in every base. Fractions, exponents, commas and other non-digit characters are rejected with a message; round or scale the value before converting a decimal.',
    ],
    [
      'What is the largest number I can convert?',
      'The input must be a safe JavaScript integer: up to 9,007,199,254,740,991 in absolute value. Larger integers lose precision, so the page asks for a smaller value rather than showing a misleading result.',
    ],
    [
      'Is the conversion exact and local?',
      'For integers inside the safe range, the conversion is exact and runs locally with JavaScript radix conversion. Nothing is sent to a server.',
    ],
  ],
  'number-to-words': [
    [
      'What kinds of numbers can I convert to words?',
      'You can enter positive or negative whole numbers and decimals, with optional commas for grouping. The value must be below 1,000,000,000,000,000 (one quadrillion); longer digit strings trigger a size message.',
    ],
    [
      'How are decimals and minus signs read?',
      'A negative value starts with "minus", the whole part is written using short-scale words and the fraction is read digit by digit after "point". For example, -12.5 becomes "minus twelve point five"; trailing zeros in the fraction are still read.',
    ],
    [
      'Which naming scale does it use?',
      'It uses the international short scale: thousand, million, billion and trillion. It does not convert to Indian lakh/crore grouping, currency names, legal cheque wording or locale-specific "and" conventions.',
    ],
    [
      'Is the number processed on a server?',
      'No. The number is converted in the browser tab, and the words can be copied or downloaded from the output field.',
    ],
  ],
  'pressure-converter': [
    [
      'Which pressure units can I convert between?',
      'The From and To menus include pascal, kilopascal, megapascal, bar, pounds per square inch (psi), atmosphere and torr (mmHg). Pick the units on either side of the value, then use Swap units to reverse them.',
    ],
    [
      'Does the converter distinguish gauge pressure from absolute pressure?',
      'No. It converts the numeric pressure magnitude only. Gauge and absolute pressure differ by atmospheric pressure, so add or subtract that offset separately if your measurement uses gauge pressure.',
    ],
    [
      'How precise are the pressure conversions?',
      'Every unit converts to pascal using a fixed factor, then to the target unit, and the displayed result is rounded to eight decimal places. Factors such as 1 psi = 6894.757 Pa are standard approximations.',
    ],
    [
      'Does Pressure Converter upload the values I type?',
      'No. The calculation runs locally in the browser and no values are uploaded or saved.'
    ],
  ],
  'energy-converter': [
    [
      'Which energy units are supported?',
      'You can convert joule, kilojoule, calorie, kilocalorie, watt-hour, kilowatt-hour and British thermal unit (BTU). Each value passes through joules using a fixed factor, and the result is rounded to eight decimal places.',
    ],
    [
      'Is a calorie here the same as a food Calorie?',
      'No. This converter uses the small calorie, defined as 4.184 joules. A dietary Calorie (with a capital C) is a kilocalorie, or 1,000 small calories, so choose kcal when working with food energy labels.',
    ],
    [
      'Can I convert a monthly electricity bill from kWh to joules?',
      'Yes. Enter the kWh figure, choose Kilowatt-hour as From and Joule as To. Since 1 kWh is 3,600,000 J, the result is very large; switch to megajoules or kilowatt-hours for easier reading if needed.',
    ],
    [
      'Where does Energy Converter calculate the result?',
      'In your browser tab. Everything is calculated locally from the value and unit menus, so no values leave your device.'
    ],
  ],
  'power-converter': [
    [
      'Which power units are included?',
      'The converter covers watt, kilowatt, megawatt, mechanical horsepower and BTU per hour. Choose From and To units, and press Swap units to reverse the direction.',
    ],
    [
      'Which horsepower definition does it use?',
      'It uses mechanical horsepower, where 1 hp is about 745.6999 W. Metric horsepower (about 735.5 W) and electrical horsepower are different definitions and are not offered here.',
    ],
    [
      'How is the power result calculated?',
      'Each input is scaled to watts using its factor, then divided by the target unit factor and rounded to eight decimals. For example, 1 hp converts to 745.6999 W.',
    ],
    [
      'Is the Power Converter local?',
      'Yes. The conversion runs in the browser tab and your values are not transmitted.',
    ],
  ],
  'angle-converter': [
    [
      'Which angle units can I convert?',
      'Choose from degrees, radians, gradians (gon), turns and arcminutes. The converter multiplies through degrees and rounds the displayed value to eight decimal places.',
    ],
    [
      'Can I enter degrees, minutes and seconds together?',
      'Not directly. Convert the minutes and seconds to decimal degrees first (minutes ÷ 60 plus seconds ÷ 3600) and enter that decimal value. The output is also a decimal number rather than a DMS string.',
    ],
    [
      'Why does 180 degrees show a long decimal for radians?',
      'Radians are computed as degrees × π ÷ 180 and rounded to eight decimals, so 180° appears as 3.14159265 rather than the symbol π. That approximation is normal for numeric output.',
    ],
    [
      'Does angle conversion need a network connection?',
      'No. The calculation is done entirely in the browser and nothing is uploaded.',
    ],
  ],
  'frequency-converter': [
    [
      'Which frequency units are available?',
      'The menus include hertz, kilohertz, megahertz, gigahertz and revolutions per minute (rpm). Select the source and target units and press Swap units to reverse them.',
    ],
    [
      'How are rpm and hertz related here?',
      'One revolution per minute is converted as 1/60 Hz, so 60 rpm equals 1 Hz. The converter treats rpm as a simple frequency for this conversion and does not model multi-pole motors or gear ratios.',
    ],
    [
      'Does it convert angular frequency?',
      'No. Angular frequency in radians per second is not one of the offered units. Convert rad/s to Hz separately by dividing by 2π before using this page, if needed.',
    ],
    [
      'Is the frequency calculation private?',
      'Yes. Values are converted locally in the browser tab and are not sent to a server.',
    ],
  ],
  'fuel-economy-converter': [
    [
      'Which fuel economy units does the converter support?',
      'You can convert between kilometres per litre, litres per 100 km, US miles per gallon and imperial miles per gallon. The conversion uses km/L as the base and inverts for L/100 km.',
    ],
    [
      'Why does the number go down when fuel economy improves?',
      'Litres per 100 km is an inverse measure: a smaller number means less fuel used, so its formula is 100 divided by km/L. A higher km/L or mpg value is better, while a lower L/100 km value is better.',
    ],
    [
      'Are US and imperial mpg the same?',
      'No. A US gallon is smaller than an imperial gallon, so the same car shows a higher mpg figure in imperial units. Pick the label matching your country or the trip computer you are comparing.',
    ],
    [
      'What does the converter return for zero or negative values?',
      'Use positive values. Zero L/100 km is mapped to 0 in the inverse formula, which is not a meaningful fuel economy, and negative economy values are not physically useful. The page does not model electric consumption or CO2 emissions.',
    ],
  ],
  'world-clock': [
    [
      'Which time zones can I add to World Clock?',
      'The picker offers 16 fixed zones: UTC, Los Angeles, New York, São Paulo, London, Paris, Berlin, Cairo, Lagos, Dubai, Kolkata, Singapore, Shanghai, Tokyo, Sydney and Auckland. The page starts with UTC, London, New York and Kolkata.',
    ],
    [
      'Does the clock use my computer time and format?',
      'It uses your device clock and the browser time-zone database, and updates every second while the page is open. Times are shown in 24-hour format with a short weekday and date under each zone.',
    ],
    [
      'Is my selected city list saved if I reload?',
      'No. The selected zones return to the default four after a reload or new visit. Use the trash icon next to a zone to remove it for the current session.',
    ],
    [
      'Can I plan a meeting across zones or set an alarm?',
      'No. It is a live reference clock only, without meeting-time search, alarms, notifications or date conversion. Check the date line as well as the hour when zones cross midnight.',
    ],
  ],
  'countdown-timer': [
    [
      'How do I set a countdown of more than an hour?',
      'Enter the total minutes in the Minutes field (for example, 90 for 1 hour 30 minutes) and the extra seconds from 0 to 59. Press Start to begin, Pause to stop temporarily and Reset to return to the configured duration.',
    ],
    [
      'Does the timer stay accurate if the tab is in the background?',
      'The timer stores the target end time and recalculates the remaining time from the device clock, so it stays accurate while the tab remains open. Browsers can slow visual updates in background tabs, so keep the page visible if you want to watch the progress bar.',
    ],
    [
      'Will it alert me when time is up?',
      'No. The display reaches 00:00, shows "Time is up" and stops the timer, but there is no sound, browser notification or alarm. Keep the page open and watch it if you need to act at zero.',
    ],
    [
      'Can I pause and then change the minutes?',
      'You can edit the minute and second fields while paused, but the remaining time only reloads from those fields when the timer is reset or started fresh. Use Reset after editing to apply the new duration clearly.',
    ],
  ],
  'random-date-generator': [
    [
      'How many unique dates can I generate?',
      'You can request 1 to 100 dates between the earliest and latest dates. Results are sorted from earliest to latest and duplicates are removed, so a range with fewer available days returns fewer dates than requested.',
    ],
    [
      'What if the latest date is before the earliest date?',
      'The generator compares the two timestamps and uses the earlier date as the start and the later date as the end, so the order of the inputs does not matter. Both dates must be valid.',
    ],
    [
      'How are the dates chosen?',
      'The tool picks whole-day offsets inside the range using the browser cryptographic random generator, keeps unique dates in a Set and sorts the output as YYYY-MM-DD strings. It does not filter weekends, weekdays or holidays.',
    ],
    [
      'Can I generate a date and time instead of just a day?',
      'No. The inputs and output are calendar dates only. The dates stay in the page until you copy or download them and are not sent to a server.',
    ],
  ],
});
