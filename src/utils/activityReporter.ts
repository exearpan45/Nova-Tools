const recentReports = new Map<string, number>();

const FEATURE_NAMES: Record<string, string> = {
  "/workspace": "NOVA Workspace",
  "/workflows": "NOVA Flow",
  "/developer-lab": "Developer Lab",
  "/design-studio": "Design Studio",
  "/qr-studio": "QR Studio",
  "/dashboard": "NOVA Dashboard",
  "/visual-finder": "Visual Finder",
  "/learning-hub": "Learning Hub",
  "/focus": "Focus tools",
  "/tools": "Tool catalogue",
};

function currentContext() {
  const path = window.location.pathname || "/";
  const toolMatch = path.match(/^\/tools\/([a-z0-9-]+)/i);
  if (toolMatch) {
    const slug = toolMatch[1].toLowerCase();
    return { kind: "tool_error" as const, slug, toolName: slug.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()) };
  }
  const route = Object.keys(FEATURE_NAMES).sort((a, b) => b.length - a.length).find((key) => path === key || path.startsWith(key + "/"));
  return { kind: "feature_error" as const, feature: route ? FEATURE_NAMES[route] : "NOVA website" };
}

export function reportNOVAClientIssue(error?: unknown) {
  if (typeof window === "undefined") return;
  const context = currentContext();
  const errorName = error instanceof Error ? error.name : "UnknownError";
  const key = [context.kind, "slug" in context ? context.slug : context.feature, errorName].join(":");
  const now = Date.now();
  if (now - (recentReports.get(key) || 0) < 60_000) return;
  recentReports.set(key, now);

  const payload = {
    source: "browser",
    kind: context.kind,
    ...( "slug" in context ? { slug: context.slug, toolName: context.toolName } : { feature: context.feature }),
    errorName,
  };
  try {
    void fetch("/api/activity", {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(payload),
      keepalive: true,
    }).catch(() => {
      // Activity reporting must never interrupt the visitor's work.
    });
  } catch {
    // Activity reporting is best-effort and must never interrupt the visitor.
  }
}

export function installNOVAActivityMonitoring() {
  const onError = (event: ErrorEvent) => reportNOVAClientIssue(event.error || new Error("BrowserError"));
  const onRejection = (event: PromiseRejectionEvent) => reportNOVAClientIssue(
    event.reason instanceof Error ? event.reason : new Error("UnhandledPromiseRejection")
  );
  window.addEventListener("error", onError);
  window.addEventListener("unhandledrejection", onRejection);
  return () => {
    window.removeEventListener("error", onError);
    window.removeEventListener("unhandledrejection", onRejection);
  };
}
