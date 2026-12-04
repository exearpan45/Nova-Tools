# NOVA Tools contact email setup

The contact page posts to `/api/contact`. The Vercel function sends plain-text messages through the Resend API. The Resend key is read only on the server and must never use a `VITE_` prefix.

## Vercel environment variables

Add these in **Vercel → nova-tools → Settings → Environment Variables**:

- `RESEND_API_KEY`: a new Resend API key with email sending permission.
- `RESEND_FROM_EMAIL` (optional): after verifying a domain in Resend, set this to a sender on that exact verified domain, for example `NOVA Tools <hello@mail.yourdomain.com>`.

Apply the variables to **Production** and **Preview**, then redeploy. Do not commit keys to GitHub or put them in frontend variables.

## Current Vercel-domain limitation

The default sender is `NOVA Tools <onboarding@resend.dev>` for initial testing. Resend's shared testing sender can deliver only to the email address associated with the Resend account. This is not suitable for a public contact form receiving messages from arbitrary visitors.

To enable public delivery, add a domain you control in Resend, publish the exact DNS records Resend provides, wait for the domain to show **Verified**, and set `RESEND_FROM_EMAIL` to an address on that verified domain. A `vercel.app` project hostname is not a domain you control for email authentication. The website can remain hosted at `nova-tools-dun.vercel.app`; the sending domain is a separate email identity.

## Inbox and form behaviour

- All categories deliver to `exe.arpan45@gmail.com`.
- The visitor's email is used as `Reply-To`, so replies go to the sender.
- The endpoint validates the topic, email and message length, ignores a hidden honeypot field, applies a small per-instance rate limit, and sends no CORS permission to other origins.
- No contact-form database or message archive is created by NOVA Tools.
- If email delivery is not configured or Resend rejects the sender, the form displays an error and offers the direct email fallback.
