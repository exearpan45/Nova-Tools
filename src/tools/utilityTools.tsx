import React, { useState, useMemo } from 'react';
import {
  ArrowLeftRight, Clock, Dice5, Shuffle, Binary, Hash, Check, Copy, RefreshCw
} from 'lucide-react';
import { copyToClipboard } from '../utils/clipboard';

interface UtilityProps {
  toolSlug: string;
}

// Unit conversion factors relative to base SI unit
const UNIT_CATEGORIES: Record<string, {
  name: string;
  baseUnit: string;
  units: Record<string, { name: string; toBase: number }>;
}> = {
  length: {
    name: 'Length',
    baseUnit: 'm',
    units: {
      km: { name: 'Kilometers (km)', toBase: 1000 },
      m: { name: 'Meters (m)', toBase: 1 },
      cm: { name: 'Centimeters (cm)', toBase: 0.01 },
      mm: { name: 'Millimeters (mm)', toBase: 0.001 },
      mi: { name: 'Miles (mi)', toBase: 1609.344 },
      yd: { name: 'Yards (yd)', toBase: 0.9144 },
      ft: { name: 'Feet (ft)', toBase: 0.3048 },
      in: { name: 'Inches (in)', toBase: 0.0254 }
    }
  },
  weight: {
    name: 'Weight & Mass',
    baseUnit: 'kg',
    units: {
      t: { name: 'Metric Tons (t)', toBase: 1000 },
      kg: { name: 'Kilograms (kg)', toBase: 1 },
      g: { name: 'Grams (g)', toBase: 0.001 },
      mg: { name: 'Milligrams (mg)', toBase: 0.000001 },
      lb: { name: 'Pounds (lb)', toBase: 0.45359237 },
      oz: { name: 'Ounces (oz)', toBase: 0.0283495231 }
    }
  },
  area: {
    name: 'Area',
    baseUnit: 'sqm',
    units: {
      sqkm: { name: 'Square Kilometers (km²)', toBase: 1000000 },
      sqm: { name: 'Square Meters (m²)', toBase: 1 },
      sqft: { name: 'Square Feet (ft²)', toBase: 0.092903 },
      sqmi: { name: 'Square Miles (mi²)', toBase: 2589988.11 },
      acre: { name: 'Acres', toBase: 4046.85642 },
      ha: { name: 'Hectares (ha)', toBase: 10000 }
    }
  },
  volume: {
    name: 'Volume',
    baseUnit: 'l',
    units: {
      cum: { name: 'Cubic Meters (m³)', toBase: 1000 },
      l: { name: 'Liters (L)', toBase: 1 },
      ml: { name: 'Milliliters (mL)', toBase: 0.001 },
      gal: { name: 'US Gallons (gal)', toBase: 3.78541 },
      qt: { name: 'US Quarts (qt)', toBase: 0.946353 },
      cup: { name: 'US Cups', toBase: 0.236588 },
      floz: { name: 'US Fluid Ounces (fl oz)', toBase: 0.0295735 }
    }
  },
  speed: {
    name: 'Speed',
    baseUnit: 'mps',
    units: {
      kmh: { name: 'Kilometers per hour (km/h)', toBase: 0.277778 },
      mph: { name: 'Miles per hour (mph)', toBase: 0.44704 },
      mps: { name: 'Meters per second (m/s)', toBase: 1 },
      knot: { name: 'Knots (kn)', toBase: 0.514444 }
    }
  }
};

