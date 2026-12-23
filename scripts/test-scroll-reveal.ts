/**
 * Unit checks for the NOVA scroll reveal configuration.
 * Run: npx tsx scripts/test-scroll-reveal.ts
 */
import assert from 'node:assert/strict';
import {
  MAX_ACTIVE_ANIMATIONS,
  REVEAL_EASE,
  REVEAL_TIMING,
  resolveRevealMode,
  staggerDelayForIndex,
} from '../src/utils/scrollReveal';

let checks = 0;
const ok = (label: string, condition: boolean) => {
  checks += 1;
  assert.ok(condition, label);
  console.log('ok   ' + label);
};

console.log('Scroll reveal engine tests');

ok('reduced motion always turns reveals off', (['low', 'balanced', 'full'] as const).every((mode) => resolveRevealMode(mode, true) === 'off'));
ok('LOW performance uses LIGHT reveal mode', resolveRevealMode('low', false) === 'light');
ok('BALANCED performance uses BALANCED reveal mode', resolveRevealMode('balanced', false) === 'balanced');
ok('FULL performance uses PREMIUM reveal mode', resolveRevealMode('full', false) === 'premium');
ok('missing or unknown performance hints fall back to BALANCED', resolveRevealMode('unexpected', false) === 'balanced');

const { light, balanced, premium } = REVEAL_TIMING;
ok('LIGHT mode fades only with no movement or scale', light.distance === 0 && light.scale === 1 && light.stagger === 0 && light.maxStaggerSteps === 0);
ok('LIGHT duration is the shortest', light.duration < balanced.duration && balanced.duration < premium.duration);
ok('BALANCED mode has a subtle fade-up distance', balanced.distance > 0 && balanced.distance <= 16 && balanced.scale === 1);
ok('PREMIUM mode has a soft card scale between 0.95 and 1', premium.scale < 1 && premium.scale >= 0.95);
ok('durations stay short (light <= 180ms, balanced <= 360ms, premium <= 450ms)', light.duration <= 180 && balanced.duration <= 360 && premium.duration <= 450);
ok('stagger steps are capped at four or fewer', balanced.maxStaggerSteps <= 4 && premium.maxStaggerSteps <= 4);
ok('worst-case stagger delay stays under 250ms', balanced.stagger * balanced.maxStaggerSteps < 250 && premium.stagger * premium.maxStaggerSteps < 250);
ok('worst-case total reveal stays under 650ms', premium.duration + premium.stagger * premium.maxStaggerSteps <= 650);
ok('LIGHT mode never adds stagger delay', staggerDelayForIndex(3, light) === 0);
ok('BALANCED stagger grows per sibling then caps', staggerDelayForIndex(1, balanced) === 36 && staggerDelayForIndex(2, balanced) === 72 && staggerDelayForIndex(9, balanced) === 144);
ok('PREMIUM stagger caps too', staggerDelayForIndex(10, premium) === 184);
ok('zero and negative indexes get no delay', staggerDelayForIndex(0, balanced) === 0 && staggerDelayForIndex(-2, balanced) === 0);
ok('easing is the shared smooth curve', REVEAL_EASE === 'cubic-bezier(0.22, 1, 0.36, 1)');
ok('simultaneous reveal animations are capped', MAX_ACTIVE_ANIMATIONS > 0 && MAX_ACTIVE_ANIMATIONS <= 16);

console.log(`\nPASS: ${checks} scroll reveal checks passed.`);
