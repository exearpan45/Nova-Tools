export interface PlaygroundDocumentInput {
  html: string;
  css: string;
  js: string;
  /** Add the console/storage bridge used by the in-app sandboxed preview. */
  includeBridge?: boolean;
}

const escapeAttribute = (value: string): string =>
  value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');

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

function serializeAttributes(attributes: NamedNodeMap): string {
  let result = '';
  for (let index = 0; index < attributes.length; index += 1) {
    const attribute = attributes[index];
    result += ` ${attribute.name}="${escapeAttribute(attribute.value)}"`;
  }
  return result;
}

const isCompleteDocument = (source: string): boolean =>
  /<!doctype\s+html|<html[\s>]|<head[\s>]|<body[\s>]/i.test(source);

type TrustedHtmlFactory = (value: string) => string;
let trustedHtmlFactory: TrustedHtmlFactory | null | undefined;

/**
 * DOMParser.parseFromString is a Trusted Types sink under the production CSP.
 * Create (or reuse) an allowlisted pass-through policy so parsing is permitted.
 */
function getTrustedHtmlFactory(): TrustedHtmlFactory | null {
  if (trustedHtmlFactory !== undefined) return trustedHtmlFactory;
  if (typeof window === 'undefined') {
    trustedHtmlFactory = null;
    return null;
  }
  const win = window as unknown as {
    trustedTypes?: {
      createPolicy?: (name: string, rules: { createHTML: (value: string) => string }) => {
        createHTML: (value: string) => unknown;
      };
    };
    __novaTrustedTypes?: { createHTML: (value: string) => unknown };
  };
  const api = win.trustedTypes;
  if (!api || typeof api.createPolicy !== 'function') {
    trustedHtmlFactory = null;
    return null;
  }
  try {
    const policy = api.createPolicy('nova-playground', { createHTML: (value) => value });
    trustedHtmlFactory = (value) => policy.createHTML(value) as string;
  } catch {
    const existing = win.__novaTrustedTypes;
    trustedHtmlFactory = existing ? (value) => existing.createHTML(value) as string : null;
  }
  return trustedHtmlFactory;
}

/**
 * Builds a complete HTML document from the playground editors. A complete
 * pasted HTML document keeps its <html>/<head>/<body> attributes and head
 * contents; CSS and JS tabs are appended on top. Fragments are wrapped.
 * Uses DOMParser only (never innerHTML assignment) so it works with Trusted Types.
 */
export function buildPlaygroundDocument({ html, css, js, includeBridge = true }: PlaygroundDocumentInput): string {
  const bridgeTag = includeBridge ? `<script>${PLAYGROUND_BRIDGE_SCRIPT}</script>\n` : '';
  const styleTag = css.trim() ? `<style>\n${css}\n</style>\n` : '';
  const scriptTag = js.trim() ? `<script>\n${escapeScriptClose(js)}\n</script>\n` : '';
  const source = html || '';

  if (isCompleteDocument(source) && typeof DOMParser !== 'undefined') {
    const htmlFactory = getTrustedHtmlFactory();
    const parserInput = htmlFactory ? htmlFactory(source) : source;
    const parsed = new DOMParser().parseFromString(parserInput, 'text/html');
    const htmlAttributes = parsed.documentElement ? serializeAttributes(parsed.documentElement.attributes) : '';
    const bodyAttributes = parsed.body ? serializeAttributes(parsed.body.attributes) : '';
    const headContent = parsed.head ? parsed.head.innerHTML : '';
    const bodyContent = parsed.body ? parsed.body.innerHTML : '';
    return `<!doctype html>\n<html${htmlAttributes}>\n<head>\n<meta charset="utf-8">\n${bridgeTag}${headContent}\n${styleTag}</head>\n<body${bodyAttributes}>\n${bodyContent}\n${scriptTag}</body>\n</html>`;
  }

  return `<!doctype html>\n<html>\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n${bridgeTag}${styleTag}</head>\n<body>\n${source}\n${scriptTag}</body>\n</html>`;
}
