/* The booking request endpoint — a Cloudflare Pages Function.
 *
 * It lives at /api/enquiry on the same domain as the clinic page, which is why
 * the form needs no CORS and the page's Content-Security-Policy can forbid
 * posting anywhere else.
 *
 * What it does: take the form, check it, email it to the clinic, forget it.
 * There is no database on purpose. Nothing about a patient is stored by
 * Cloudflare or by the mail provider beyond the message in transit, so there
 * is no retention schedule to write and nothing here to breach-notify about.
 * The clinic mailbox is the record, and the front desk's workflow is the one
 * it already has: read the mail, reply with open slots.
 *
 * Environment (set in the Pages project, not in this file):
 *   RESEND_API_KEY  secret — the mail API key
 *   CLINIC_INBOX    the address the requests go to
 *   MAIL_FROM       a verified sender on your domain, e.g.
 *                   "Clinic website <website@drinciongclinic.ph>"
 */

const FIELDS = [
  ["name", "Name", 120],
  ["mobile", "Mobile", 40],
  ["city", "Clinic", 60],
  ["service", "For", 80],
  ["when", "Preferred", 300],
  ["note", "Notes", 600],
];

const json = (status, body) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json; charset=utf-8" },
  });

function clean(value, limit) {
  return (value == null ? "" : String(value))
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "")
    .trim()
    .slice(0, limit);
}

export const onRequestPost = async ({ request, env }) => {
  let form;
  try {
    form = await request.formData();
  } catch {
    return json(400, { error: "Send the form as form data." });
  }

  // The honeypot. A real visitor never sees this field, so anything in it is a
  // bot: answer as though it worked and send nothing.
  if (clean(form.get("website"), 200)) return json(200, { ok: true });

  const values = {};
  for (const [key, , limit] of FIELDS) values[key] = clean(form.get(key), limit);

  if (!values.name || !values.mobile) {
    return json(400, { error: "A name and a mobile number are needed to reply." });
  }
  if (!clean(form.get("consent"), 20)) {
    return json(400, { error: "The consent box has to be ticked." });
  }

  if (!env.RESEND_API_KEY || !env.CLINIC_INBOX || !env.MAIL_FROM) {
    // Misconfigured rather than broken. The page falls back to its
    // copy-this-block path, so the visitor still has a way through.
    return json(503, { error: "The form is not connected yet." });
  }

  const lines = FIELDS.filter(([key]) => values[key]).map(
    ([key, label]) => `${label}: ${values[key]}`
  );
  lines.push("", `Received: ${new Date().toISOString()}`);
  lines.push("Sent from the clinic website. Reply to the patient by phone or SMS.");

  const reply = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      authorization: `Bearer ${env.RESEND_API_KEY}`,
      "content-type": "application/json",
    },
    body: JSON.stringify({
      from: env.MAIL_FROM,
      to: [env.CLINIC_INBOX],
      subject: `Visit request — ${values.name} — ${values.city || "city not stated"}`,
      text: lines.join("\n"),
    }),
  });

  if (!reply.ok) {
    // Deliberately vague to the visitor, specific in the logs.
    console.error("mail send failed", reply.status, await reply.text());
    return json(502, { error: "That did not send." });
  }

  return json(200, { ok: true });
};

// Only POST is exported, so Pages answers a stray GET from a crawler with 405
// by itself. Nothing here is readable by fetching the URL.
