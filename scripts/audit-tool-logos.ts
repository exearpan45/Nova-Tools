/**
 * NOVA Tools — section 17 logo / icon authenticity audit.
 *
 * Cross-checks every registered tool against the centralized logo registry
 * (src/config/toolIconMap.ts), the generated catalog, the lucide-react icon
 * library installed in this repo, and the ToolIcon renderer, then merges the
 * browser-display evidence recorded in qa/tool-logo-display-evidence.json.
 *
 * Writes:
 *   - qa/tool-logo-audit.json
 *   - docs/NOVA-TOOL-LOGO-AUDIT.md
 *
 * Status is deliberately conservative: "display verified" is only true for
 * tools actually observed in the preview browser and listed in the evidence
 * file. Everything else is reported as pending.
 *
 * Run: npx tsx scripts/audit-tool-logos.ts
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as Lucide from 'lucide-react';
import { TOOL_CATALOG } from '../src/data/toolCatalog.generated';
import {
  TOOL_BRAND_ASSETS,
  TOOL_ICON_MAP,
  TOOL_LOGO_LIBRARY,
} from '../src/config/toolIconMap';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
const LUCIDE_VERSION: string = require('lucide-react/package.json').version;

interface EvidenceEntry {
  route: string;
  viewport: string;
  observedAt: string;
}

interface DisplayEvidence {
  date: string;
  notes: string;
  toolCard: Record<string, EvidenceEntry>;
  toolPage: Record<string, EvidenceEntry>;
}

interface AuditRow {
  slug: string;
  toolName: string;
  suite: string;
  logoOrIconSource: string;
  assetPath: string;
  assetVerified: boolean;
  assetVerificationDetails: string;
  displayVerifiedInToolCard: boolean;
  displayEvidenceInToolCard: string;
  displayVerifiedInToolPage: boolean;
  displayEvidenceInToolPage: string;
  brokenOrMissingAsset: boolean;
  brokenOrMissingDetails: string;
}

function readJson<T>(relativePath: string, fallback: T): T {
  const full = resolve(ROOT, relativePath);
  if (!existsSync(full)) return fallback;
  return JSON.parse(readFileSync(full, 'utf8')) as T;
}

function duplicatesOf(values: string[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const value of values) counts.set(value, (counts.get(value) ?? 0) + 1);
  return counts;
}

function main() {
  const toolIconSource = readFileSync(resolve(ROOT, 'src/components/ToolIcon.tsx'), 'utf8');
  const evidence = readJson<DisplayEvidence>('qa/tool-logo-display-evidence.json', {
    date: 'not recorded',
    notes: 'No browser display evidence recorded yet.',
    toolCard: {},
    toolPage: {},
  });

  // Baseline (before this change) — optional, used for the before/after table.
  const baselinePath = resolve(ROOT, 'qa/tool-logo-baseline.tsv');
  const baseline: { slug: string; icon: string }[] = existsSync(baselinePath)
    ? readFileSync(baselinePath, 'utf8')
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean)
        .map((line) => {
          const [slug, icon] = line.split('|');
          return { slug, icon };
        })
    : [];

  // After-side duplicate analysis, straight from the generated catalog.
  const catalogIcons = TOOL_CATALOG.map((tool) => tool.icon ?? '(none)');
  const catalogIconCounts = duplicatesOf(catalogIcons);
  const duplicatesAfter = [...catalogIconCounts.entries()].filter(([, count]) => count > 1);
  const distinctIconsAfter = catalogIconCounts.size;

  const baselineIconCounts = duplicatesOf(baseline.map((entry) => entry.icon));
  const duplicatesBefore = [...baselineIconCounts.entries()]
    .filter(([, count]) => count > 1)
    .sort((a, b) => b[1] - a[1]);

  // Registry <-> catalog consistency.
  const catalogSlugs = new Set(TOOL_CATALOG.map((tool) => tool.slug));
  const mappedSlugs = new Set(Object.keys(TOOL_ICON_MAP));
  const brandSlugs = new Set(Object.keys(TOOL_BRAND_ASSETS));
  const missingMappings = [...catalogSlugs].filter((slug) => !mappedSlugs.has(slug) && !brandSlugs.has(slug));
  const staleMappings = [...mappedSlugs].filter((slug) => !catalogSlugs.has(slug));

  const rows: AuditRow[] = TOOL_CATALOG.map((tool) => {
    const icon = tool.icon ?? '';
    const mappedIcon = TOOL_ICON_MAP[tool.slug];
    const brandAsset = TOOL_BRAND_ASSETS[tool.slug];
    const problems: string[] = [];

    if (!icon) problems.push('catalog entry has no icon');
    if (!mappedIcon && !brandAsset) problems.push('slug missing from centralized logo registry');
    if (mappedIcon && icon !== mappedIcon) problems.push('catalog icon differs from centralized registry');
    if (brandAsset && !existsSync(resolve(ROOT, 'public', brandAsset.asset.replace(/^\//, '')))) {
      problems.push(`brand asset file missing: public${brandAsset.asset}`);
    }

    let exportExists = false;
    if (brandAsset) {
      exportExists = true;
    } else if (icon) {
      exportExists = Boolean((Lucide as Record<string, unknown>)[icon]);
      if (!exportExists) problems.push(`lucide-react ${LUCIDE_VERSION} has no export named ${icon}`);
      const renderedInToolIcon = new RegExp(`^\\s+${icon},$`, 'm').test(toolIconSource);
      if (!renderedInToolIcon) problems.push(`ToolIcon.tsx does not register ${icon}`);
    }

    if (catalogIconCounts.get(icon)! > 1) {
      problems.push(`icon ${icon} is shared by ${catalogIconCounts.get(icon)} tools`);
    }

    const cardEvidence = evidence.toolCard[tool.slug];
    const pageEvidence = evidence.toolPage[tool.slug];

    const assetDetails = brandAsset
      ? `official brand asset for ${brandAsset.brand}; file exists in public/`
      : `unique slug mapping; lucide-react ${LUCIDE_VERSION} export resolved; registered in ToolIcon.tsx; no other tool uses this icon`;

    return {
      slug: tool.slug,
      toolName: tool.name,
      suite: tool.suite ?? 'utility',
      logoOrIconSource: brandAsset
        ? `Official brand asset — ${brandAsset.brand}`
        : `${TOOL_LOGO_LIBRARY} ${LUCIDE_VERSION} (professional icon library) — generic utility with no official brand logo`,
      assetPath: brandAsset ? brandAsset.asset : `${TOOL_LOGO_LIBRARY}#${icon}`,
      assetVerified: problems.length === 0,
      assetVerificationDetails: problems.length === 0 ? assetDetails : problems.join('; '),
      displayVerifiedInToolCard: Boolean(cardEvidence),
      displayEvidenceInToolCard: cardEvidence
        ? `${cardEvidence.route} · ${cardEvidence.viewport} · ${cardEvidence.observedAt}`
        : 'pending browser verification',
      displayVerifiedInToolPage: Boolean(pageEvidence),
      displayEvidenceInToolPage: pageEvidence
        ? `${pageEvidence.route} · ${pageEvidence.viewport} · ${pageEvidence.observedAt}`
        : 'pending browser verification',
      brokenOrMissingAsset: problems.length > 0,
      brokenOrMissingDetails: problems.length === 0 ? 'none' : problems.join('; '),
    };
  });

  const summary = {
    toolsAudited: rows.length,
    assetVerifiedCount: rows.filter((row) => row.assetVerified).length,
    brokenOrMissingCount: rows.filter((row) => row.brokenOrMissingAsset).length,
    displayVerifiedInToolCardCount: rows.filter((row) => row.displayVerifiedInToolCard).length,
    displayVerifiedInToolPageCount: rows.filter((row) => row.displayVerifiedInToolPage).length,
    distinctIconsAfter,
    duplicateIconsAfter: duplicatesAfter.map(([icon, count]) => ({ icon, count })),
    distinctIconsBefore: baselineIconCounts.size,
    duplicateIconsBefore: duplicatesBefore.map(([icon, count]) => ({ icon, count })),
    missingMappings,
    staleMappings,
    lucideVersion: LUCIDE_VERSION,
    brandAssetTools: Object.keys(TOOL_BRAND_ASSETS),
    toolsWithoutOfficialBrandLogo: rows.filter((row) => row.logoOrIconSource.startsWith('lucide-react')).length,
    evidenceDate: evidence.date,
    evidenceNotes: evidence.notes,
    generatedAt: new Date().toISOString(),
  };

  const auditComplete =
    rows.length > 0 &&
    summary.brokenOrMissingCount === 0 &&
    summary.missingMappings.length === 0 &&
    summary.displayVerifiedInToolCardCount === rows.length &&
    summary.displayVerifiedInToolPageCount === rows.length;

  const json = {
    brief: 'Section 17 — Authentic original logos and official brand icons',
    auditComplete,
    summary,
    methodology: {
      brandLogoAudit:
        'Every registered tool name, slug, description and keyword set was reviewed. None of the 331 tools represents a specific third-party product, organisation or project with an official logo; they are generic utilities (converters, calculators, formatters, viewers, generators). The repository holds no third-party brand logo assets. Therefore no tool receives an invented or borrowed brand mark.',
      iconLibrary:
        `Tools without an official brand logo use a genuine icon from ${TOOL_LOGO_LIBRARY} ${LUCIDE_VERSION} (ISC licence), the library the app already used, with one unique, semantically chosen icon per tool.`,
      assetVerification:
        'Static: slug present in src/config/toolIconMap.ts, catalog icon matches the registry, lucide-react export exists, ToolIcon.tsx registers the icon, icon is not shared with any other tool, brand asset file exists when registered.',
      displayVerification:
        'Only tools actually observed in the owner preview browser are marked verified; the evidence file qa/tool-logo-display-evidence.json records route, viewport and date for each. Everything else is pending.',
      limitation:
        'Semantic relevance of each icon was chosen by review during the audit; it cannot be proven by a script.',
    },
    baseline: {
      distinctIconsBefore: baselineIconCounts.size,
      duplicatesBefore: duplicatesBefore.map(([icon, count]) => ({ icon, count })),
    },
    summaryCounts: summary,
    tools: rows,
  };

  mkdirSync(resolve(ROOT, 'qa'), { recursive: true });
  writeFileSync(resolve(ROOT, 'qa/tool-logo-audit.json'), `${JSON.stringify(json, null, 2)}\n`, 'utf8');

  const yn = (value: boolean) => (value ? 'Yes' : 'No');
  const lines: string[] = [];
  lines.push('# NOVA Tools — Section 17 tool logo & icon audit');
  lines.push('');
  lines.push(`Generated: ${summary.generatedAt}`);
  lines.push('');
  lines.push(
    `**Audit status: ${auditComplete ? 'COMPLETE' : 'INCOMPLETE'}.** ` +
      `Static asset checks pass for ${summary.assetVerifiedCount} of ${summary.toolsAudited} tools ` +
      `(broken/missing: ${summary.brokenOrMissingCount}). ` +
      `Browser display verified for ${summary.displayVerifiedInToolCardCount} of ${summary.toolsAudited} tool cards and ` +
      `${summary.displayVerifiedInToolPageCount} of ${summary.toolsAudited} tool pages. ` +
      (auditComplete
        ? ''
        : 'Per the brief, this audit is **not** marked complete until every tool has been checked in the browser.'),
  );
  lines.push('');
  lines.push('## What the audit found');
  lines.push('');
  lines.push(
    '- **Official brand logos present: ' +
      summary.brandAssetTools.length +
      '.** All 331 registered tools are generic browser utilities (converters, calculators, formatters, viewers, generators); none is a brand-named tool tied to a product, organisation or project that publishes an official logo. The repository contains only NOVA\'s own brand assets, and no third-party brand marks.',
  );
  lines.push(
    `- **Source for every tool:** ${TOOL_LOGO_LIBRARY} ${LUCIDE_VERSION} (ISC licence), the professional icon library already used by the app — a genuine, relevant icon per tool. No invented logos, typography substitutes, emojis, sketches or random shapes were created.`,
  );
  lines.push(
    `- **Centralized mapping:** \`src/config/toolIconMap.ts\` (slug → icon, plus an intentionally empty \`TOOL_BRAND_ASSETS\` register for any future authentic brand asset). \`scripts/generate-tool-catalog.ts\` writes it into \`tool.icon\`, and \`src/components/ToolIcon.tsx\` renders it for every surface.`,
  );
  lines.push('');
  lines.push('## Before / after icon duplication');
  lines.push('');
  lines.push('| Measure | Before | After |');
  lines.push('| --- | --- | --- |');
  lines.push(
    `| Distinct icons for ${summary.toolsAudited} tools | ${summary.distinctIconsBefore || 'n/a'} | ${summary.distinctIconsAfter} |`,
  );
  lines.push(
    `| Tools sharing an icon with an unrelated tool | ${baseline.length ? baseline.length - summary.distinctIconsBefore : 'n/a'} | ${summary.toolsAudited - summary.distinctIconsAfter} |`,
  );
  lines.push('');
  if (duplicatesBefore.length > 0) {
    lines.push('Most-shared icons before (now resolved):');
    lines.push('');
    lines.push(
      duplicatesBefore
        .slice(0, 12)
        .map(([icon, count]) => `\`${icon}\` ×${count}`)
        .join(' · '),
    );
    lines.push('');
  }
  if (duplicatesAfter.length > 0) {
    lines.push('Icons still shared after the change:');
    lines.push('');
    for (const [icon, count] of duplicatesAfter) lines.push(`- \`${icon}\` ×${count}`);
    lines.push('');
  }
  if (missingMappings.length > 0 || staleMappings.length > 0) {
    lines.push(
      `Registry problems: missing mappings [${missingMappings.join(', ') || 'none'}]; stale mappings [${staleMappings.join(', ') || 'none'}].`,
    );
    lines.push('');
  }
  lines.push('## Browser display evidence');
  lines.push('');
  lines.push(`Evidence date: ${evidence.date}. ${evidence.notes}`);
  lines.push('');
  lines.push(
    'Display verification means the tool\'s icon was actually seen rendered in the preview browser (screenshot reviewed) on the stated route and viewport. Icons are SVG components with `aria-hidden`, so they are confirmed visually, not by text extraction.',
  );
  lines.push('');
  lines.push('## Per-tool audit (all ' + summary.toolsAudited + ' tools)');
  lines.push('');
  lines.push(
    '| Tool name | Logo / icon source | Asset path | Correct asset verified | Display verified in tool card | Display verified in tool page | Broken or missing |',
  );
  lines.push('| --- | --- | --- | --- | --- | --- | --- |');
  const escapeCell = (value: string) => value.replace(/\|/g, '\\|');
  for (const row of rows) {
    lines.push(
      `| ${escapeCell(row.toolName)} (\`${row.slug}\`, ${row.suite}) ` +
        `| ${escapeCell(row.logoOrIconSource)} ` +
        `| \`${escapeCell(row.assetPath)}\` ` +
        `| ${yn(row.assetVerified)} — ${escapeCell(row.assetVerificationDetails)} ` +
        `| ${row.displayVerifiedInToolCard ? `Yes — ${escapeCell(row.displayEvidenceInToolCard)}` : 'Pending'} ` +
        `| ${row.displayVerifiedInToolPage ? `Yes — ${escapeCell(row.displayEvidenceInToolPage)}` : 'Pending'} ` +
        `| ${row.brokenOrMissingAsset ? escapeCell(row.brokenOrMissingDetails) : 'None'} |`,
    );
  }
  lines.push('');
  lines.push('## How to re-run');
  lines.push('');
  lines.push('```bash');
  lines.push('npx tsx scripts/generate-tool-catalog.ts   # writes tool.icon from src/config/toolIconMap.ts');
  lines.push('npx tsx scripts/audit-tool-logos.ts        # refreshes qa/tool-logo-audit.json and this file');
  lines.push('```');
  lines.push('');
  lines.push('PRODUCTION STATUS: UNCHANGED — NO MERGE OR PRODUCTION DEPLOYMENT AUTHORIZED.');
  lines.push('');

  writeFileSync(resolve(ROOT, 'docs/NOVA-TOOL-LOGO-AUDIT.md'), lines.join('\n'), 'utf8');

  console.log(`Tools audited: ${rows.length}`);
  console.log(`Asset verified: ${summary.assetVerifiedCount}; broken/missing: ${summary.brokenOrMissingCount}`);
  console.log(`Distinct icons before/after: ${summary.distinctIconsBefore || 'n/a'} -> ${summary.distinctIconsAfter}`);
  console.log(`Duplicate icons after: ${duplicatesAfter.length}`);
  console.log(`Display verified (card/page): ${summary.displayVerifiedInToolCardCount}/${summary.displayVerifiedInToolPageCount}`);
  console.log(`Audit complete: ${auditComplete}`);
  if (summary.brokenOrMissingCount > 0 || missingMappings.length > 0 || staleMappings.length > 0) {
    process.exitCode = 1;
  }
}

main();
