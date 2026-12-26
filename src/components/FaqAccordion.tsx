import React from 'react';
import type { FAQItem } from '../types';
import '../styles/faq-accordion.css';

interface FaqAccordionProps {
  items: FAQItem[];
  className?: string;
}

/**
 * Shared FAQ accordion built on native <details>/<summary> elements.
 * Native elements keep keyboard support (Enter/Space), screen-reader semantics
 * and browser find-in-page behaviour without extra ARIA state.
 */
export const FaqAccordion: React.FC<FaqAccordionProps> = ({ items, className = '' }) => {
  if (!items.length) return null;

  return (
    <div className={`nova-faq-list ${className}`.trim()}>
      {items.map((faq, index) => (
        <details key={`${faq.question}-${index}`} className="nova-faq-item">
          <summary className="nova-faq-summary">
            <span className="nova-faq-question">{faq.question}</span>
            <span className="nova-faq-indicator" aria-hidden="true">
              <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M5 7.5 10 12.5 15 7.5" />
              </svg>
            </span>
          </summary>
          <div className="nova-faq-content">
            <p className="nova-faq-answer">{faq.answer}</p>
          </div>
        </details>
      ))}
    </div>
  );
};

export default FaqAccordion;
