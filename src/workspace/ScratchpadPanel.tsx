import React, { useEffect, useRef, useState } from 'react';
import { Calculator, Check, Copy, History, RotateCcw, Trash2 } from 'lucide-react';
import { copyToClipboard } from '../utils/clipboard';
import { evaluateSafeMath } from '../utils/safeMath';

export interface CalcEntry {
  id: string;
  expr: string;
  res: string;
  error: boolean;
  at: number;
}

export interface ScratchpadPanelProps {
  entries: CalcEntry[];
  onRecord: (entry: CalcEntry) => void;
  onClear: () => void;
}

const EXAMPLES: ReadonlyArray<string> = ['(45 * 12) + (180 / 4)', '150000 * 0.18', '1024 * 768'];

export const ScratchpadPanel: React.FC<ScratchpadPanelProps> = ({ entries, onRecord, onClear }) => {
  const [input, setInput] = useState('');
  const [error, setError] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const timer = useRef<number | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => () => {
    if (timer.current !== null) window.clearTimeout(timer.current);
  }, []);

  const evaluate = () => {
    const expr = input.trim();
    if (!expr) {
      setError('Type an expression to evaluate.');
      inputRef.current?.focus();
      return;
    }
    const outcome = evaluateSafeMath(expr);
    const now = Date.now();
    if (outcome.error || outcome.result === undefined) {
      onRecord({
        id: `calc-${now}-${Math.random().toString(36).slice(2, 6)}`,
        expr,
        res: outcome.error || 'Could not evaluate that expression.',
        error: true,
        at: now,
      });
      setError(outcome.error || 'Could not evaluate that expression.');
      return;
    }
    onRecord({
      id: `calc-${now}-${Math.random().toString(36).slice(2, 6)}`,
      expr,
      res: outcome.result.toLocaleString(),
      error: false,
      at: now,
    });
    setError('');
    setInput('');
  };

  const handleCopy = (entry: CalcEntry) => {
    copyToClipboard(entry.res);
    setCopiedId(entry.id);
    if (timer.current !== null) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setCopiedId(null), 1800);
  };

  return (
    <div className="w2-calc-layout">
      <form
        className="w2-card w2-stack w2-stack--tight"
        onSubmit={(event) => {
          event.preventDefault();
          evaluate();
        }}
        noValidate
        aria-label="Math scratchpad"
      >
        <div>
          <h2 className="w2-card-title">Scratchpad calculator</h2>
          <p className="w2-card-sub">Quick maths without leaving your workspace. Results are saved in your history below.</p>
        </div>
        <div className="w2-field">
          <label className="w2-label" htmlFor="w2-calc-input">Expression</label>
          <div className="w2-calc-row">
            <input
              ref={inputRef}
              id="w2-calc-input"
              type="text"
              inputMode="text"
              autoComplete="off"
              spellCheck={false}
              className="w2-input w2-input--mono"
              value={input}
              onChange={(event) => {
                setInput(event.target.value);
                if (error) setError('');
              }}
              placeholder="e.g. (45 * 12) + (180 / 4)"
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? 'w2-calc-error' : undefined}
            />
            <button type="submit" className="w2-btn w2-btn--primary">
              <Calculator className="w2-ico" aria-hidden="true" /> Evaluate
            </button>
          </div>
        </div>
        {error && (
          <p className="w2-error" id="w2-calc-error" role="alert">{error}</p>
        )}
        <div className="w2-chips">
          <span className="w2-muted-note">Try:</span>
          {EXAMPLES.map((example) => (
            <button
              key={example}
              type="button"
              className="w2-chip w2-chip--mono"
              onClick={() => {
                setInput(example);
                setError('');
                inputRef.current?.focus();
              }}
            >
              {example}
            </button>
          ))}
        </div>
      </form>

      <section className="w2-card w2-stack w2-stack--tight" aria-label="Calculation history">
        <div className="w2-card-head">
          <div>
            <h2 className="w2-card-title">History <span className="w2-count">{entries.length}</span></h2>
            <p className="w2-card-sub">Your last 10 calculations on this device.</p>
          </div>
          {entries.length > 0 && (
            <button type="button" className="w2-btn w2-btn--ghost w2-btn--sm w2-btn--danger-text" onClick={onClear}>
              <Trash2 className="w2-ico" aria-hidden="true" /> Clear history
            </button>
          )}
        </div>
        {entries.length === 0 ? (
          <div className="w2-empty w2-empty--inline">
            <History className="w2-empty-ico" aria-hidden="true" />
            <p className="w2-empty-title">No calculations yet</p>
            <p className="w2-empty-text">Evaluate an expression above and it will be listed here.</p>
          </div>
        ) : (
          <ul className="w2-list-reset w2-calc-list">
            {entries.map((entry) => (
              <li key={entry.id} className={`w2-calc-item${entry.error ? ' is-error' : ''}`}>
                <span className="w2-calc-expr">{entry.expr}</span>
                <span className="w2-calc-res">{entry.error ? entry.res : `= ${entry.res}`}</span>
                <span className="w2-calc-actions">
                  <button
                    type="button"
                    className="w2-iconbtn w2-iconbtn--sm"
                    onClick={() => {
                      setInput(entry.expr);
                      setError('');
                      inputRef.current?.focus();
                    }}
                    aria-label={`Use expression ${entry.expr} again`}
                    title="Reuse expression"
                  >
                    <RotateCcw className="w2-ico" aria-hidden="true" />
                  </button>
                  {!entry.error && (
                    <button
                      type="button"
                      className="w2-iconbtn w2-iconbtn--sm"
                      onClick={() => handleCopy(entry)}
                      aria-label={`Copy result ${entry.res}`}
                      title="Copy result"
                    >
                      {copiedId === entry.id ? <Check className="w2-ico" aria-hidden="true" /> : <Copy className="w2-ico" aria-hidden="true" />}
                    </button>
                  )}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
};
