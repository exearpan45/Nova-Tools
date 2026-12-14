import { randomUUID } from "node:crypto";
import { notifyAdminActivity } from "../server/activityNotifications.js";

const env = process.env || {};

const INBOX = env.RESEND_INBOX_EMAIL || "exe.arpan45@gmail.com";
const FROM = env.RESEND_FROM_EMAIL || "NOVA Tools <onboarding@resend.dev>";
const WINDOW_MS = 15 * 60 * 1000;
const MAX_REQUESTS = 4;
const attempts = new Map();

const categories = {
  bug: "Bug report",
  feature: "Feature suggestion",
  feedback: "Feedback",
  general: "General enquiry",
  support: "Technical support",
  partnership: "Business and collaboration",
  privacy: "Privacy / legal",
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


async function saveInboxMessage(row) {
  const url = env.SUPABASE_URL;
  const key = env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("Shared NOVA inbox storage is not configured.");
  const response = await fetch(url.replace(/\/$/, "") + "/rest/v1/admin_contact_messages", {
    method: "POST",
    headers: {
      apikey: key,
      Authorization: "Bearer " + key,
      "Content-Type": "application/json",
      Prefer: "return=minimal",
    },
    body: JSON.stringify([row]),
  });
  if (!response.ok) {
    const detail = await response.text();
    throw new Error("Inbox persistence failed (" + response.status + "): " + detail.slice(0, 180));
  }
}

async function updateInboxDelivery(id, deliveryStatus) {
  const url = env.SUPABASE_URL;
  const key = env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return;
  await fetch(url.replace(/\/$/, "") + "/rest/v1/admin_contact_messages?id=eq." + encodeURIComponent(id), {
    method: "PATCH",
    headers: {
      apikey: key,
      Authorization: "Bearer " + key,
      "Content-Type": "application/json",
      Prefer: "return=minimal",
    },
    body: JSON.stringify({ delivery_status: deliveryStatus }),
  });
}

async function getSupportNotificationPreferences() {
  const url = env.SUPABASE_URL;
  const key = env.SUPABASE_SERVICE_ROLE_KEY;
  const fallback = { enabled: true, email: INBOX };
  if (!url || !key) return fallback;
  try {
    const response = await fetch(url.replace(/\/$/, "") + "/rest/v1/admin_settings?key=eq.support_ops_preferences&select=value&limit=1", {
      headers: { apikey: key, Authorization: "Bearer " + key },
    });
    if (!response.ok) return fallback;
    const rows = await response.json();
    let value = rows?.[0]?.value;
    if (typeof value === "string") {
      try { value = JSON.parse(value); } catch { return fallback; }
    }
    if (!value || typeof value !== "object") return fallback;
    const enabled = typeof value.emailNotificationsEnabled === "boolean" ? value.emailNotificationsEnabled : true;
    const configuredEmail = typeof value.notificationEmail === "string" ? value.notificationEmail.trim() : "";
    const email = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(configuredEmail) ? configuredEmail : INBOX;
    return { enabled, email };
  } catch {
    return fallback;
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
  const subject = clean(body.subject, 180);
  const message = clean(body.message, 5000);

  if (!categories[category]) return res.status(400).json({ error: "Choose a valid message topic." });
  if (name.length < 2) return res.status(400).json({ error: "Please add your full name (at least 2 characters)." });
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
    return res.status(400).json({ error: "Enter a valid email address so we can reply." });
  }
  if (subject.length < 3) return res.status(400).json({ error: "Please add a short subject (at least 3 characters)." });
  if (message.length < 10) return res.status(400).json({ error: "Please add a little more detail (at least 10 characters)." });

  const ticketId = "NOVA-" + randomUUID().slice(0, 8).toUpperCase();
  const messageId = randomUUID();
  try {
    await saveInboxMessage({
      id: messageId,
      ticket_id: ticketId,
      category: categories[category],
      subject,
      priority: "normal",
      tags: [],
      internal_notes: [],
      sender_name: name,
      sender_email: email,
      message,
      status: "unread",
      delivery_status: "received",
      created_at: new Date().toISOString(),
    });
  } catch (error) {
    console.error("NOVA contact message could not be saved:", error);
    void notifyAdminActivity({ title: "NOVA contact inbox needs attention", message: "A visitor tried to send a contact message, but NOVA could not save it to the inbox. Check the contact database connection so enquiries are not missed.", severity: "error", relatedType: "system", relatedId: "contact-inbox-storage-error" });
    return res.status(503).json({ error: "The contact inbox is temporarily unavailable. Please try again shortly." });
  }

  const apiKey = env.RESEND_API_KEY;
  const notificationPreferences = await getSupportNotificationPreferences();
  if (!apiKey) {
    return res.status(200).json({
      success: true,
      ticketId,
      emailSent: false,
      acknowledgementSent: false,
      message: "Your message was safely saved. Email notifications are temporarily unavailable.",
    });
  }

  const text = [
    "New message from the NOVA Tools contact form",
    "",
    "Topic: " + categories[category],
    "Subject: " + subject,
    "Name: " + (name || "Not provided"),
    "Reply email: " + email,
    "",
    "Message:",
    message,
    "",
    "Sent from: https://nova-tools-dun.vercel.app/contact",
  ].join("\n");

  let emailSent = false;
  try {
    if (notificationPreferences.enabled) {
      const response = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: "Bearer " + apiKey,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: FROM,
          to: [notificationPreferences.email],
          reply_to: email,
          subject: "[NOVA Tools] " + subject,
          text,
        }),
      });

      if (!response.ok) {
        const detail = await response.json().catch(() => ({}));
        const reason = (detail.message || detail.name || "").toLowerCase();
        await updateInboxDelivery(messageId, "email_failed");
        if (response.status === 401) {
          return res.status(200).json({ success: true, ticketId, emailSent: false, acknowledgementSent: false, message: "Your message was saved in the NOVA inbox, but email notifications are temporarily unavailable." });
        }
        if (response.status === 403 || reason.includes("testing emails") || reason.includes("verified")) {
          return res.status(200).json({ success: true, ticketId, emailSent: false, acknowledgementSent: false, message: "Your message was saved in the NOVA inbox, but email delivery is still being configured." });
        }
        if (response.status === 429) {
          return res.status(200).json({ success: true, ticketId, emailSent: false, acknowledgementSent: false, message: "Your message was saved in the NOVA inbox. Email notification delivery is temporarily busy." });
        }
        return res.status(200).json({ success: true, ticketId, emailSent: false, acknowledgementSent: false, message: "Your message was saved in the NOVA inbox, but the notification email could not be sent." });
      }

      await updateInboxDelivery(messageId, "email_sent");
      emailSent = true;
    }

    // Customer acknowledgement is sent independently of the optional admin alert.
    const firstName = name ? name.split(/\s+/)[0] : "there";
    const acknowledgementText = [
      "Hi " + firstName + ",",
      "",
      "Thanks for contacting NOVA Tools. We've successfully received your message.",
      "",
      "Your reference ID: " + ticketId,
      "Topic: " + categories[category],
      "Subject: " + subject,
      "",
      "Our team will review your message. If a response is needed, we'll reply to this email address.",
      "",
      "Please don't send passwords or other sensitive information through the contact form.",
      "",
      "Thanks for helping us improve NOVA Tools!",
      "",
      "— NOVA Tools Team",
      "https://nova-tools-dun.vercel.app",
    ].join("\n");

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
      ticketId,
      emailSent,
      acknowledgementSent,
      message: emailSent ? "Your message has been sent. Thanks for helping improve NOVA Tools!" : "Your message was received. Thanks for helping improve NOVA Tools!",
    });
  } catch (error) {
    if (notificationPreferences.enabled && !emailSent) await updateInboxDelivery(messageId, "email_failed").catch(() => {});
    console.error("NOVA contact email delivery failed:", error);
    return res.status(200).json({ success: true, ticketId, emailSent: false, acknowledgementSent: false, message: "Your message was saved in the NOVA inbox, but the email service could not be reached." });
  }
}
