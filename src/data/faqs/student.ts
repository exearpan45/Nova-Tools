import { defineFaqs } from './defineFaqs';

export const STUDENT_FAQS = defineFaqs({
  'cgpa-calculator': [
    [
      'How is the CGPA calculated?',
      'Each course row multiplies its credit value by its grade point, the products are added and the total is divided by the sum of credits. The result is rounded to two decimals and shown out of 10.0, for example (4 × 9 + 3 × 8) ÷ 7 = 8.57.',
    ],
    [
      'Can I convert a 4.0 GPA or letter grades with this page?',
      'No. The calculator expects grade points on a 0–10 scale and does not convert letter grades or US 4.0 values. Use the Grade Scale Converter for a single percentage-to-letter mapping, or enter your institution’s converted grade points directly.',
    ],
    [
      'Are my course rows saved between visits?',
      'No. Courses and grades live only in page memory and reset when you reload or leave. Copy your final estimate before closing the page; nothing is uploaded or tied to an account.',
    ],
    [
      'Does it apply retake, honours or rounding policies?',
      'No. It assumes a simple credit-weighted average; retakes, dropped courses, honour weighting and institutional rounding rules are not modelled. Treat the result as an estimate and check it against your official transcript or handbook.',
    ],
  ],
  'scientific-calculator': [
    [
      'Does the Scientific Calculator use degrees or radians?',
      'Both are available. The DEG/RAD button switches the angle mode for sin, cos and tan, and the active mode is shown on the display. Check the mode before evaluating trig expressions, because the same number gives different results in each unit.',
    ],
    [
      'Can I use my physical keyboard and inverse functions?',
      'Yes. Numbers, operators, parentheses, Enter, Backspace, Esc and P give keyboard control when focus is not in a text field. SHIFT with sin, cos or tan inserts the inverse function, and keypad layouts such as fx-991EX add hyperbolic, factorial, powers and other functions.',
    ],
    [
      'How do I reuse a recent expression in Scientific Calculator?',
      'Recent calculations stay in a short list for the current tab and clear on reload or with Reset. Click a history entry to reuse its expression; Ans inserts the previous answer for multi-step work.'
    ],
    [
      'Does it solve algebra, complex numbers or draw graphs?',
      'No. It evaluates numeric expressions with floating-point arithmetic and displays about 12 significant digits. It does not factor polynomials, draw graphs or handle complex numbers and matrices, and out-of-domain inputs show an error.',
    ],
  ],
  'gpa-calculator': [
    [
      'Can I use this for one semester or cumulative GPA?',
      'The same calculator can estimate either: enter only the courses from one term for a semester GPA, or all courses to date for a cumulative figure. It uses the same credit-weighted formula and displays the result out of 10.0.',
    ],
    [
      'How do I add or remove courses?',
      'Press Add Course to append a row, then edit the course name, credits and grade point. Use the bin icon beside a row to remove it; the weighted average recalculates as soon as any value changes.',
    ],
    [
      'Does it support a 4.0 scale or honours weighting?',
      'No. The inputs expect grade points from 0 to 10, and every credit is weighted equally apart from its credit value. For a 4.0 estimate, use a dedicated 4.0 calculator or convert grades according to your school’s rules first.',
    ],
    [
      'Is my academic data kept private?',
      'Yes in the sense that the rows stay in browser page memory and are never uploaded. They are also not saved, so reloading clears them; note your result before leaving.',
    ],
  ],
  'pomodoro-timer': [
    [
      'Which Pomodoro presets are available?',
      'There are three fixed modes: Focus at 25 minutes, Short Break at 5 minutes and Long Break at 15 minutes. Selecting a mode loads its duration and stops the current countdown; the interval lengths are not adjustable on this page.',
    ],
    [
      'Can I pause the timer during a session?',
      'Yes. Start toggles to Pause while running, and pressing it again resumes from the remaining time. Reset stops the timer and returns the display to 25:00; select the mode button again if you want a break duration back.',
    ],
    [
      'Does it switch breaks automatically or alert me?',
      'No. When the countdown reaches zero it stops and plays a short chime if sound is enabled, but it does not automatically start a break or the next focus session. Choose the next mode yourself.',
    ],
    [
      'Does the timer keep running if I close the page?',
      'No. The countdown uses a browser interval while the tab is open and is not stored. Background tab throttling can also make ticks less precise, so keep the page visible for the most reliable timing.',
    ],
  ],
  'stopwatch': [
    [
      'Does the stopwatch keep running if I switch tabs?',
      'The timer increments with a one-second interval while the page stays open, so it may pause or drift when the browser throttles background tabs or the device sleeps. Keep the tab visible when exact elapsed time matters.',
    ],
    [
      'Can I record laps?',
      'The current interface has no lap button or lap list; it provides Start/Pause, Reset and a running display. Use an external lap timer if you need split times, or note the display manually.',
    ],
    [
      'What precision does the stopwatch show?',
      'The display is formatted as MM:SS and advances in whole seconds. It does not show sub-second digits, so it is suitable for study sessions, workouts and rough timing rather than millisecond measurements.',
    ],
    [
      'Is my time saved when I reload?',
      'No. Pausing keeps the elapsed time for the current page only; Reset returns it to 00:00 and a reload starts again from zero. Timing runs locally in the browser.',
    ],
  ],
  'fraction-calculator': [
    [
      'Does it automatically reduce fractions to lowest terms?',
      'Yes. After adding, subtracting, multiplying or dividing the two fractions, the result is simplified using the greatest common divisor and shown as a reduced fraction with a decimal equivalent.',
    ],
    [
      'Can I enter mixed numbers or negative fractions?',
      'The four fields take separate numerator and denominator values, so enter an improper fraction such as 7/4 for a mixed number instead of a whole part beside a fraction. Negative numerators are accepted; keep denominators non-zero.',
    ],
    [
      'What happens with division by zero or large numbers?',
      'A zero denominator is not a valid fraction, so make sure both denominators (and the second numerator when dividing) are non-zero. Very large values may lose precision when converted to the decimal display; the reduced fraction is the primary result.',
    ],
    [
      'Does it show the working steps?',
      'No. It shows the simplified fraction and decimal value, not a step-by-step common-denominator derivation. Use it to check homework or store calculations, not as a proof of your working.',
    ],
  ],
  'random-question-picker': [
    [
      'How does the picker choose an item?',
      'It splits the textarea into trimmed non-empty lines and chooses one index with Math.random(), giving each line equal probability. It is not cryptographic randomness, so do not use it for audited lotteries, prize draws or security decisions.',
    ],
    [
      'Can I use it for student calling or classroom prompts?',
      'Yes for an informal classroom activity, question prompt or lunch choice. Repeated lines count as separate entries and the same item can be picked twice in a row; there is no without-replacement mode or saved history.',
    ],
    [
      'Is my list saved between visits?',
      'No. The list and the last picked item live only on the open page and reset on reload. Copy the list elsewhere if you reuse it; the tool does not upload or store it.',
    ],
    [
      'Does it avoid repeats or support weights?',
      'No. Every pick is independent with equal weight per line, and only the most recent selection is displayed. Repeat a line to give it more chances, or remove picked questions manually for a no-repeat round.',
    ],
  ],
  'periodic-table': [
    [
      'How many elements are in the Periodic Table, and what can I search?',
      'All 118 elements are included. Search matches an element’s name, chemical symbol or atomic number (for example carbon, C or 6), and category chips filter groups such as alkali metals or noble gases. Selection updates the detail card.',
    ],
    [
      'Which details are shown for an element?',
      'The detail card includes atomic number, symbol, name, category, atomic mass, electron configuration, group and period, standard phase, electronegativity and discovery year where data is available. You can copy a summary for notes.',
    ],
    [
      'Are the values suitable for exams and lab reference?',
      'They are standard reference values bundled with the page, but some synthetic or radioactive elements have approximate or unavailable values. Check your course data sheet for required precision and conventions; the page has no isotope lists, trend graphs or quizzes.',
    ],
    [
      'Does the periodic table need an internet connection?',
      'No. The element dataset is bundled locally and filtering happens in the browser, with no network calls or uploaded searches.',
    ],
  ],
  'checklist-maker': [
    [
      'Where is my checklist saved?',
      'Items and their tick states are saved in this browser’s localStorage on your device. They persist across visits in the same browser, but are not uploaded, synced or linked to an account.',
    ],
    [
      'Can I make more than one checklist?',
      'No. The page holds one checklist at a time; clearing or replacing it removes the previous items. Keep separate paper or note lists if you need multiple named checklists.',
    ],
    [
      'Will my checklist still be here after I close the browser?',
      'Usually yes, because it is stored in localStorage for this site. It will not appear in a different browser, on another device or after private-window storage is discarded, and clearing site data or using Clear checklist permanently removes it.',
    ],
    [
      'Can I export, share or set reminders for the list?',
      'No. There are no due dates, notifications, sharing or export options. Use the checklist for simple packing, shopping or task tracking; the progress bar reflects only the items currently stored.',
    ],
  ],
  'daily-task-planner': [
    [
      'How are tasks organised in the Daily Task Planner?',
      'Each task records a time, title and priority (low, normal or high), and the list is sorted by time as you add tasks. Ticking the checkbox marks a task complete and the page shows a done count beside the plan date.',
    ],
    [
      'What is the Plan date used for?',
      'The date field is a label for your own organisation and is shown with the completed count. The planner does not have separate date-based views or automatically roll tasks over to another day.',
    ],
    [
      'Where is my plan stored?',
      'Tasks are saved in this browser’s localStorage on this device, so they survive reloads in the same browser. They are not uploaded, synced across devices or available after site data is cleared, and Clear list removes them permanently.',
    ],
    [
      'Can I set reminders or repeat tasks?',
      'No. The planner is a simple time-ordered list with checkboxes and priorities, without alarms, notifications or recurring schedules. It also holds one shared task list rather than a separate list for each date.',
    ],
  ],
  'gpa-from-credits': [
    [
      'How do I format course rows for GPA from Credits?',
      'Enter one course per line with credits first and grade point second, separated by a comma or semicolon, such as "3, 9". Blank lines are skipped; a row with non-numeric values or zero credits stops with an error naming the line.',
    ],
    [
      'How is the weighted GPA calculated?',
      'Each grade point is multiplied by its credits, the products are summed and the total is divided by the total credits. The result is shown with credit and grade-point totals; for example three credits at 9 and four at 8 give 8.43 over seven credits.',
    ],
    [
      'Does it work with a 4.0 scale or letter grades?',
      'The tool treats the grade values as points on a 10-point scale and does not convert letters or 4.0 grades. Convert your grades to your institution’s 10-point scale first if needed.',
    ],
    [
      'Is my input sent anywhere?',
      'No. Rows are parsed and averaged locally in the browser, and the tool does not store them after the page changes.',
    ],
  ],
  'grade-scale-converter': [
    [
      'Which grade scale does the converter use?',
      'It uses a basic US-style scale: A from 90% with 4 grade points, B from 80% with 3, C from 70% with 2, D from 60% with 1 and F below 60% with 0. It does not model plus/minus grades or institutional cut-offs.',
    ],
    [
      'How do I convert in the other direction?',
      'Choose the direction menu to switch between Percentage to letter and Letter to percentage. In letter mode enter A, B, C, D or F (plus/minus signs are stripped) and the tool reports the minimum percentage and grade point for that band.',
    ],
    [
      'Why does my school’s letter grade differ?',
      'Different countries, universities and boards use different percentage bands, plus/minus steps and 4.0 weightings. This page gives a quick standard mapping only; check your syllabus before recording a grade.',
    ],
    [
      'Does the converter save my grades?',
      'No. The calculation runs locally and the entered value is not stored or uploaded.',
    ],
  ],
  'cgpa-to-percentage': [
    [
      'Which multiplier should I use to convert CGPA to percentage?',
      'The page does not assume a conversion factor because boards and universities use different rules. Enter the multiplier your institution publishes, such as 9.5, and the tool multiplies CGPA by that factor and rounds to two decimals.',
    ],
    [
      'Why can another calculator give a different percentage?',
      'Many institutions use a fixed multiplier, others use a formula with an offset or a lookup table. A single multiplier cannot match every rule, so confirm the official formula on your transcript or handbook.',
    ],
    [
      'Does the result cap at 100%?',
      'The page shows the direct multiplication result and does not clamp it. If your formula produces a value above 100, check that you used the correct factor and your school’s maximum CGPA scale.',
    ],
    [
      'Is my CGPA uploaded?',
      'No. The conversion is a simple local multiplication in your browser.',
    ],
  ],
  'percentage-to-cgpa': [
    [
      'How does Percentage to CGPA work?',
      'It divides the percentage by the multiplier you enter and rounds the result to two decimals, reversing the CGPA-to-percentage rule. For example, 77.9% with a factor of 9.5 gives a CGPA of 8.2.',
    ],
    [
      'Can I use a different conversion formula?',
      'Only a multiplicative factor is supported here. If your university subtracts an offset, uses a range table or a percentage-to-grade formula, this page will not match it; use your board’s own formula.',
    ],
    [
      'Why does the input limit percentage to 0–100?',
      'A percentage outside 0–100 is not meaningful for this conversion, so the field enforces that range. The multiplier must be positive; check your factor before relying on the result.',
    ],
    [
      'Where is the calculation performed?',
      'Locally in your browser; no data is transmitted or stored.',
    ],
  ],
  'attendance-percentage': [
    [
      'How does Attendance Percentage calculate my standing?',
      'It divides classes attended by classes held and multiplies by 100, then compares the result with your required percentage and reports whether you are above or below it, plus how many points short you are if below.',
    ],
    [
      'How is the number of classes I can miss calculated?',
      'It finds how many further absences keep the overall attendance at or above the requirement, using floor((attended × 100) ÷ required) − total and clamping at zero. The estimate assumes all classes count equally and no further classes are added.',
    ],
    [
      'Why did it say I can miss zero classes?',
      'You may already be at or below the threshold, or any single absence would drop you under the required percentage. Attend the next classes to build a margin; the tool does not account for approved leaves or weighted classes.',
    ],
    [
      'Can attended classes be more than total classes?',
      'No. The tool checks that and returns an error, because it would make the percentage exceed 100%. Correct the totals if you enter a data-entry mistake.',
    ],
  ],
  'classes-to-reach-attendance': [
    [
      'How many classes do I need to attend to reach my target?',
      'The tool tries adding one future class at a time while adding that class to both attended and total counts, and returns the first number that brings the percentage to the target. For example, 60 of 90 needs 30 more classes in a row for 75%.',
    ],
    [
      'Is the answer exact or an estimate?',
      'It is exact for the assumption that every added class is attended and that the total classes increases by the same count. Missing even one of those future classes changes the result, so use it as a planning figure.',
    ],
    [
      'What if my target cannot be reached?',
      'If the target is above the long-run limit or would take more than 10,000 consecutive classes, the tool stops and reports that the target cannot be reached by attending more classes. Check for a typo in the target or totals.',
    ],
    [
      'Does the tool store my attendance record?',
      'No. It calculates locally from the three values you enter and does not save or upload them.',
    ],
  ],
  'marks-needed-to-pass': [
    [
      'How does Marks Needed to Pass work out my required score?',
      'It treats current marks and the final exam maximum as parts of one total, multiplies that total by your pass percentage, subtracts current marks and reports the remainder as the marks needed in the final exam.',
    ],
    [
      'What if I have already passed or cannot reach the pass mark?',
      'If the required marks are zero or fewer, the page says you have already passed and shows your current percentage. If the required marks exceed the final exam maximum, it reports that passing is no longer possible.',
    ],
    [
      'Does it account for assignment weights or best-of rules?',
      'No. It assumes the current marks and final exam marks simply add together out of the combined maximum, with no separate weighting, dropped tests or moderation. Adjust the totals if your syllabus uses a different rule.',
    ],
    [
      'Are marks entered into Marks Needed to Pass stored anywhere?',
      'No. The calculation runs in your browser and the entered marks are not stored.'
    ],
  ],
  'final-score-needed': [
    [
      'How does Final Score Needed calculate the exam mark I need?',
      'It treats your current percentage as the grade for the non-exam portion and solves target = current × (1 − weight) + final × weight. Enter the final exam weight as a percentage, such as 40, and the target overall percentage.',
    ],
    [
      'What does the "best possible overall" line mean?',
      'It shows the highest overall percentage you could reach if you scored 100% on the final exam, based on your current grade and the weight you entered. It helps you see whether your target is realistic.',
    ],
    [
      'Why can a target grade be impossible to reach with the final exam?',
      'The formula would require a final exam score above 100%. That means your target is higher than your current grade plus the maximum gain from the final, so no exam score can close that gap.'
    ],
    [
      'Does it assume my current percentage already excludes the final?',
      'Yes. Enter the grade for the completed coursework before the final is included; if your current percentage already includes some final marks, adjust the weight or start with a different baseline.',
    ],
  ],
  'exam-percentage': [
    [
      'How is the exam percentage and grade band calculated?',
      'Marks scored are divided by maximum marks and multiplied by 100, rounded to two decimals. A simple band is then assigned: A at 90% and above, B at 80%, C at 70%, D at 60% and F below 60%.',
    ],
    [
      'Are the grade bands the same as my school’s?',
      'Not necessarily. The bands are a quick generic guide without plus/minus grades. Always check your course handbook, because pass marks and letter cut-offs vary by country and institution.',
    ],
    [
      'What happens if I enter marks above the maximum?',
      'The tool rejects the input with an error rather than showing a percentage above 100%. Enter the scored marks and the maximum out of which they were awarded.',
    ],
    [
      'Are my exam marks kept private?',
      'Yes. It runs locally in the browser and does not store or transmit your marks.'
    ],
  ],
  'percentile-calculator': [
    [
      'What percentile formula does this calculator use?',
      'It computes (total candidates − your rank) ÷ total candidates × 100. Rank 250 of 10,000 therefore gives 97.5 percentile, described as being ahead of 9,750 candidates.',
    ],
    [
      'Is this the same percentile as a test report?',
      'Not always. Some exams define percentile as the percentage scoring below you or use tie handling differently, so a value can differ by a fraction. Use your official score report for formal results.',
    ],
    [
      'Can rank be larger than total candidates?',
      'No. The tool rejects a rank greater than the total, since that would produce a negative percentile. Both values must be positive whole numbers.',
    ],
    [
      'Does the page store my rank?',
      'No. The calculation runs in the browser and the rank and total are not saved or uploaded.',
    ],
  ],
  'z-score-calculator': [
    [
      'How is the z-score calculated?',
      'It subtracts the mean from your score and divides by the standard deviation: z = (score − mean) ÷ SD. A positive z is above the mean, a negative z is below and zero is exactly at the mean. The standard deviation must be greater than zero.',
    ],
    [
      'What does the percentage below the score mean?',
      'The line showing about 50 + z × 34 percent is a rough normal-distribution approximation based on the empirical 68–95–99.7 rule, not an exact statistical CDF lookup. Use it as an intuition aid rather than a precise probability.',
    ],
    [
      'Does the z-score tell me my grade or rank?',
      'No. It standardises your score relative to the mean and spread of a group; it requires you to enter the mean and SD yourself. If you only have a rank and candidate count, use the Percentile Calculator instead.',
    ],
    [
      'Is my score uploaded?',
      'No. The z-score is computed locally in your browser and nothing is saved.',
    ],
  ],
  'study-hours-planner': [
    [
      'How does Study Hours Planner split my hours?',
      'Enter one subject per line as name, weight and a total number of study hours. Each subject receives hours proportional to its weight: with Maths weight 3 and History weight 1 over 8 hours, Maths gets 6 hours and History gets 2. Results are shown to one decimal place.',
    ],
    [
      'How should I choose the subject weights?',
      'Weights are relative, not percentages; 3 and 1 mean the same split as 30 and 10. Give more weight to subjects that are harder, closer to an exam or need more practice, and recompute as priorities change.',
    ],
    [
      'Are the planned hours rounded to fixed blocks?',
      'No. The output is rounded to one decimal hour rather than forced into half-hour or whole-hour blocks, so you may see values such as 2.7 hours. Convert to minutes yourself if you schedule in fixed slots.',
    ],
    [
      'Can the planner include breaks or fixed study times?',
      'No. It only divides the total study hours you supply; it has no calendar, breaks or start times. The plan stays local in the browser and is not saved.',
    ],
  ],
  'reading-time-calculator': [
    [
      'How does it estimate reading time?',
      'Enter pasted text or a plain whole number of words, then set your reading speed in words per minute. The tool counts whitespace-separated words (or uses your number), divides by WPM, multiplies by 60 and reports minutes and seconds, rounded to the nearest second.',
    ],
    [
      'What reading speed should I use?',
      'The default is 200 words per minute, a common average for adult reading. Use a lower figure for technical, dense or non-native text and a higher one for scanning familiar material; changing WPM recalculates the estimate.',
    ],
    [
      'Why is the word count different from my editor?',
      'Pasted text is split on whitespace and symbols such as hyphenated words count as one token; digits and formatting markers are also treated as text. If you enter a number instead of text, the tool assumes it is the word count directly.',
    ],
    [
      'Is my pasted text uploaded?',
      'No. Counting and timing run locally in your browser and the text is not stored.',
    ],
  ],
  'semester-gpa-projection': [
    [
      'What does Semester GPA Projection solve for?',
      'Given your current CGPA, credits earned, next semester credits and a target CGPA, it computes the next-semester GPA needed: (target × (credits + next) − current × credits) ÷ next. The result also shows the equivalent percentage on a 10-point scale.',
    ],
    [
      'What does it mean when the required semester GPA exceeds 10.0?',
      'It means your target is out of reach for one semester at the model’s maximum of 10.0. You would need to earn extra credits or lower the target, because even a perfect semester cannot raise the cumulative average that far.'
    ],
    [
      'What does it mean if the required GPA is zero or negative?',
      'You have already exceeded the target with your current CGPA, so any passing performance next semester keeps you above it. The tool prints a message instead of a negative GPA.',
    ],
    [
      'Does it handle retakes, honours credits or variable semesters?',
      'No. It assumes all credits count equally in a simple weighted average and that your target is on a 10-point scale. Use your registrar’s rules for official projections.',
    ],
  ],
  'quiz-average-calculator': [
    [
      'How do I enter quiz scores?',
      'Paste numbers separated by commas, spaces or new lines, such as 8, 9, 7, 10. Blank entries are ignored, non-numeric entries trigger an error, and the tool averages all scores and reports the best, worst, spread and quiz count.',
    ],
    [
      'Are the quizzes weighted differently?',
      'No. Every score has equal weight, so a 10-point quiz counts the same as a 100-point quiz. Normalise scores to percentages first or use a weighted-average tool if your gradebook weights quizzes differently.',
    ],
    [
      'Does it drop the lowest score?',
      'No. All entered scores contribute to the average. Remove a score you want to exclude before calculating, or enter the scores only once each.',
    ],
    [
      'Is my score list saved or uploaded?',
      'No. The average is computed locally in the browser and nothing is stored.',
    ],
  ],
  'time-per-question-planner': [
    [
      'How does Time Per Question Planner allocate exam time?',
      'It subtracts your reserved reading time from total exam minutes, converts the working time to seconds and divides by the number of questions. For 180 minutes, 60 questions and 10 minutes of reading, you get 2 minutes 50 seconds per question.',
    ],
    [
      'What is the "checkpoint every 10 questions" line?',
      'It multiplies the per-question time by 10 so you can set a pace check around every tenth question. Marking those checkpoints during the exam helps you notice whether you are ahead or behind schedule.',
    ],
    [
      'Can reading time equal or exceed the exam time?',
      'No. The tool requires reading time to be less than the exam minutes; otherwise no working time remains and it returns an error. Reduce the reading reserve or check the exam length.',
    ],
    [
      'Does it account for different question weights?',
      'No. It assumes all questions share the available time equally. For mixed mark values, plan extra time for higher-weight questions and use this result as a baseline.',
    ],
  ],
  'grade-curve-calculator': [
    [
      'Which curves does the calculator offer?',
      'It offers Flat points, which adds a fixed number of points to every score, and Square root, which multiplies the square root of each score by 10. Scores are capped at 100 and the output shows the curved list, old average and new average.',
    ],
    [
      'Why does a score of 80 change differently under square root?',
      'The square-root curve compresses high scores and lifts lower ones: √80 × 10 ≈ 89.4, while √40 × 10 ≈ 63.2. Flat points adds the same value to every score, so the lowest and highest both rise equally until the 100 cap.',
    ],
    [
      'Does the flat-points field affect square-root mode?',
      'No. The Flat points value is only used in Flat points mode; the square-root mode ignores it. Enter non-negative scores only, since negative values are rejected.',
    ],
    [
      'Can I apply the curved scores back to my gradebook?',
      'The tool returns text you can copy, not a modified grade file. Use it to check the effect of a curve or a proposed policy before entering official marks in your system.',
    ],
  ],
  'weighted-average-marks': [
    [
      'How is the weighted average calculated?',
      'Each line holds marks and a weight, separated by a comma or semicolon. The tool multiplies marks by weight, sums those products and divides by the total weight of the assessments you entered.',
    ],
    [
      'Does the tool require the weights to add up to 100?',
      'No. It computes the weighted average over whatever total weight you enter and adds a note when the weights do not sum to 100. For a partial course, leaving out a 20% final still gives a meaningful average over the 80% entered.',
    ],
    [
      'Can I enter marks as percentages or raw scores?',
      'Enter marks on a consistent scale. If assessments are graded out of different maxima, convert them to percentages first so the weighted average is comparable.',
    ],
    [
      'Is my assessment data uploaded?',
      'No. The rows are parsed and calculated in the browser, and nothing is stored or sent to a server.',
    ],
  ],
  'marks-improvement-needed': [
    [
      'How does it find the extra marks I need?',
      'It computes the marks needed for your target as ceil((target ÷ 100) × maximum − scored). The result is rounded up because exam marks are counted in whole units; it also shows your current percentage.',
    ],
    [
      'What if I am already at the target?',
      'The page reports that you are already at or above the target percentage rather than showing a negative or zero requirement. Raise the target to check the next grade band.',
    ],
    [
      'Does it use my school’s grade boundaries?',
      'No. You supply the target percentage yourself, so choose the boundary your course uses, such as 90% or 85%. The tool does not know letter-grade rules or weightings.',
    ],
    [
      'What happens if scored marks exceed the maximum?',
      'The tool treats that as an input error and asks you to correct it. Both values should be on the same assessment scale.',
    ],
  ],
  'attendance-bunk-budget': [
    [
      'How many future classes can I skip while keeping my attendance target?',
      'Enter classes attended, classes held, the required percentage and how many future classes remain. The tool tests each possible absence count against your target including the full future schedule and returns the largest number that still passes.',
    ],
    [
      'Why can I miss fewer classes than I expected?',
      'All future classes count in the denominator, so skipping one lowers your percentage for the whole term. If you are near the threshold or have a strict requirement, the safe margin can be small or zero.',
    ],
    [
      'Does the plan assume I attend every other class?',
      'Yes. The result is the number of misses allowed within the next N classes, assuming you attend all the rest. Missing more than the stated number, or any change in the total class schedule, invalidates the result.',
    ],
    [
      'Does Attendance Bunk Budget save my attendance figures?',
      'No. The calculation runs locally in the browser and nothing is saved or uploaded.'
    ],
  ],
  'exam-countdown-days': [
    [
      'How are the days before my exam counted?',
      'The exam date is read as local midnight and compared with today at local midnight, so the result is the number of whole calendar days between them. Weeks and leftover days are shown alongside the total, and the study-hours estimate multiplies days by your daily hours.',
    ],
    [
      'How do I interpret the study-hours total?',
      'It is a simple days × hours-per-day estimate, not a scheduled plan, and it assumes you study the same amount every day including today’s remainder. Use it to size the workload, then build a realistic timetable.',
    ],
    [
      'What happens if the exam date has already passed?',
      'The tool reports how many days ago the date was instead of a countdown. Enter a future date to see remaining days and study hours.',
    ],
    [
      'Is my exam date sent anywhere?',
      'No. The date and hours stay in the browser calculation and are not uploaded.',
    ],
  ],
  'credits-to-graduation': [
    [
      'How many semesters do I need to graduate?',
      'The tool subtracts earned credits from the required total and divides the remainder by credits per semester, rounding up. For 90 earned of 160 required at 20 credits per semester, you need 4 more semesters with 70 credits left.',
    ],
    [
      'Why does it round up to a whole semester?',
      'A partial semester still requires enrolling for another term, so the answer is the ceiling of the division. The leftover credits line tells you whether the final semester will be light or close to full.',
    ],
    [
      'Does it account for failed courses or changing credit loads?',
      'No. It assumes every future semester earns exactly the credits-per-semester value you enter and that all earned credits count. Recalculate if your course load or programme requirements change.',
    ],
    [
      'Does Credits to Graduation keep my credit totals?',
      'No. The arithmetic happens in your browser and your credit totals are not saved or uploaded.'
    ],
  ],
  'subject-grade-averager': [
    [
      'Which letter grades does the averager understand?',
      'It accepts A+, A, A−, B+, B, B−, C+, C, C−, D+, D and F, with plus/minus values on the common 4.0 scale (A/A+ = 4.0, A− = 3.7, B+ = 3.3, and so on). Unknown letters stop with an error.',
    ],
    [
      'How is the average mapped back to a letter?',
      'It averages the numeric grade points of all entries and reports the mean to two decimals plus the nearest listed grade. For example, A, B+ and B average about 3.43, nearest B+.',
    ],
    [
      'Does it weight courses by credits?',
      'No. Each grade counts equally; there is no credit field. Use the GPA calculators when courses carry different credit hours.',
    ],
    [
      'Is my grade list kept private?',
      'Yes. The grades are processed locally in the browser and are not uploaded or saved.',
    ],
  ],
  'test-score-calculator': [
    [
      'How does negative marking affect my net score?',
      'Net marks are correct answers minus wrong answers multiplied by the penalty you enter. Unanswered questions score zero. For 45 correct, 10 wrong and a 0.25 penalty, the net is 45 − 2.5 = 42.5 out of 60.',
    ],
    [
      'What penalty values can I use?',
      'Enter the penalty per wrong answer as a decimal, such as 0.25 for one-quarter mark or 1 for a full mark deducted. The percentage is then the net marks divided by the total number of questions, not the number attempted.',
    ],
    [
      'Why does my percentage use the total question count?',
      'The paper is scored out of all questions, including unanswered ones, so the denominator is the total you enter. If your exam only scores attempted questions, adjust the total accordingly.',
    ],
    [
      'What if correct and wrong answers exceed the total?',
      'The tool rejects that combination with an error, since the counts would not add up. Check the total question count and the number left unanswered.',
    ],
  ],
});
