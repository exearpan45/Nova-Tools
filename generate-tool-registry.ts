import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { ALL_TOOLS_DATA as TOOLS_DATA } from './src/data/toolsData';
import { SUITES_DATA } from './src/data/suitesData';
import { GUIDES } from './src/data/guidesData';

/**
 * Canonical NOVA Tools registry.
 *
 * The public site owns tool identity and descriptive metadata. This file is the
 * only machine-readable catalogue; the admin dashboard reads it and never
 * parses TypeScript source.
 */

const PUBLIC_URL = 'https://nova-tools-dun.vercel.app';
const generatedAt = new Date().toISOString();
const commit = process.env.VERCEL_GIT_COMMIT_SHA || null;

const stableToolFields = (tool: Record<string, unknown>) => ({
  id: tool.id,
  slug: tool.slug,
  name: tool.name,
  description: tool.description,
  category: tool.category,
  icon: tool.icon,
  seoTitle: tool.seoTitle,
  seoDescription: tool.seoDescription,
  keywords: tool.keywords,
  relatedSlugs: tool.relatedSlugs,
  popular: Boolean(tool.popular),
  featured: Boolean(tool.featured),
  status: tool.status || 'active',
  visible: tool.visible !== false,
});

const tools = (TOOLS_DATA as unknown as Record<string, unknown>[]).map((tool) => {
  const stable = stableToolFields(tool);
  const version = crypto.createHash('sha256').update(JSON.stringify(stable)).digest('hex').slice(0, 12);
  return {
    ...stable,
    id: String(tool.id),
    slug: String(tool.slug),
    name: String(tool.name),
    description: String(tool.description || ''),
    category: String(tool.category || 'Utility'),
    suite: String(tool.suite || 'utility'),
    route: `/tools/${tool.slug}`,
    url: `${PUBLIC_URL}/tools/${tool.slug}`,
    icon: String(tool.icon || 'Wrench'),
    status: tool.status === 'disabled' || tool.status === 'archived' ? tool.status : 'active',
    visible: tool.visible !== false,
    implementation: tool.isLocal === false ? 'server' : 'available',
    isLocal: tool.isLocal !== false,
    requiresServer: Boolean(tool.requiresServer),
    keywords: Array.isArray(tool.keywords) ? tool.keywords.map(String) : [],
    relatedSlugs: Array.isArray(tool.relatedSlugs) ? tool.relatedSlugs.map(String) : [],
    popular: Boolean(tool.popular),
    featured: Boolean(tool.featured),
    seoTitle: String(tool.seoTitle || ''),
    seoDescription: String(tool.seoDescription || ''),
    whatItDoesCount: Array.isArray(tool.whatItDoes) ? tool.whatItDoes.length : 0,
    faqsCount: Array.isArray(tool.faqs) ? tool.faqs.length : 0,
    version,
    created_at: null,
    updated_at: generatedAt,
  };
});

const suiteToolCounts = new Map<string, number>();
for (const tool of tools) {
  suiteToolCounts.set(tool.suite, (suiteToolCounts.get(tool.suite) || 0) + 1);
}

const suites = Object.values(SUITES_DATA as unknown as Record<string, Record<string, unknown>>)
  .sort((a, b) => Number(a.order ?? 0) - Number(b.order ?? 0))
  .map((suite, index) => ({
    id: String(suite.id),
    name: String(suite.name),
    icon: String(suite.icon || 'Layers'),
    description: String(suite.description || ''),
    accentColor: String(suite.accentColor || '#6366f1'),
    order: Number(suite.order ?? index),
    toolCount: suiteToolCounts.get(String(suite.id)) || 0,
    visible: suite.visible !== false,
  }));

const guides = (GUIDES as unknown as Record<string, unknown>[]).map((guide) => ({
  slug: String(guide.slug),
  title: String(guide.title),
  description: String(guide.description || ''),
  category: String(guide.category || 'General'),
  readTime: String(guide.readTime || '4 min read'),
}));

const ids = new Set(tools.map((tool) => tool.id));
if (ids.size !== tools.length) throw new Error('Tool IDs must be unique in the registry.');

const registryVersion = crypto
  .createHash('sha256')
  .update(JSON.stringify({ tools: tools.map((tool) => ({ id: tool.id, version: tool.version })), suites, guides }))
  .digest('hex')
  .slice(0, 12);

const payload = {
  schemaVersion: 1,
  registryVersion,
  generatedAt,
  source: { repo: 'exearpan45/Nova-Tools', branch: 'main', commit, publicUrl: PUBLIC_URL },
  counts: { tools: tools.length, suites: suites.length, guides: guides.length },
  tools,
  suites,
  guides,
};

const outputDir = path.resolve('public', 'registry');
await fs.mkdir(outputDir, { recursive: true });
await fs.writeFile(path.join(outputDir, 'tools.json'), `${JSON.stringify(payload, null, 2)}\n`, 'utf8');
console.log(`Wrote ${tools.length} tools to public/registry/tools.json (registry ${registryVersion}).`);
