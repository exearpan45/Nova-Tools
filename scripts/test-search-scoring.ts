import assert from 'node:assert/strict';
import { computeSearchScore } from '../src/utils/searchScoring';

const score = (query: string, title: string, keywords = '', description = '') =>
  computeSearchScore(query, [title, keywords, description]);

assert.ok(score('pdf merge', 'PDF Merger', 'merge combine join documents') > 0, 'PDF merge should match PDF Merger');
assert.ok(score('merge pdf', 'PDF Merger', 'merge combine join documents') > 0, 'Reversed multi-word query should match');
assert.ok(score('image to pdf', 'JPG to PDF', 'image convert jpg png pdf') > 0, 'Multi-field query should match across title and keywords');
assert.ok(score('password generator', 'Password Generator', 'secure random') > 0, 'Exact phrase should match');
assert.equal(score('pdf banana', 'PDF Merger', 'merge combine join documents'), 0, 'All query tokens must match');
assert.ok(score('pass gen', 'Password Generator') > 0, 'Partial token prefixes should match');
assert.ok(score('pdf merge', 'PDF Merger') > score('pdf merge', 'Document Utility', 'pdf merge'), 'Title match should rank above keyword-only match');
console.log('Search scoring tests passed: multi-word, reversed, cross-field, exact, partial and no-match cases.');
