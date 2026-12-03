/**
 * Token-aware search scoring. Every query word must match somewhere in the
 * searchable fields, so multi-word queries work regardless of word order.
 * Field order is important: title matches outrank descriptions and keywords.
 */
export function computeSearchScore(query: string, fields: string[]): number {
  const normalizedQuery = query.trim().toLowerCase().replace(/\s+/g, ' ');
  if (!normalizedQuery) return 1;

  const tokens = normalizedQuery.split(' ').filter(Boolean);
  const normalizedFields = fields.map((field) => field.toLowerCase());
  const tokenScores = tokens.map((token) => {
    let best = 0;
    normalizedFields.forEach((field, index) => {
      if (!field) return;
      const fieldWeight = Math.max(0, 16 - index * 4);
      const words = field.split(/[^a-z0-9]+/).filter(Boolean);
      if (words.some((word) => word === token)) {
        best = Math.max(best, 32 + fieldWeight);
      } else if (words.some((word) => word.startsWith(token))) {
        best = Math.max(best, 25 + fieldWeight);
      } else if (field.includes(token)) {
        best = Math.max(best, 18 + fieldWeight);
      } else if (token.length >= 3) {
        let tokenIndex = 0;
        for (let i = 0; i < field.length && tokenIndex < token.length; i += 1) {
          if (field[i] === token[tokenIndex]) tokenIndex += 1;
        }
        if (tokenIndex === token.length) best = Math.max(best, 8 + fieldWeight);
      }
    });
    return best;
  });

  if (tokenScores.some((score) => score === 0)) return 0;

  const title = normalizedFields[0] || '';
  const phraseBonus = title === normalizedQuery ? 55
    : title.startsWith(normalizedQuery) ? 35
    : title.includes(normalizedQuery) ? 20
    : 0;
  return Math.round(tokenScores.reduce((sum, score) => sum + score, 0) / tokens.length + phraseBonus);
}
