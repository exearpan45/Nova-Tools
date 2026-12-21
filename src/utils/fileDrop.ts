export interface DropFileLike {
  name: string;
  type: string;
}

/**
 * Match dropped files against the same accept syntax used by HTML file inputs.
 * Empty accept values intentionally allow every file.
 */
export function filterFilesForAccept<T extends DropFileLike>(
  files: readonly T[],
  accept: string,
): T[] {
  const rules = accept
    .split(',')
    .map((rule) => rule.trim().toLowerCase())
    .filter(Boolean);

  if (rules.length === 0) return [...files];

  return files.filter((file) => {
    const name = file.name.toLowerCase();
    const type = file.type.toLowerCase();

    return rules.some((rule) => {
      if (rule.startsWith('.')) return name.endsWith(rule);
      if (rule.endsWith('/*')) return type.startsWith(rule.slice(0, -1));
      if (rule.includes('/')) return type === rule;
      return false;
    });
  });
}
