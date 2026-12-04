import { randomUUID } from "node:crypto";

const env = process.env || {};

const INBOX = "exe.arpan45@gmail.com";
const FROM = env.RESEND_FROM_EMAIL || "NOVA Tools <onboarding@resend.dev>";
const WINDOW_MS = 15 * 60 * 1000;
const MAX_REQUESTS = 4;
const attempts = new Map();

const categories = {
  bug: "Bug report",
  feature: "Feature suggestion",
  feedback: "Feedback",
  general: "General enquiry",
};

function clean(value, max) {
  return typeof value === "string"
    ? value.replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, max)
    : "";
}

function getClientIp(req) {
  const forwarded = req.headers["x-forwarded-for"];
  const first = Array.isArray(forwarded) ? forwarded[0] : forwarded;
  return (first || req.headers["x-real-ip"] || "unknown").toString().split(",")[0].trim().slice(0, 80);
}

function allowedOrigin(origin) {
  try {
    const url = new URL(origin);
    const host = url.hostname.toLowerCase();
    return url.protocol === "https:" && (
      host === "nova-tools-dun.vercel.app" ||
      (host.startsWith("nova-tools-") && host.endsWith(".vercel.app"))
    );
  } catch {
    return false;
  }
}

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Vary", "Origin");

  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Method not allowed." });
  }

  const origin = req.headers.origin;
  if (typeof origin === "string" && !allowedOrigin(origin)) {
    return res.status(403).json({ error: "This request origin is not allowed." });
  }

  let body = {};
  try {
    const parsed = typeof req.body === "string" ? JSON.parse(req.body) : req.body;
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) body = parsed;
  } catch {
    return res.status(400).json({ error: "Invalid request body." });
  }

  if (clean(body.website, 200)) return res.status(200).json({ success: true });

  const ip = getClientIp(req);
  const now = Date.now();
  const recent = (attempts.get(ip) || []).filter((time) => now - time < WINDOW_MS);
  if (recent.length >= MAX_REQUESTS) {
    return res.status(429).json({ error: "Too many messages. Please wait a little before trying again." });
  }
  recent.push(now);
  attempts.set(ip, recent);

  const category = clean(body.category, 20);
  const name = clean(body.name, 80);
  const email = clean(body.email, 254).toLowerCase();
  const message = clean(body.message, 5000);

  if (!categories[category]) return res.status(400).json({ error: "Choose a valid message topic." });
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
    return res.status(400).json({ error: "Enter a valid email address so we can reply." });
  }
  if (message.length < 10) return res.status(400).json({ error: "Please add a little more detail (at least 10 characters)." });

  const apiKey = env.RESEND_API_KEY;
  if (!apiKey) {
    return res.status(503).json({ error: "The email service is not configured yet. You can email exe.arpan45@gmail.com directly for now." });
  }

  const text = [
    "New message from the NOVA Tools contact form",
    "",
    "Topic: " + categories[category],
    "Name: " + (name || "Not provided"),
    "Reply email: " + email,
    "",
    "Message:",
    message,
    "",
    "Sent from: https://nova-tools-dun.vercel.app/contact",
  ].join("\n");

  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: "Bearer " + apiKey,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: FROM,
        to: [INBOX],
        reply_to: email,
        subject: "[NOVA Tools] " + categories[category],
        text,
      }),
    });

    if (!response.ok) {
      const detail = await response.json().catch(() => ({}));
      const reason = (detail.message || detail.name || "").toLowerCase();
      if (response.status === 401) {
        return res.status(503).json({ error: "The email service key needs to be checked. Please email exe.arpan45@gmail.com directly for now." });
      }
      if (response.status === 403 || reason.includes("testing emails") || reason.includes("verified")) {
        return res.status(503).json({ error: "Resend is still in testing mode. The owner must verify a sending domain before public messages can be delivered. Please email exe.arpan45@gmail.com directly for now." });
      }
      if (response.status === 429) {
        return res.status(429).json({ error: "The email service is temporarily busy. Please try again in a few minutes." });
      }
      return res.status(502).json({ error: "Your message could not be sent right now. Please try again later or email exe.arpan45@gmail.com directly." });
    }

    // Send a separate acknowledgement to the visitor after the owner notification succeeds.
    // Acknowledgement failure must not make an already-delivered contact message look lost.
    const ticketId = "NOVA-" + randomUUID().slice(0, 8).toUpperCase();
    const firstName = name ? name.split(/\\s+/)[0] : "there";
    const acknowledgementText = [
      "Hi " + firstName + ",",
      "",
      "Thanks for contacting NOVA Tools. We've successfully received your message.",
      "",
      "Your reference ID: " + ticketId,
      "Topic: " + categories[category],
      "",
      "Our team will review your message. If a response is needed, we'll reply to this email address.",
      "",
      "Please don't send passwords or other sensitive information through the contact form.",
      "",
      "Thanks for helping us improve NOVA Tools!",
      "",
      "— NOVA Tools Team",
      "https://nova-tools-dun.vercel.app",
    ].join("\\n");

    let acknowledgementSent = false;
    try {
      const acknowledgement = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: "Bearer " + apiKey,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: FROM,
          to: [email],
          reply_to: INBOX,
          subject: "We received your message | NOVA Tools",
          text: acknowledgementText,
        }),
      });
      acknowledgementSent = acknowledgement.ok;
      if (!acknowledgement.ok) {
        const detail = await acknowledgement.json().catch(() => ({}));
        console.error("NOVA acknowledgement email was not accepted:", acknowledgement.status, detail.message || detail.name || "Unknown Resend error");
      }
    } catch (error) {
      console.error("NOVA acknowledgement email request failed:", error);
    }

    return res.status(200).json({
      success: true,
      acknowledgementSent,
      message: "Your message has been sent. Thanks for helping improve NOVA Tools!",
    });
  } catch {
    return res.status(502).json({ error: "The email service could not be reached. Please try again later or email exe.arpan45@gmail.com directly." });
  }
}
