export interface PlaygroundDocumentInput {
  html: string;
  css: string;
  js: string;
  /** Add the console/storage bridge used by the in-app sandboxed preview. */
  includeBridge?: boolean;
}

const escapeScriptClose = (code: string): string => code.replace(/<\/script/gi, '<\\/script');

/**
 * Runs at the top of the sandboxed preview document. It forwards console output
 * and runtime errors to the host frame, and provides an in-memory storage
 * fallback because localStorage/sessionStorage throw in opaque-origin sandboxes.
 */
export const PLAYGROUND_BRIDGE_SCRIPT = `(function () {
  'use strict';
  var stringify = function (value) {
    if (typeof value === 'string') return value;
    if (value instanceof Error) return value.name + ': ' + value.message;
    if (typeof value === 'undefined') return 'undefined';
    if (typeof value === 'function') return '[Function ' + (value.name || 'anonymous') + ']';
    try {
      var json = JSON.stringify(value);
      return json === undefined ? String(value) : json;
    } catch (error) {
      return String(value);
    }
  };
  var send = function (level, args) {
    try {
      window.parent.postMessage({
        type: 'NOVA_CONSOLE',
        level: level,
        text: Array.prototype.map.call(args, stringify).join(' ')
      }, '*');
    } catch (error) {}
  };
  ['log', 'info', 'warn', 'error', 'debug'].forEach(function (level) {
    var original = typeof console[level] === 'function' ? console[level].bind(console) : function () {};
    console[level] = function () {
      original.apply(null, arguments);
      send(level === 'info' || level === 'debug' ? 'log' : level, arguments);
    };
  });
  window.addEventListener('error', function (event) {
    if (event && event.message) {
      send('error', [event.message + (event.lineno ? ' (line ' + event.lineno + ')' : '')]);
    }
  });
  window.addEventListener('unhandledrejection', function (event) {
    send('error', ['Unhandled promise rejection: ' + stringify(event.reason)]);
  });
  var createMemoryStorage = function () {
    var data = Object.create(null);
    var storage = {
      getItem: function (key) {
        key = String(key);
        return Object.prototype.hasOwnProperty.call(data, key) ? data[key] : null;
      },
      setItem: function (key, value) { data[String(key)] = String(value); },
      removeItem: function (key) { delete data[String(key)]; },
      clear: function () { data = Object.create(null); },
      key: function (index) {
        var keys = Object.keys(data);
        return index >= 0 && index < keys.length ? keys[index] : null;
      }
    };
    Object.defineProperty(storage, 'length', {
      enumerable: false,
      get: function () { return Object.keys(data).length; }
    });
    return storage;
  };
  var installStorage = function (name) {
    var available = false;
    try {
      var probe = window[name];
      void probe.length;
      available = true;
    } catch (error) {}
    if (!available) {
      var store = createMemoryStorage();
      try {
        Object.defineProperty(window, name, {
          configurable: true,
          get: function () { return store; }
        });
      } catch (error) {}
    }
  };
  installStorage('localStorage');
  installStorage('sessionStorage');
})();`;

interface OpenTag {
  attrs: string;
  start: number;
  end: number;
}

interface ClosingTag {
  start: number;
  end: number;
}

const isCompleteDocument = (source: string): boolean =>
  /<!doctype\s+html|<html[\s>]|<head[\s>]|<body[\s>]/i.test(source);

// Finds an opening tag while skipping `>` characters inside quoted attribute values.
function findOpenTag(source: string, tagName: string): OpenTag | null {
  const pattern = new RegExp(`<\\s*${tagName}\\b`, 'ig');
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(source))) {
    let index = pattern.lastIndex;
    let quote = '';
    while (index < source.length) {
      const char = source[index];
      if (quote) {
        if (char === quote) quote = '';
      } else if (char === '"' || char === "'") {
        quote = char;
      } else if (char === '>') {
        return { attrs: source.slice(pattern.lastIndex, index).trim(), start: match.index, end: index + 1 };
      }
      index += 1;
    }
  }
  return null;
}

function findClosingTag(source: string, tagName: string, from = 0): ClosingTag | null {
  const pattern = new RegExp(`<\\/\\s*${tagName}\\s*>`, 'ig');
  pattern.lastIndex = from;
  const match = pattern.exec(source);
  return match ? { start: match.index, end: match.index + match[0].length } : null;
}

function findLastClosingTag(source: string, tagName: string, from = 0): ClosingTag | null {
  const pattern = new RegExp(`<\\/\\s*${tagName}\\s*>`, 'ig');
  let last: ClosingTag | null = null;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(source))) {
    if (match.index >= from) last = { start: match.index, end: match.index + match[0].length };
  }
  return last;
}

const withoutHtmlClose = (text: string): string => text.replace(/\s*<\/\s*html\s*>\s*$/i, '');

/**
 * Builds a complete HTML document from the playground editors without using
 * innerHTML or DOMParser (both are Trusted Types sinks under the production
 * CSP). A complete pasted HTML document keeps its <html>/<head>/<body>
 * attributes and head contents; CSS and JS tabs are appended on top.
 */
export function buildPlaygroundDocument({ html, css, js, includeBridge = true }: PlaygroundDocumentInput): string {
  const bridgeTag = includeBridge ? `<script>${PLAYGROUND_BRIDGE_SCRIPT}</script>\n` : '';
  const styleTag = css.trim() ? `<style>\n${css}\n</style>\n` : '';
  const scriptTag = js.trim() ? `<script>\n${escapeScriptClose(js)}\n</script>\n` : '';
  const source = html || '';

  if (isCompleteDocument(source)) {
    const htmlOpen = findOpenTag(source, 'html');
    const headOpen = findOpenTag(source, 'head');
    const headClose = headOpen ? findClosingTag(source, 'head', headOpen.end) : null;
    const bodyOpen = findOpenTag(source, 'body');
    const headContent = headOpen && headClose ? source.slice(headOpen.end, headClose.start) : '';
    let bodyContent = '';
    if (bodyOpen) {
      const bodyClose = findLastClosingTag(source, 'body', bodyOpen.end);
      bodyContent = bodyClose
        ? source.slice(bodyOpen.end, bodyClose.start)
        : withoutHtmlClose(source.slice(bodyOpen.end));
    } else if (headClose) {
      bodyContent = withoutHtmlClose(source.slice(headClose.end));
    } else if (htmlOpen) {
      bodyContent = withoutHtmlClose(source.slice(htmlOpen.end));
    } else {
      bodyContent = withoutHtmlClose(source.replace(/^\s*<!doctype[^>]*>/i, ''));
    }
    const htmlAttributes = htmlOpen?.attrs ? ` ${htmlOpen.attrs}` : '';
    const bodyAttributes = bodyOpen?.attrs ? ` ${bodyOpen.attrs}` : '';
    return `<!doctype html>\n<html${htmlAttributes}>\n<head>\n<meta charset="utf-8">\n${bridgeTag}${headContent}\n${styleTag}</head>\n<body${bodyAttributes}>\n${bodyContent}\n${scriptTag}</body>\n</html>`;
  }

  return `<!doctype html>\n<html>\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n${bridgeTag}${styleTag}</head>\n<body>\n${source}\n${scriptTag}</body>\n</html>`;
}
