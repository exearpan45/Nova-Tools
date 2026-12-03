import assert from 'node:assert/strict';
import { moveArrayItem } from '../src/utils/moveArrayItem';

assert.deepEqual(moveArrayItem(['A', 'B', 'C'], 1, -1), ['B', 'A', 'C']);
assert.deepEqual(moveArrayItem(['A', 'B', 'C'], 1, 1), ['A', 'C', 'B']);
assert.deepEqual(moveArrayItem(['A', 'B', 'C'], 0, -1), ['A', 'B', 'C']);
assert.deepEqual(moveArrayItem(['A', 'B', 'C'], 2, 1), ['A', 'B', 'C']);
assert.deepEqual(moveArrayItem([], 0, 1), []);
console.log('File-order tests passed: move up, move down, boundaries and empty list.');
