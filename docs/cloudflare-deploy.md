# Putting the clinic site live on Cloudflare Pages

Written for whoever does the deploy, in the order they will do it. It assumes
the decisions in the launch plan are settled: Cloudflare Pages for the site, a
Pages Function that emails each request to the clinic, and no database.

## What is in the repository now

| Piece | Where | What it does |
|---|---|---|
| The patient page | `web/clinic/index.html` | Services, the two-city rotation, FAQ, request form |
| The privacy notice | `web/clinic/privacy.html` | Linked from the consent box; has placeholders to fill |
| The request endpoint | `functions/api/enquiry.js` | Takes the form, emails it to the clinic, stores nothing |
| The public build | `scripts/build-public.py` | Copies `web/` minus the staff mockups into `public/` |
| Response headers | `web/_headers` | The old Vercel headers plus a Content-Security-Policy |
| The weekly post | `scripts/week-post.py` | Prints the Facebook post for a week, city computed |

The staff screens (`today`, `bookings`, `messages`, `records`, `certificate`,
`patient-sms`, both `login.html`) are **excluded from the build**. They still
work from a checkout; they are simply not published. Putting one back is one
line in `scripts/build-public.py`, and it should not go back until there is a
real sign-in in front of it — Cloudflare Access does that free for up to 50
users.

## Before the first deploy — the placeholders

`grep -rn '\[[A-Z]' web/clinic/` lists what is left. As of this commit:

- clinic phone and clinic email. Street addresses are deliberately not on the
  page — the exact address goes in the clinic's reply.

The seven clinics and their days are **not** placeholders: they live as
`data-days` attributes on the options of the city picker in
`web/clinic/index.html`, and both the line under the picker and the list
beside the form are rendered from them. Change a clinic's hours there and
nothing else needs editing.

The alternating weeks live in `WEEK_A` and `WEEK_OVERRIDES` in
`web/clinic/assets/clinic.js`, and the holiday closures in `CLOSED` beside
them. `scripts/week-post.py` carries the same three for the Facebook posts;
when a clinic moves or a holiday is added, change both files.
- `[PRC NUMBER]`, `[PTR NUMBER]` on the practitioner card
- `[PAYMENT CHANNEL]` and `[NOTICE PERIOD]` in the FAQ
- in `privacy.html`: `[NOTICE DATE]`, `[DPO NAME]`, `[DPO EMAIL]`
- in `scripts/week-post.py`: `BOOKING_URL`, once the domain exists

The emergency number is already filled in as 911.

## The Pages project

1. Connect the repository in the Cloudflare dashboard, Workers & Pages → Create
   → Pages → Connect to Git.
2. **Build command:** `python3 scripts/build-public.py`
3. **Output directory:** `public`
4. No framework preset. `functions/` at the repository root is picked up
   automatically, so `/api/enquiry` is live on the same domain as the page.

## The mail that notifies the clinic

The endpoint sends through [Resend](https://resend.com). Any transactional
provider works; changing it is a dozen lines in `functions/api/enquiry.js`.

1. Create the Resend account and verify the clinic's domain (DNS records, and
   Cloudflare is already hosting the zone so this is quick).
2. In the Pages project → Settings → Environment variables, set:

   | Name | Type | Example |
   |---|---|---|
   | `RESEND_API_KEY` | **Secret** | `re_...` |
   | `CLINIC_INBOX` | Plain | `clinic@drinciongclinic.ph` |
   | `MAIL_FROM` | Plain | `Clinic website <website@drinciongclinic.ph>` |

   Set them for Production *and* Preview, or previews will answer 503.
3. The key never appears in the HTML or in this repository. If one of the three
   is missing the endpoint answers 503 and the page falls back to its
   copy-this-block path, so a misconfiguration does not lose a patient.

Turn on a notification on the clinic mailbox for mail from `MAIL_FROM`, so a
request buzzes a phone rather than waiting to be noticed.

## Test it before announcing

1. Submit as a patient from a phone, on the real domain.
2. Confirm the mail arrives, is readable, and the mobile number is right.
3. Submit with the consent box unticked — it must refuse.
4. Choose "Something else" and leave the box empty — it must refuse.
5. Break the endpoint on purpose (rename the env var in a preview) and confirm
   the copy-this-block fallback appears with nothing the patient typed lost.
6. Visit `/clinic/today.html`, `/clinic/records.html`, `/clinic/login.html` and
   confirm each one 404s.
7. Check the headers: `curl -sI https://<domain>/clinic/ | grep -i content-security`.

Only then put the link on Facebook.

## Two things to come back to

- **Cloudflare Access** in front of the staff paths, when those screens become
  real. Free up to 50 users, and it retires `login.html` honestly.
- **NPC registration** as the patient count climbs toward 1,000. The privacy
  notice already names a Data Protection Officer, which is the first half of it.
