import assert from 'node:assert/strict';
import { getCameraErrorMessage } from '../src/utils/cameraErrors';

const cases: Array<[string, unknown, string]> = [
  ['permission denied', Object.assign(new Error('Permission denied'), { name: 'NotAllowedError' }),
    'Camera permission was denied. Allow camera access for this site in your browser settings, then try again.'],
  ['no camera found', Object.assign(new Error('No device'), { name: 'NotFoundError' }),
    'No camera was found on this device. Connect a camera or try another device.'],
  ['camera already in use', Object.assign(new Error('Busy'), { name: 'NotReadableError' }),
    'The camera is already in use or unavailable. Close other camera apps and try again.'],
  ['unsupported camera constraint', Object.assign(new Error('Constraint'), { name: 'OverconstrainedError' }),
    'This camera cannot use the requested mode. Try another camera or browser.'],
  ['startup interrupted', Object.assign(new Error('Aborted'), { name: 'AbortError' }),
    'Camera startup was interrupted. Please try again.'],
  ['fallback message', new Error('Browser camera failure'), 'Browser camera failure'],
  ['unknown error', null, 'Camera access failed. Check browser permissions and try again.']
];
for (const [label, input, expected] of cases) {
  assert.equal(getCameraErrorMessage(input), expected, 'Unexpected camera error message: ' + label);
}
console.log('QR camera error mapping regression tests passed: ' + cases.length + ' cases.');
