import React, { useState, useEffect, useRef } from 'react';
import QRCode from 'qrcode';
import {
  QrCode, Link, Link2, Globe, Tag, Bot, FileCode, Server,
  Cpu, Eye, Check, Copy, Download, RefreshCw, Sparkles, ExternalLink
} from 'lucide-react';
import { copyToClipboard } from '../utils/clipboard';
import { buildRobotsTxt, contrastRatio as getContrastRatio, escapeHtmlAttribute, normalizeHexColor } from '../utils/toolValidation';

interface WebProps {
  toolSlug: string;
}

export const WebTools: React.FC<WebProps> = ({ toolSlug }) => {
  // QR Code states
  const [qrContent, setQrContent] = useState<string>('https://nova-tools-dun.vercel.app');
  const [qrSize, setQrSize] = useState<number>(300);
  const [qrDarkColor, setQrDarkColor] = useState<string>('#0f172a');
  const [qrLightColor, setQrLightColor] = useState<string>('#ffffff');
  const [qrEcc, setQrEcc] = useState<'L' | 'M' | 'Q' | 'H'>('M');
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [qrSvg, setQrSvg] = useState<string>('');
  const [qrError, setQrError] = useState<string>('');
  const [copied, setCopied] = useState<boolean>(false);

  // URL Parser & Cleaner
  const [urlInput, setUrlInput] = useState<string>(
    'https://example.com/shop/products?id=492&utm_source=newsletter&utm_medium=email&utm_campaign=spring_sale&ref=promo#reviews'
  );

  // Meta Tags Builder
  const [metaTitle, setMetaTitle] = useState<string>('NOVA TOOLS — Production-Ready Toolbox');
  const [metaDesc, setMetaDesc] = useState<string>('Fast, private browser-based utilities for everyday productivity.');
  const [metaUrl, setMetaUrl] = useState<string>('https://nova-tools-dun.vercel.app');
  const [metaImage, setMetaImage] = useState<string>('https://nova-tools-dun.vercel.app/og-image.png');

  // Robots.txt states
  const [robotAgent, setRobotAgent] = useState<string>('*');
  const [robotDisallow, setRobotDisallow] = useState<string>('/admin/\n/api/\n/private/');
  const [robotSitemap, setRobotSitemap] = useState<string>('https://nova-tools-dun.vercel.app/sitemap.xml');

  // Contrast Checker states
  const [fgColor, setFgColor] = useState<string>('#ffffff');
  const [bgColor, setBgColor] = useState<string>('#0f172a');

  // Generate QR Code (PNG + SVG)
  useEffect(() => {
    let cancelled = false;
    const fail = () => {
      if (cancelled) return;
      setQrDataUrl('');
      setQrSvg('');
      setQrError('This content is too long for a QR code, or the selected colours are not valid. Try shorter text.');
    };
    if (toolSlug === 'qr-generator' && qrContent) {
      const opts = {
        width: qrSize,
        margin: 2,
        errorCorrectionLevel: qrEcc,
        color: { dark: qrDarkColor, light: qrLightColor },
      };
      setQrError('');
      QRCode.toDataURL(qrContent, opts)
        .then((url) => { if (!cancelled) { setQrDataUrl(url); setQrError(''); } })
        .catch(fail);
      QRCode.toString(qrContent, { ...opts, type: 'svg' })
        .then((svgStr) => { if (!cancelled) setQrSvg(svgStr); })
        .catch(() => {});
    } else if (toolSlug === 'qr-generator' && !qrContent) {
      setQrDataUrl('');
      setQrSvg('');
      setQrError('');
    }
    return () => { cancelled = true; };
  }, [qrContent, qrSize, qrDarkColor, qrLightColor, qrEcc, toolSlug]);

  // URL Parser logic
  const parsedUrl = React.useMemo(() => {
    try {
      const u = new URL(urlInput);
      const params: { key: string; value: string }[] = [];
      u.searchParams.forEach((val, key) => params.push({ key, value: val }));
      return {
        protocol: u.protocol,
        hostname: u.hostname,
        port: u.port || '(default)',
        pathname: u.pathname,
        search: u.search,
        hash: u.hash || '(none)',
        params,
        error: null,
      };
    } catch {
      return { error: 'Invalid URL format. Please include protocol (e.g., https://).' };
    }
  }, [urlInput]);

  // Clean URL (strip UTM & tracking)
  const cleanedUrl = React.useMemo(() => {
    try {
      const u = new URL(urlInput);
      const trackingKeys = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content', 'fbclid', 'gclid', 'ref'];
      trackingKeys.forEach((k) => u.searchParams.delete(k));
      return u.toString();
    } catch {
      return urlInput;
    }
  }, [urlInput]);

  // Meta Tag HTML Snippet (all values are escaped for attribute and title text use)
  const esc = escapeHtmlAttribute;
  const metaHtml = `<!-- Primary Meta Tags -->
<title>${esc(metaTitle)}</title>
<meta name="title" content="${esc(metaTitle)}" />
<meta name="description" content="${esc(metaDesc)}" />

<!-- Open Graph / Facebook -->
<meta property="og:type" content="website" />
<meta property="og:url" content="${esc(metaUrl)}" />
<meta property="og:title" content="${esc(metaTitle)}" />
<meta property="og:description" content="${esc(metaDesc)}" />
<meta property="og:image" content="${esc(metaImage)}" />

<!-- Twitter -->
<meta property="twitter:card" content="summary_large_image" />
<meta property="twitter:url" content="${esc(metaUrl)}" />
<meta property="twitter:title" content="${esc(metaTitle)}" />
<meta property="twitter:description" content="${esc(metaDesc)}" />
<meta property="twitter:image" content="${esc(metaImage)}" />`;

  // Robots.txt generated content
  const robotsTxt = buildRobotsTxt(robotAgent, robotDisallow, robotSitemap);

  // WCAG Contrast Calculation (accepts 3-digit and 6-digit hex values)
  const fgHex = normalizeHexColor(fgColor);
  const bgHex = normalizeHexColor(bgColor);
  const contrastRatio = React.useMemo(() => getContrastRatio(fgColor, bgColor), [fgColor, bgColor]);
  const passAaNormal = contrastRatio !== null && contrastRatio >= 4.5;
  const passAaLarge = contrastRatio !== null && contrastRatio >= 3.0;
  const passAaaNormal = contrastRatio !== null && contrastRatio >= 7.0;
  const passAaaLarge = contrastRatio !== null && contrastRatio >= 4.5;

  const handleCopy = (text: string) => {
    copyToClipboard(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="space-y-6">
      {/* QR Code Generator Studio */}
      {toolSlug === 'qr-generator' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-start">
          <div className="p-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/40 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label htmlFor="qr-content" className="text-xs font-bold uppercase tracking-wider text-slate-400">
                QR Content (URL, Text, Wi-Fi)
              </label>
              <div className="flex flex-wrap gap-1.5">
                {[
                  { label: 'URL', val: 'https://nova-tools-dun.vercel.app' },
                  { label: 'Wi-Fi', val: 'WIFI:T:WPA;S:MyNetwork;P:MyPassword;;' },
                  { label: 'Email', val: 'mailto:hello@example.com?subject=Hello' },
                ].map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => setQrContent(preset.val)}
                    className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 hover:bg-teal-500/15 hover:text-teal-600 dark:hover:text-teal-400 text-[10px] font-bold text-slate-600 dark:text-slate-300 transition-colors"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>

            <textarea
              id="qr-content"
              aria-label="QR code content"
              value={qrContent}
              onChange={(e) => setQrContent(e.target.value)}
              placeholder="https://..."
              className="w-full h-28 p-3 text-xs font-mono rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white"
            />

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="qr-foreground" className="text-[11px] text-slate-400 block mb-1">Foreground</label>
                <div className="flex items-center gap-2">
                  <input
                    id="qr-foreground"
                    aria-label="QR foreground color"
                    type="color"
                    value={qrDarkColor}
                    onChange={(e) => setQrDarkColor(e.target.value)}
                    className="w-9 h-9 rounded-lg cursor-pointer"
                  />
                  <span className="text-xs font-mono uppercase text-slate-600 dark:text-slate-300">{qrDarkColor}</span>
                </div>
              </div>
              <div>
                <label htmlFor="qr-background" className="text-[11px] text-slate-400 block mb-1">Background</label>
                <div className="flex items-center gap-2">
                  <input
                    id="qr-background"
                    aria-label="QR background color"
                    type="color"
                    value={qrLightColor}
                    onChange={(e) => setQrLightColor(e.target.value)}
                    className="w-9 h-9 rounded-lg cursor-pointer"
                  />
                  <span className="text-xs font-mono uppercase text-slate-600 dark:text-slate-300">{qrLightColor}</span>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <div>
                <label htmlFor="qr-size" className="text-xs text-slate-400 block mb-1 font-mono tabular-nums">Pixel Size: {qrSize}px</label>
                <input
                  id="qr-size"
                  aria-label={`QR code size: ${qrSize} pixels`}
                  type="range"
                  min="150"
                  max="600"
                  step="50"
                  value={qrSize}
                  onChange={(e) => setQrSize(Number(e.target.value))}
                  className="w-full accent-teal-500"
                />
              </div>
              <div>
                <label className="text-xs text-slate-400 block mb-1">Error Correction</label>
                <div className="grid grid-cols-4 gap-1">
                  {(['L', 'M', 'Q', 'H'] as const).map((lvl) => (
                    <button
                      key={lvl}
                      type="button"
                      aria-pressed={qrEcc === lvl}
                      aria-label={`Error correction level ${lvl}`}
                      onClick={() => setQrEcc(lvl)}
                      className={`py-1.5 rounded-lg text-xs font-mono font-bold transition-colors ${
                        qrEcc === lvl
                          ? 'bg-teal-600 text-white'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {lvl}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          <div className="p-8 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/40 flex flex-col items-center justify-center space-y-4 shadow-sm min-h-[320px]" role="region" aria-label="QR code preview">
            {qrDataUrl && !qrError ? (
              <>
                <img
                  src={qrDataUrl}
                  alt="Generated QR Code"
                  className="w-56 h-56 rounded-xl border border-slate-200 dark:border-slate-800 shadow-md p-2"
                  style={{ backgroundColor: qrLightColor }}
                />
                <div className="flex flex-wrap items-center justify-center gap-2">
                  <a
                    href={qrDataUrl}
                    download="nova-qrcode.png"
                    className="px-4 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-500 text-white font-semibold text-xs flex items-center gap-2 shadow-sm transition-colors whitespace-nowrap"
                  >
                    <Download className="w-4 h-4" /> PNG
                  </a>
                  {qrSvg && (
                    <button
                      type="button"
                      onClick={() => {
                        const blob = new Blob([qrSvg], { type: 'image/svg+xml;charset=utf-8' });
                        const url = URL.createObjectURL(blob);
                        const a = document.createElement('a');
                        a.href = url;
                        a.download = 'nova-qrcode.svg';
                        a.click();
                        URL.revokeObjectURL(url);
                      }}
                      className="px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:border-teal-500 text-slate-700 dark:text-slate-200 font-semibold text-xs flex items-center gap-2 shadow-sm transition-colors whitespace-nowrap"
                    >
                      <Download className="w-4 h-4" /> SVG Vector
                    </button>
                  )}
                </div>
              </>
            ) : (
              <span role="status" className="text-xs text-slate-400">{qrError || 'Enter text to generate QR code...'}</span>
            )}
          </div>
        </div>
      )}

      {/* URL Parser & Formatter */}
      {(toolSlug === 'url-parser' || toolSlug === 'url-shortener-ui') && (
        <div className="p-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/40 space-y-6">
          <div>
            <label htmlFor="url-parser-input" className="text-xs font-bold uppercase tracking-wider text-slate-400 block mb-1">
              Enter Full URL
            </label>
            <input
              id="url-parser-input"
              aria-label="Full URL"
              type="text"
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              className="w-full px-4 py-2.5 text-xs font-mono rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white"
            />
          </div>

          {toolSlug === 'url-shortener-ui' && (
            <div className="p-4 rounded-xl bg-teal-500/10 border border-teal-500/20 space-y-2">
              <span className="text-xs font-semibold text-teal-600 dark:text-teal-400 block">
                Cleaned URL (Tracking & Marketing Tags Removed)
              </span>
              <div className="flex items-center justify-between gap-3 p-3 rounded-lg bg-white dark:bg-slate-900 border border-teal-500/30 text-xs font-mono text-slate-800 dark:text-slate-200 break-all">
                <span>{cleanedUrl}</span>
                <button
                  onClick={() => handleCopy(cleanedUrl)}
                  className="px-3 py-1 rounded bg-teal-600 hover:bg-teal-500 text-white text-xs font-sans shrink-0 font-medium"
                >
                  {copied ? 'Copied' : 'Copy'}
                </button>
              </div>
            </div>
          )}

          {!parsedUrl.error ? (
            <div className="space-y-4">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-400 block">
                Deconstructed Components
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs font-mono">
                <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
                  <span className="text-[10px] font-sans text-slate-400 block">Protocol</span>
                  <span className="font-bold text-slate-900 dark:text-white">{parsedUrl.protocol}</span>
                </div>
                <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
                  <span className="text-[10px] font-sans text-slate-400 block">Hostname</span>
                  <span className="font-bold text-teal-500">{parsedUrl.hostname}</span>
                </div>
                <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
                  <span className="text-[10px] font-sans text-slate-400 block">Pathname</span>
                  <span className="font-bold text-slate-900 dark:text-white">{parsedUrl.pathname}</span>
                </div>
                <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
                  <span className="text-[10px] font-sans text-slate-400 block">Port</span>
                  <span className="font-bold text-slate-900 dark:text-white">{parsedUrl.port}</span>
                </div>
              </div>

              {parsedUrl.params && parsedUrl.params.length > 0 && (
                <div className="pt-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-400 block mb-2">
                    Query String Parameters ({parsedUrl.params.length})
                  </span>
                  <div className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
                    <table className="w-full text-xs text-left font-mono">
                      <thead className="bg-slate-50 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-800 text-slate-500 font-sans">
                        <tr>
                          <th className="p-2.5">Key</th>
                          <th className="p-2.5">Value</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {parsedUrl.params.map((p, i) => (
                          <tr key={i} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40">
                            <td className="p-2.5 text-teal-500 font-semibold">{p.key}</td>
                            <td className="p-2.5 text-slate-700 dark:text-slate-300 break-all">{p.value}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div role="alert" className="p-3 rounded-lg bg-rose-500/10 text-rose-500 text-xs">{parsedUrl.error}</div>
          )}
        </div>
      )}

      {/* Meta Tag Generator */}
      {toolSlug === 'meta-tag-generator' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="p-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/40 space-y-4">
            <div>
              <label htmlFor="meta-title" className="text-xs text-slate-400 block mb-1">
                Page Title <span className={metaTitle.length > 60 ? 'text-amber-500' : ''}>({metaTitle.length}/60)</span>
              </label>
              <input
                id="meta-title"
                aria-label="Page title"
                type="text"
                value={metaTitle}
                onChange={(e) => setMetaTitle(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900"
              />
            </div>
            <div>
              <label htmlFor="meta-description" className="text-xs text-slate-400 block mb-1">
                Description <span className={metaDesc.length > 160 ? 'text-amber-500' : ''}>({metaDesc.length}/160 recommended)</span>
              </label>
              <textarea
                id="meta-description"
                aria-label="Page description"
                value={metaDesc}
                onChange={(e) => setMetaDesc(e.target.value)}
                className="w-full h-20 px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900"
              />
            </div>
            <div>
              <label htmlFor="meta-url" className="text-xs text-slate-400 block mb-1">Canonical URL</label>
              <input
                id="meta-url"
                aria-label="Canonical URL"
                type="text"
                value={metaUrl}
                onChange={(e) => setMetaUrl(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900"
              />
            </div>
            <div>
              <label htmlFor="meta-image" className="text-xs text-slate-400 block mb-1">OpenGraph Image URL</label>
              <input
                id="meta-image"
                aria-label="OpenGraph image URL"
                type="text"
                value={metaImage}
                onChange={(e) => setMetaImage(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900"
              />
            </div>
          </div>

          <div className="p-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/40 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-400">Generated HTML</span>
              <button
                type="button"
                onClick={() => handleCopy(metaHtml)}
                className="text-xs flex items-center gap-1.5 text-teal-500 hover:underline font-medium"
              >
                {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                {copied ? 'Copied' : 'Copy HTML'}
              </button>
            </div>
            <textarea
              readOnly
              data-action="output"
              aria-label="Generated meta tags HTML"
              value={metaHtml}
              className="w-full h-72 p-3 font-mono text-xs rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 text-slate-800 dark:text-slate-200"
            />
          </div>
        </div>
      )}

      {/* Contrast Checker */}
      {toolSlug === 'hex-color-tools' && (
        <div className="p-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/40 space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="text-xs text-slate-400 block mb-1">Text Color (Hex)</label>
              <div className="flex gap-2">
                <input
                  type="color"
                  value={fgHex ?? '#000000'}
                  onChange={(e) => setFgColor(e.target.value)}
                  className="w-10 h-10 rounded cursor-pointer"
                />
                <input
                  type="text"
                  value={fgColor}
                  onChange={(e) => setFgColor(e.target.value)}
                  className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 uppercase"
                />
              </div>
            </div>
            <div>
              <label className="text-xs text-slate-400 block mb-1">Background Color (Hex)</label>
              <div className="flex gap-2">
                <input
                  type="color"
                  value={bgHex ?? '#000000'}
                  onChange={(e) => setBgColor(e.target.value)}
                  className="w-10 h-10 rounded cursor-pointer"
                />
                <input
                  type="text"
                  value={bgColor}
                  onChange={(e) => setBgColor(e.target.value)}
                  className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 uppercase"
                />
              </div>
            </div>
          </div>

          {contrastRatio === null && (
            <p role="alert" className="p-3 rounded-xl border border-rose-500/30 bg-rose-500/10 text-xs text-rose-600 dark:text-rose-300">
              Enter a 3-digit or 6-digit hex colour, such as #fff or #1a2b3c.
            </p>
          )}

          <div
            role="img"
            aria-label={`Contrast preview with ratio ${contrastRatio === null ? 'unavailable' : contrastRatio + ' to 1'}`}
            className="p-8 rounded-2xl border shadow-inner flex flex-col items-center justify-center text-center space-y-2"
            style={fgHex && bgHex ? { backgroundColor: bgHex, color: fgHex, borderColor: 'rgba(255,255,255,0.1)' } : { borderColor: 'rgba(148,163,184,0.3)' }}
          >
            <h3 className="text-2xl font-bold">Contrast Ratio: {contrastRatio === null ? '—' : contrastRatio} : 1</h3>
            <p className="text-sm max-w-md">
              The quick brown fox jumps over the lazy dog. Previewing live text rendering under selected colors.
            </p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center text-xs font-bold">
            <div
              className={`p-3 rounded-xl border ${
                passAaNormal
                  ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-500'
                  : 'bg-rose-500/10 border-rose-500/20 text-rose-500'
              }`}
            >
              WCAG AA Normal ({passAaNormal ? 'PASS' : 'FAIL'})
            </div>
            <div
              className={`p-3 rounded-xl border ${
                passAaLarge
                  ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-500'
                  : 'bg-rose-500/10 border-rose-500/20 text-rose-500'
              }`}
            >
              WCAG AA Large ({passAaLarge ? 'PASS' : 'FAIL'})
            </div>
            <div
              className={`p-3 rounded-xl border ${
                passAaaNormal
                  ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-500'
                  : 'bg-rose-500/10 border-rose-500/20 text-rose-500'
              }`}
            >
              WCAG AAA Normal ({passAaaNormal ? 'PASS' : 'FAIL'})
            </div>
            <div
              className={`p-3 rounded-xl border ${
                passAaaLarge
                  ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-500'
                  : 'bg-rose-500/10 border-rose-500/20 text-rose-500'
              }`}
            >
              WCAG AAA Large ({passAaaLarge ? 'PASS' : 'FAIL'})
            </div>
          </div>
        </div>
      )}

      {/* Robots.txt Generator */}
      {toolSlug === 'robots-txt-generator' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="p-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/40 space-y-4">
            <div>
              <label htmlFor="robots-agent" className="text-xs text-slate-400 block mb-1">User Agent</label>
              <input
                id="robots-agent"
                aria-label="Robots user agent"
                type="text"
                value={robotAgent}
                onChange={(e) => setRobotAgent(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900"
              />
            </div>
            <div>
              <label htmlFor="robots-disallow" className="text-xs text-slate-400 block mb-1">Disallowed Paths (one per line)</label>
              <textarea
                id="robots-disallow"
                aria-label="Disallowed paths, one per line"
                value={robotDisallow}
                onChange={(e) => setRobotDisallow(e.target.value)}
                className="w-full h-32 px-3 py-2 text-xs font-mono rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900"
              />
            </div>
            <div>
              <label htmlFor="robots-sitemap" className="text-xs text-slate-400 block mb-1">Sitemap URL</label>
              <input
                id="robots-sitemap"
                aria-label="Sitemap URL"
                type="text"
                value={robotSitemap}
                onChange={(e) => setRobotSitemap(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900"
              />
            </div>
          </div>

          <div className="p-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/40 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-400">robots.txt File</span>
              <button
                type="button"
                onClick={() => handleCopy(robotsTxt)}
                className="text-xs text-teal-500 hover:underline font-medium"
              >
                {copied ? 'Copied' : 'Copy'}
              </button>
            </div>
            <textarea
              readOnly
              data-action="output"
              aria-label="Generated robots.txt file"
              value={robotsTxt}
              className="w-full h-72 p-3 font-mono text-xs rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60"
            />
          </div>
        </div>
      )}
    </div>
  );
};