export const UtilityTools: React.FC<UtilityProps> = ({ toolSlug }) => {
  const [copied, setCopied] = useState<boolean>(false);

  const handleCopy = (text: string) => {
    copyToClipboard(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  // ================= 1. UNIT CONVERTER STATES =================
  const [activeCategory, setActiveCategory] = useState<string>('length');
  const [unitFrom, setUnitFrom] = useState<string>('km');
  const [unitTo, setUnitTo] = useState<string>('mi');
  const [unitVal, setUnitVal] = useState<number>(10);

  const handleCategoryChange = (cat: string) => {
    setActiveCategory(cat);
    const unitKeys = Object.keys(UNIT_CATEGORIES[cat].units);
    setUnitFrom(unitKeys[0]);
    setUnitTo(unitKeys[1] || unitKeys[0]);
  };

  const handleSwapUnits = () => {
    setUnitFrom(unitTo);
    setUnitTo(unitFrom);
  };

  const convertedResult = useMemo(() => {
    const cat = UNIT_CATEGORIES[activeCategory];
    if (!cat) return 0;
    const fromInfo = cat.units[unitFrom];
    const toInfo = cat.units[unitTo];
    if (!fromInfo || !toInfo) return 0;
    const baseVal = unitVal * fromInfo.toBase;
    const out = baseVal / toInfo.toBase;
    return Math.round((out + Number.EPSILON) * 1e6) / 1e6;
  }, [activeCategory, unitFrom, unitTo, unitVal]);

  // ================= 2. TIME CONVERTER STATES =================
  const [timeSeconds, setTimeSeconds] = useState<number>(3600);

  const timeBreakdown = useMemo(() => {
    const s = timeSeconds;
    const ms = s * 1000;
    const min = parseFloat((s / 60).toFixed(4));
    const hours = parseFloat((s / 3600).toFixed(4));
    const days = parseFloat((s / 86400).toFixed(4));
    const weeks = parseFloat((s / 604800).toFixed(4));
    const months = parseFloat((s / 2629746).toFixed(4));
    const years = parseFloat((s / 31556952).toFixed(4));
    return { ms, s, min, hours, days, weeks, months, years };
  }, [timeSeconds]);

  // ================= 3. RANDOM NUMBER & CHOICE =================
  const [randMin, setRandMin] = useState<number>(1);
  const [randMax, setRandMax] = useState<number>(100);
  const [randCount, setRandCount] = useState<number>(5);
  const [randResults, setRandResults] = useState<number[]>([14, 42, 77, 89, 93]);
  const [randError, setRandError] = useState<string>('');

  const [choiceItems, setChoiceItems] = useState<string>(
    'Pizza\nSushi\nTacos\nBurger\nSalad\nThai Curry'
  );
  const [pickedChoice, setPickedChoice] = useState<string | null>(null);

  const handleGenerateRand = () => {
    if (!Number.isSafeInteger(randMin) || !Number.isSafeInteger(randMax)) {
      setRandError('Enter whole numbers for the minimum and maximum.');
      return;
    }
    const count = Math.min(50, Math.max(1, Number.isFinite(randCount) ? Math.trunc(randCount) : 1));
    const min = Math.min(randMin, randMax);
    const max = Math.max(randMin, randMax);
    if (max - min + 1 > Number.MAX_SAFE_INTEGER) {
      setRandError('This range is too large. Use a smaller minimum and maximum.');
      return;
    }
    const list: number[] = [];
    for (let i = 0; i < count; i++) {
      list.push(Math.floor(Math.random() * (max - min + 1)) + min);
    }
    setRandResults(list);
    setRandError('');
  };

  const handlePickChoice = () => {
    const arr = choiceItems.split('\n').map((s) => s.trim()).filter(Boolean);
    if (!arr.length) return;
    setPickedChoice(arr[Math.floor(Math.random() * arr.length)]);
  };

  // Digital storage unit converter
  const [dataSize, setDataSize] = useState<string>('1024');
  const [dataUnit, setDataUnit] = useState<'B' | 'KB' | 'MB' | 'GB' | 'TB' | 'PB'>('KB');
  const [dataBase, setDataBase] = useState<1000 | 1024>(1024);
  const dataBytes = useMemo(() => {
    const value = Number(dataSize);
    if (!Number.isFinite(value) || value < 0) return null;
    const exponent = ['B', 'KB', 'MB', 'GB', 'TB', 'PB'].indexOf(dataUnit);
    return value * Math.pow(dataBase, exponent);
  }, [dataSize, dataUnit, dataBase]);
  const dataConversions = useMemo(() => {
    if (dataBytes === null) return [];
    return ['B', 'KB', 'MB', 'GB', 'TB', 'PB'].map((unit, exponent) => ({
      unit,
      value: dataBytes / Math.pow(dataBase, exponent),
    }));
  }, [dataBytes, dataBase]);

  // ================= 4. NUMBER BASE CONVERTER =================
  const [decInput, setDecInput] = useState<string>('255');
  const baseOutputs = useMemo(() => {
    const raw = decInput.trim();
    const empty = { error: '', bin: '', oct: '', hex: '' };
    if (!raw) return { ...empty, error: 'Enter a decimal whole number.' };
    if (!/^-?\d+$/.test(raw)) return { ...empty, error: 'Use digits 0-9 only. Add a minus sign for negative numbers.' };
    const n = Number(raw);
    if (!Number.isSafeInteger(n)) return { ...empty, error: 'This number is too large to convert exactly. Use a value up to 9,007,199,254,740,991.' };
    const sign = n < 0 ? '-' : '';
    const abs = Math.abs(n);
    return {
      error: '',
      bin: sign + abs.toString(2),
      oct: sign + abs.toString(8),
      hex: sign + abs.toString(16).toUpperCase(),
    };
  }, [decInput]);

  return (
    <div className="space-y-6">
      {/* 1. UNIT CONVERTER */}
      {(toolSlug === 'unit-converter' || toolSlug.includes('converter-student')) && (
        <div className="p-6 rounded-2xl border border-slate-200 dark:border-[rgba(170,190,255,0.15)] bg-white dark:bg-[#10182B] space-y-6">
          {/* Categories Tab Selector */}
          <div className="flex flex-wrap gap-2">
            {Object.entries(UNIT_CATEGORIES).map(([catKey, cat]) => (
              <button
                key={catKey}
                type="button"
                aria-pressed={activeCategory === catKey}
                onClick={() => handleCategoryChange(catKey)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                  activeCategory === catKey
                    ? 'bg-[#7657FF] text-white shadow-md'
                    : 'bg-slate-100 dark:bg-[#16213A] text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-[#1f2d4e]'
                }`}
              >
                {cat.name}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-5 gap-3 items-center">
            {/* Value & Source Unit */}
            <div className="md:col-span-2 space-y-1">
              <label htmlFor="unit-from-value" className="text-xs font-semibold text-slate-400 block">From Value</label>
              <input
                id="unit-from-value"
                aria-label="Value to convert"
                type="number"
                value={unitVal}
                onChange={(e) => setUnitVal(Number(e.target.value))}
                className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#16213A] text-slate-900 dark:text-white font-mono"
              />
              <select
                aria-label="Convert from unit"
                value={unitFrom}
                onChange={(e) => setUnitFrom(e.target.value)}
                className="w-full px-3 py-2 mt-1 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#16213A] text-slate-700 dark:text-slate-200 text-xs font-medium"
              >
                {Object.entries(UNIT_CATEGORIES[activeCategory]?.units || {}).map(([k, u]) => (
                  <option key={k} value={k}>{u.name}</option>
                ))}
              </select>
            </div>

            {/* Swap Button */}
            <div className="flex justify-center md:col-span-1 pt-2">
              <button
                type="button"
                onClick={handleSwapUnits}
                className="p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-[#16213A] text-slate-600 dark:text-slate-300 hover:text-[#00D9FF] hover:border-[#00D9FF]/40 transition-all cursor-pointer shadow-sm active:scale-95"
                title="Swap Units"
                aria-label="Swap from and to units"
              >
                <ArrowLeftRight className="w-4 h-4" />
              </button>
            </div>

            {/* Target Unit & Result */}
            <div className="md:col-span-2 space-y-1">
              <span className="text-xs font-semibold text-slate-400 block">Target Value</span>
              <div className="w-full px-4 py-2.5 rounded-xl border border-[#7657FF]/30 bg-[#7657FF]/10 text-[#00D9FF] font-mono font-bold text-lg truncate flex items-center justify-between" aria-live="polite">
                <span>{convertedResult}</span>
                <button
                  type="button"
                  onClick={() => handleCopy(String(convertedResult))}
                  className="p-1 hover:text-white transition-colors"
                  title="Copy result"
                  aria-label="Copy converted value"
                >
                  {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                </button>
              </div>
              <select
                aria-label="Convert to unit"
                value={unitTo}
                onChange={(e) => setUnitTo(e.target.value)}
                className="w-full px-3 py-2 mt-1 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#16213A] text-slate-700 dark:text-slate-200 text-xs font-medium"
              >
                {Object.entries(UNIT_CATEGORIES[activeCategory]?.units || {}).map(([k, u]) => (
                  <option key={k} value={k}>{u.name}</option>
                ))}
              </select>
            </div>
          </div>
        </div>
      )}

      {/* 2. TIME CONVERTER */}
      {toolSlug === 'time-converter' && (
        <div className="p-6 rounded-2xl border border-slate-200 dark:border-[rgba(170,190,255,0.15)] bg-white dark:bg-[#10182B] space-y-6">
          <div>
            <label htmlFor="time-seconds-input" className="text-xs font-semibold text-slate-400 block mb-1">
              Input Duration in Seconds
            </label>
            <input
              id="time-seconds-input"
              aria-label="Duration in seconds"
              type="number"
              value={timeSeconds}
              onChange={(e) => setTimeSeconds(Math.max(0, Number(e.target.value)))}
              className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#16213A] text-slate-900 dark:text-white font-mono text-lg"
            />
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3" aria-live="polite" aria-label="Converted time values">
            {[
              { label: 'Milliseconds', val: timeBreakdown.ms.toLocaleString(), unit: 'ms' },
              { label: 'Minutes', val: timeBreakdown.min, unit: 'min' },
              { label: 'Hours', val: timeBreakdown.hours, unit: 'hrs' },
              { label: 'Days', val: timeBreakdown.days, unit: 'days' },
              { label: 'Weeks', val: timeBreakdown.weeks, unit: 'wks' },
              { label: 'Months (avg)', val: timeBreakdown.months, unit: 'mo' },
              { label: 'Years', val: timeBreakdown.years, unit: 'yrs' },
              { label: 'Raw Seconds', val: timeBreakdown.s.toLocaleString(), unit: 'sec' },
            ].map((t) => (
              <button
                key={t.label}
                type="button"
                onClick={() => handleCopy(String(t.val))}
                className="p-3.5 rounded-xl text-left bg-slate-50 dark:bg-[#16213A] border border-slate-200 dark:border-slate-800 hover:border-[#00D9FF]/40 cursor-pointer transition-all group"
                title="Click to copy"
                aria-label={`Copy ${t.label}: ${t.val} ${t.unit}`}
              >
                <span className="text-[11px] text-slate-400 block">{t.label}</span>
                <span className="text-base font-bold font-mono text-slate-900 dark:text-white group-hover:text-[#00D9FF] truncate block">
                  {t.val} <span className="text-xs font-normal text-slate-400">{t.unit}</span>
                </span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* 3. RANDOM NUMBER GENERATOR */}
      {toolSlug === 'random-number' && (
        <div className="p-6 rounded-2xl border border-slate-200 dark:border-[rgba(170,190,255,0.15)] bg-white dark:bg-[#10182B] space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label htmlFor="random-min" className="text-xs font-semibold text-slate-400 block mb-1">Minimum</label>
              <input
                id="random-min"
                aria-label="Minimum random number"
                type="number"
                value={Number.isFinite(randMin) ? randMin : ''}
                onChange={(e) => setRandMin(e.target.value === '' ? Number.NaN : Number(e.target.value))}
                className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#16213A] text-slate-900 dark:text-white font-mono"
              />
            </div>
            <div>
              <label htmlFor="random-max" className="text-xs font-semibold text-slate-400 block mb-1">Maximum</label>
              <input
                id="random-max"
                aria-label="Maximum random number"
                type="number"
                value={Number.isFinite(randMax) ? randMax : ''}
                onChange={(e) => setRandMax(e.target.value === '' ? Number.NaN : Number(e.target.value))}
                className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#16213A] text-slate-900 dark:text-white font-mono"
              />
            </div>
            <div>
              <label htmlFor="random-count" className="text-xs font-semibold text-slate-400 block mb-1">Count</label>
              <input
                id="random-count"
                aria-label="How many random numbers"
                type="number"
                min="1"
                max="50"
                value={randCount}
                onChange={(e) => setRandCount(Math.min(50, Math.max(1, Math.trunc(Number(e.target.value) || 1))))}
                className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#16213A] text-slate-900 dark:text-white font-mono"
              />
            </div>
          </div>

          <button
            type="button"
            data-action="primary"
            onClick={handleGenerateRand}
            className="w-full py-3 rounded-xl bg-gradient-to-r from-[#7657FF] to-[#00D9FF] text-white font-semibold text-xs transition-all shadow-md active:scale-98 cursor-pointer flex items-center justify-center gap-2"
          >
            <RefreshCw className="w-4 h-4" />
            <span>Generate Random Numbers</span>
          </button>

          {randError && <p role="alert" className="text-xs font-medium text-rose-500">{randError}</p>}

          <div className="flex flex-wrap gap-2 pt-2" aria-live="polite" aria-label="Generated random numbers">
            {randResults.map((n, i) => (
              <span
                key={i}
                className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-[#16213A] text-slate-900 dark:text-[#00D9FF] border border-slate-200 dark:border-slate-700 font-mono font-bold text-lg"
              >
                {n}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* 4. RANDOM CHOICE PICKER */}
      {toolSlug === 'random-choice' && (
        <div className="p-6 rounded-2xl border border-slate-200 dark:border-[rgba(170,190,255,0.15)] bg-white dark:bg-[#10182B] space-y-6">
          <div>
            <label htmlFor="random-choice-values" className="text-xs font-semibold text-slate-400 block mb-1">
              Enter Choices (One per line)
            </label>
            <textarea
              id="random-choice-values"
              aria-label="Choices, one per line"
              rows={5}
              value={choiceItems}
              onChange={(e) => setChoiceItems(e.target.value)}
              className="w-full p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#16213A] text-slate-900 dark:text-white text-xs font-mono"
            />
          </div>

          <button
            type="button"
            data-action="primary"
            onClick={handlePickChoice}
            className="w-full py-3 rounded-xl bg-gradient-to-r from-[#7657FF] to-[#FF4FC8] text-white font-semibold text-xs shadow-md transition-all active:scale-98 cursor-pointer flex items-center justify-center gap-2"
          >
            <Shuffle className="w-4 h-4" />
            <span>Pick a Random Item</span>
          </button>

          {pickedChoice && (
            <div className="p-6 rounded-2xl bg-[#7657FF]/15 border border-[#7657FF]/30 text-center space-y-1 animate-result-in" role="status" aria-live="polite">
              <span className="text-xs font-semibold uppercase text-slate-400">Selected Choice:</span>
              <div className="text-3xl font-extrabold text-[#00D9FF] font-mono">{pickedChoice}</div>
            </div>
          )}
        </div>
      )}

      {/* DIGITAL STORAGE CONVERTER */}
      {toolSlug === 'data-converter' && (
        <div className="p-4 sm:p-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#10182B] space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="data-amount" className="block text-xs font-semibold text-slate-500 mb-1.5">Amount</label>
              <input id="data-amount" aria-label="Data amount" type="number" min="0" value={dataSize} onChange={(e) => setDataSize(e.target.value)} inputMode="decimal" className="w-full min-h-11 px-3 py-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white" />
            </div>
            <div>
              <label htmlFor="data-unit" className="block text-xs font-semibold text-slate-500 mb-1.5">Input unit</label>
              <select id="data-unit" aria-label="Data input unit" value={dataUnit} onChange={(e) => setDataUnit(e.target.value as typeof dataUnit)} className="w-full min-h-11 px-3 py-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white">
                {(['B', 'KB', 'MB', 'GB', 'TB', 'PB'] as const).map((unit) => <option key={unit} value={unit}>{unit}</option>)}
              </select>
            </div>
          </div>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Conversion base">
            <button type="button" aria-pressed={dataBase === 1000} onClick={() => setDataBase(1000)} className={`flex-1 min-h-11 rounded-xl px-3 py-2 text-sm font-semibold ${dataBase === 1000 ? 'bg-cyan-600 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'}`}>Decimal (1000)</button>
            <button type="button" aria-pressed={dataBase === 1024} onClick={() => setDataBase(1024)} className={`flex-1 min-h-11 rounded-xl px-3 py-2 text-sm font-semibold ${dataBase === 1024 ? 'bg-violet-600 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'}`}>Binary (1024)</button>
          </div>
          {dataBytes === null ? <p role="alert" className="text-sm text-rose-500">Enter a valid non-negative amount.</p> : (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3" aria-live="polite" aria-label="Converted data sizes">
              {dataConversions.map(({unit, value}) => (
                <button type="button" key={unit} onClick={() => handleCopy(Number(value.toPrecision(10)).toString())} className="min-w-0 text-left p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/70 hover:border-cyan-500/50 transition-colors">
                  <span className="block text-xs text-slate-500">{unit}</span>
                  <span className="block mt-1 font-mono text-sm font-bold text-slate-900 dark:text-white break-all">{Number(value.toPrecision(8)).toLocaleString('en-US', { maximumSignificantDigits: 8 })}</span>
                  <span className="block mt-1 text-[10px] text-cyan-600 dark:text-cyan-400">Tap to copy</span>
                </button>
              ))}
            </div>
          )}
          <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400">Decimal units use 1000-based steps. Binary units use 1024-based steps. This converter calculates locally in your browser.</p>
        </div>
      )}

      {/* 5. NUMBER BASE CONVERTER */}
      {toolSlug === 'number-base-converter' && (
        <div className="p-6 rounded-2xl border border-slate-200 dark:border-[rgba(170,190,255,0.15)] bg-white dark:bg-[#10182B] space-y-6">
          <div>
            <label htmlFor="base-decimal-input" className="text-xs font-semibold text-slate-400 block mb-1">Decimal Input (Base 10)</label>
            <input
              id="base-decimal-input"
              aria-label="Decimal number"
              type="number"
              value={decInput}
              onChange={(e) => setDecInput(e.target.value)}
              className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#16213A] text-slate-900 dark:text-white font-mono text-lg"
            />
          </div>

          {baseOutputs.error ? (
            <p role="alert" className="p-3 rounded-xl border border-rose-500/30 bg-rose-500/10 text-xs text-rose-600 dark:text-rose-300">{baseOutputs.error}</p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {([
                { label: 'Binary (Base 2)', value: baseOutputs.bin, color: 'text-[#00D9FF]' },
                { label: 'Octal (Base 8)', value: baseOutputs.oct, color: 'text-[#7657FF]' },
                { label: 'Hexadecimal (Base 16)', value: baseOutputs.hex, color: 'text-[#FF4FC8]' },
              ] as const).map((item) => (
                <div key={item.label} className="p-4 rounded-xl bg-slate-50 dark:bg-[#16213A] border border-slate-200 dark:border-slate-800 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-400 block">{item.label}</span>
                    <button
                      type="button"
                      onClick={() => handleCopy(item.value)}
                      className="p-1 rounded text-slate-400 hover:text-[#00D9FF]"
                      title={`Copy ${item.label}`}
                      aria-label={`Copy ${item.label}`}
                    >
                      {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                  <span className={`text-lg font-bold font-mono break-all ${item.color}`}>{item.value}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
