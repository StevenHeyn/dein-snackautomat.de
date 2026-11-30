import { createClient } from "npm:@supabase/supabase-js@2.119.2";
import nodemailer from "npm:nodemailer@10.6.2";

const site = "https://dein-snackautomat.de";
const version = "newsletter-v1";
const table = "member_newsletter_consents";
const smtpUrl = Deno.env.get("NEWSLETTER_SMTP_URL");
const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
const db = createClient(supabaseUrl, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const fields = "id,email,sent_at,confirmed_at,revoked_at,confirmation_expires_at";

function smtpTransport() {
  if (!smtpUrl) return null;
  const url = new URL(smtpUrl);
  if (url.protocol !== "smtps:" || (url.port && url.port !== "465") ||
      !url.hostname || !url.username || !url.password) return null;
  return nodemailer.createTransport({
    host: url.hostname, port: 465, secure: true,
    auth: { user: decodeURIComponent(url.username), pass: decodeURIComponent(url.password) },
    connectionTimeout: 8000, greetingTimeout: 8000, socketTimeout: 10000,
  });
}
const mail = smtpTransport();

async function hash(token: string) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("");
}

function checked<T>(result: { data: T; error: unknown }): T {
  if (result.error) throw result.error;
  return result.data;
}

Deno.serve(async (req) => {
  const origin = req.headers.get("Origin");
  const headers = {
    "Access-Control-Allow-Origin": origin === "https://www.dein-snackautomat.de" ? origin : site,
    "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
    "Cache-Control": "no-store",
  };
  const reply = (state: string, status = 200) =>
    Response.json({ state }, { status, headers });

  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers });
  if (req.method !== "POST") return reply("method_not_allowed", 405);
  const input = await req.json().catch(() => null);
  if (!input || typeof input.action !== "string") return reply("invalid", 400);

  if (input.action === "availability") return reply(mail ? "available" : "unavailable");

  try {
    const now = new Date();
    const timestamp = now.toISOString();
    if (input.action === "confirm" || input.action === "unsubscribe") {
      const token = input.token;
      if (typeof token !== "string" ||
          !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(token)) {
        return reply("invalid");
      }
      if (input.action === "unsubscribe") {
        checked(await db.from(table).update({ revoked_at: timestamp, confirmation_hash: null })
          .eq("unsubscribe_token", token).is("revoked_at", null));
        return reply("unsubscribed");
      }
      const updated = checked(await db.from(table).update({ confirmed_at: timestamp, confirmation_hash: null })
        .eq("confirmation_hash", await hash(token)).gt("confirmation_expires_at", timestamp)
        .is("confirmed_at", null).is("revoked_at", null).select("id").maybeSingle());
      return reply(updated ? "confirmed" : "invalid");
    }

    const bearer = req.headers.get("Authorization");
    if (!bearer?.startsWith("Bearer ")) return reply("unauthorized", 401);
    const { data: { user }, error } = await db.auth.getUser(bearer.slice(7));
    if (error || !user?.email || !user.email_confirmed_at) return reply("unauthorized", 401);
    const member = checked(await db.from("site_members").select("user_id")
      .eq("user_id", user.id).maybeSingle());
    if (!member) return reply("forbidden", 403);

    const email = user.email.toLowerCase();
    const latest = checked(await db.from(table).select(fields).eq("user_id", user.id)
      .order("requested_at", { ascending: false }).limit(1).maybeSingle());
    const current = latest && !latest.revoked_at && latest.email === email ? latest : null;
    if (input.action === "status") {
      if (current?.confirmed_at) return reply("confirmed");
      if (current) return reply(new Date(current.confirmation_expires_at) > now ? "pending" : "expired");
      if (!mail) return reply("unavailable");
      if (latest) return reply("unsubscribed");
      return reply(user.user_metadata.newsletter_intent === version ? "registration" : "off");
    }
    if (input.action === "cancel") {
      if (latest && !latest.revoked_at) {
        checked(await db.from(table).update({ revoked_at: timestamp, confirmation_hash: null })
          .eq("id", latest.id).is("revoked_at", null));
      }
      return reply("off");
    }
    if (!["subscribe", "registration"].includes(input.action)) return reply("invalid", 400);
    if (input.action === "registration" &&
        (latest || user.user_metadata.newsletter_intent !== version)) return reply("off");
    if (current?.confirmed_at) return reply("confirmed");
    if (!mail) return reply("unavailable");
    if (latest && now.getTime() - Date.parse(latest.sent_at) < 60_000) return reply("wait");

    if (latest && !current && !latest.revoked_at) {
      checked(await db.from(table).update({ revoked_at: timestamp, confirmation_hash: null })
        .eq("id", latest.id).is("revoked_at", null));
    }
    const token = crypto.randomUUID();
    const attempt = {
      confirmation_hash: await hash(token),
      confirmation_expires_at: new Date(now.getTime() + 24 * 60 * 60 * 1000).toISOString(),
      sent_at: timestamp,
    };
    const result = current
      ? await db.from(table).update(attempt).eq("id", current.id).eq("sent_at", current.sent_at)
          .is("confirmed_at", null).is("revoked_at", null).select("id").maybeSingle()
      : await db.from(table).insert({
          ...attempt, user_id: user.id, email, consent_version: version,
          source: input.action === "registration" ? "registration" : "profile",
        }).select("id").single();
    if (result.error?.code === "23505") return reply("wait");
    const saved = checked(result);
    if (!saved) return reply("wait");

    const link = `${site}/newsletter.html#bestaetigen=${token}`;
    try {
      await mail.sendMail({
        from: '"dein-snackautomat.de" <noreply@dein-snackautomat.de>',
        to: { name: "", address: email },
        subject: "Bitte bestätige deine Newsletter-Anmeldung",
        text: `Bestätige deine Anmeldung für den Newsletter von dein-snackautomat.de. Der Link ist 24 Stunden gültig.\n\n${link}\n\nFalls du die Anmeldung nicht angefordert hast, kannst du diese E-Mail ignorieren.\n\nH&K Projekt UG (haftungsbeschränkt)\n${site}/impressum.html`,
        html: `<div style="font-family:Arial,sans-serif;background:#f6eee7;padding:28px;color:#291b15"><div style="max-width:560px;margin:auto;background:#fff;padding:28px;border-top:5px solid #e77638"><strong>dein-snackautomat.de</strong><h1>Newsletter bestätigen</h1><p>Bestätige deine Anmeldung für Tipps und Neuigkeiten rund ums Automatenbusiness. Der Link ist 24 Stunden gültig.</p><p><a style="display:inline-block;background:#ad3e17;color:#fff;padding:12px 18px;border-radius:6px" href="${link}">Newsletter-Anmeldung bestätigen</a></p><p>Falls du die Anmeldung nicht angefordert hast, kannst du diese E-Mail ignorieren.</p><small>H&amp;K Projekt UG (haftungsbeschränkt) · <a href="${site}/impressum.html">Impressum</a></small></div></div>`,
      });
    } catch {
      checked(await db.from(table).update({ confirmation_expires_at: timestamp })
        .eq("id", saved.id).eq("confirmation_hash", attempt.confirmation_hash));
      return reply("mail_error", 502);
    }
    return reply("sent");
  } catch {
    return reply("error", 500);
  }
});
