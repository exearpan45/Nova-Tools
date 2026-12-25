import React from 'react';

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Mark the words from a search query inside readable result text.
 * It renders React text nodes only, never raw HTML.
 */
export const SearchHighlight: React.FC<{ text: string; terms: string[] }> = ({ text, terms }) => {
  const cleanTerms = Array.from(new Set(
    terms
      .map((term) => term.trim())
      .filter((term) => term.length >= 2)
      .map((term) => term.toLowerCase()),
  ))
    .sort((a, b) => b.length - a.length)
    .slice(0, 12);

  if (!text || cleanTerms.length === 0) return <>{text}</>;

  const pattern = new RegExp(`(${cleanTerms.map(escapeRegExp).join('|')})`, 'gi');
  const parts = text.split(pattern);
  return (
    <>
      {parts.map((part, index) => {
        if (!part) return null;
        // split() with a capturing group puts matches in odd positions.
        return index % 2 === 1
          ? <mark key={`${part}-${index}`} className="nova-search-mark">{part}</mark>
          : <React.Fragment key={`${part}-${index}`}>{part}</React.Fragment>;
      })}
    </>
  );
};
