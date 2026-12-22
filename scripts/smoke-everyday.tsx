import assert from 'node:assert/strict';
import React from 'react';
import { renderToString } from 'react-dom/server';
import { EVERYDAY_TOOLS } from '../src/data/everydayToolsData';
import { EverydayTools } from '../src/tools/everydayTools';
import { TOOLS_DATA } from '../src/data/toolsData';

// Everyday Toolkit is a curated collection; its tools can belong to any purpose-based suite.
const registeredBySlug = new Map(TOOLS_DATA.map((tool) => [tool.slug, tool]));
assert.equal(registeredBySlug.size, TOOLS_DATA.length, 'Tool registry must not contain duplicate slugs.');

let rendered = 0;
for (const tool of EVERYDAY_TOOLS) {
  const registered = registeredBySlug.get(tool.slug);
  assert.ok(registered, `Everyday tool ${tool.slug} must remain included in TOOLS_DATA.`);
  assert.equal(registered.id, tool.id, `Everyday tool ${tool.slug} must retain its registry ID.`);
  assert.equal(registered.suite, tool.suite, `Everyday tool ${tool.slug} must retain its assigned purpose-based suite.`);

  const html = renderToString(<EverydayTools toolSlug={tool.slug} />);
  assert.ok(html.length > 80, `Tool ${tool.slug} rendered no usable markup.`);
  assert.ok(!html.includes('does not have a handler'), `Tool ${tool.slug} has no implementation handler.`);
  rendered += 1;
}

// Render a mix of slug families to cover shared helpers (text, converters, calculators, media, productivity).
for (const slug of ['text-repeater', 'pressure-converter', 'fuel-economy-converter', 'average-calculator', 'pdf-watermark', 'checklist-maker', 'hmac-generator', 'favicon-generator']) {
  assert.ok(renderToString(<EverydayTools toolSlug={slug} />).length > 80, `Smoke render failed for ${slug}.`);
}

console.log(`Everyday toolkit smoke test passed: ${rendered} tools remain registered and render on the server across their assigned suites.`);
