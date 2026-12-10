import assert from 'node:assert/strict';
import React from 'react';
import { renderToString } from 'react-dom/server';
import { EVERYDAY_TOOLS } from '../src/data/everydayToolsData';
import { EverydayTools } from '../src/tools/everydayTools';
import { TOOLS_DATA } from '../src/data/toolsData';

const everyday = TOOLS_DATA.filter((tool) => tool.suite === 'everyday');
assert.equal(everyday.length, EVERYDAY_TOOLS.length, 'Everyday registry entries must all be included in TOOLS_DATA.');

let rendered = 0;
for (const tool of everyday) {
  const html = renderToString(<EverydayTools toolSlug={tool.slug} />);
  assert.ok(html.length > 80, `Tool ${tool.slug} rendered no usable markup.`);
  assert.ok(!html.includes('does not have a handler'), `Tool ${tool.slug} has no implementation handler.`);
  rendered += 1;
}

// Render a mix of slug families to cover shared helpers (text, converters, calculators, media, productivity).
for (const slug of ['text-repeater', 'pressure-converter', 'fuel-economy-converter', 'average-calculator', 'pdf-watermark', 'checklist-maker', 'hmac-generator', 'favicon-generator']) {
  assert.ok(renderToString(<EverydayTools toolSlug={slug} />).length > 80, `Smoke render failed for ${slug}.`);
}

console.log(`Everyday toolkit smoke test passed: ${rendered} tools render on the server.`);
