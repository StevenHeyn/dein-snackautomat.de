import { createClient } from "npm:@supabase/supabase-js@2.119.2";
import nodemailer from "npm:nodemailer@10.6.2";
import { classify } from "./status.ts";

const site = "https://dein-snackautomat.de";
const statusPage = "https://status.senvend.com";
const timerHash = "__SENVEND_TIMER_HASH__";
const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
  auth: { persistSession: false },
});

async function authorized(request: Request) {
  const credential = request.headers.get("Authorization");
  if (!credential?.startsWith("Bearer ") || credential.length !== 71) return false;
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(credential.slice(7))));
  let different = 0;
  digest.forEach((value, i) => { different |= value ^ parseInt(timerHash.slice(i * 2, i * 2 + 2), 16); });
  return different === 0;
}

async function source(path: string) {
  const response = await fetch(statusPage + path, { signal: AbortSignal.timeout(8000), redirect: "error" });
  if (!response.ok) throw new Error("Status source unavailable");
  return response.json();
}

Deno.serve(async request => {
  if (request.method !== "POST" || !await authorized(request)) return new Response(null, {status: 404});
  try {
    const [config, endpoints] = await Promise.all([
      source("/api/v1/config"), source("/api/v1/endpoints/statuses?page=1&pageSize=100"),
    ]);
    const observed = classify(config, endpoints);
    const { data: episode, error: stateError } = await db.rpc("senvend_record_check", { observed });
    if (stateError) throw stateError;
    if (observed !== "affected" || !episode) return Response.json({ observed, accepted: 0 });
    const smtp = new URL(Deno.env.get("NEWSLETTER_SMTP_URL")!);
    if (smtp.protocol !== "smtps:" || (smtp.port && smtp.port !== "465")) throw new Error("SMTP unavailable");
    const transport = nodemailer.createTransport({
      host: smtp.hostname, port: 465, secure: true,
      auth: { user: decodeURIComponent(smtp.username), pass: decodeURIComponent(smtp.password) },
      connectionTimeout: 8000, greetingTimeout: 8000, socketTimeout: 10000,
    });
    const { data: recipients, error: claimError } = await db.rpc("senvend_claim_alerts", { episode });
    if (claimError) throw claimError;
    let accepted = 0;
    let failed = 0;
    for (const recipient of recipients) {
      let outcome = "failed";
      const unsubscribe = site + "/newsletter.html#abmelden=" + recipient.unsubscribe_token;
      const greeting = "Die SenVend-Statusseite meldet aktuell eine Beeinträchtigung, die Zahlungsterminals betrifft. Kartenzahlungen können an betroffenen Geräten zeitweise ausfallen.";
      try {
        const result = await transport.sendMail({
          from: '"dein-snackautomat.de" <noreply@dein-snackautomat.de>',
          to: { name: "", address: recipient.email },
          subject: "SenVend-Status: Zahlungsterminals beeinträchtigt",
          headers: { "List-Unsubscribe": "<" + unsubscribe + ">" },
          text: `${greeting}\n\nAktueller Status: ${statusPage}\n\nDein Team von dein-snackautomat.de\nH&K Projekt UG (haftungsbeschränkt)\nImpressum: ${site}/impressum.html\nNewsletter abmelden: ${unsubscribe}`,
          html: `<html lang="de"><body style="margin:0;background:#f4e9df;color:#291b15;font-family:Arial,sans-serif"><div style="max-width:600px;margin:auto;background:#fffaf6"><div style="background:#181310;color:#fff;padding:20px;border-bottom:5px solid #df9b54"><strong>dein-snackautomat.de</strong></div><div style="padding:24px;line-height:1.55"><h1 style="font-size:24px">SenVend-Zahlungsterminals beeinträchtigt</h1><p>${greeting}</p><p><a style="display:inline-block;background:#df9b54;border-radius:6px;padding:12px 16px;color:#27170f;font-weight:bold;text-decoration:none" href="${statusPage}">Aktuellen SenVend-Status ansehen</a></p><p>Dein Team von dein-snackautomat.de</p><p style="font-size:13px">H&amp;K Projekt UG (haftungsbeschränkt) · <a href="${site}/impressum.html">Impressum</a> · <a href="${unsubscribe}">Newsletter abmelden</a></p></div></div></body></html>`,
        });
        if (result.accepted.length) outcome = "accepted";
      } catch { /* An uncertain SMTP outcome is kept for review rather than resent automatically. */ }
      if (outcome === "accepted") accepted++;
      else failed++;
      const { error } = await db.rpc("senvend_finish_alert", { episode, account_id: recipient.user_id, outcome });
      if (error) console.error("Could not record alert outcome");
    }
    return Response.json({ observed, accepted, failed }, { status: failed ? 502 : 200 });
  } catch {
    return Response.json({ error: "status_check_failed" }, { status: 502 });
  }
});
