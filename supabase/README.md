# Members area: setup

The members pages (`login.html`, `me.html`, `admin.html`) and the floating **Contribute** button on every page
run in **demo mode** until the site is connected to a Supabase project. In demo mode everything stays in the
visitor's own browser and nothing is shared.

Going live takes about 10 minutes and the free Supabase plan is enough.

## 1. Create the project

1. Sign up at <https://supabase.com> and click **New project**. Pick a region near your members (for India, Mumbai).
2. When it is ready, open **SQL Editor → New query**, paste all of [`schema.sql`](schema.sql) and press **Run**.
3. The result at the bottom shows **your_admin_invite_code**. Keep it; it makes you the first admin.

## 2. Sign-in settings

In **Authentication → Sign In / Providers → Email**:

- Keep **Email** on. Keep **Confirm email** on (members click a link in an email before their first sign-in).
- Leave **Allow new users to sign up** on. Nobody can actually join without a valid invite code: the database refuses any sign-up that does not carry one.

In **Authentication → URL Configuration**:

- **Site URL**: `https://hardyshah.github.io/Swaminarayan/`
- **Redirect URLs**: add `https://hardyshah.github.io/Swaminarayan/login.html`

### Mobile number verification (required for every member)

Every member must confirm **both** their email (link) and their mobile number (6-digit SMS code) before they can
comment, upload, use the tracker or open the admin pages. The database enforces this, not just the screens.

In **Authentication → Sign In / Providers → Phone**:

- Turn **Phone** on and choose an SMS provider. Supabase supports Twilio, Twilio Verify, MessageBird, Vonage and Textlocal.
- For Indian numbers, SMS must follow TRAI's DLT rules (registered sender ID and message template).
  **Twilio Verify** is usually the easiest because Twilio sends the OTP on its own registered templates;
  with plain Twilio, Textlocal or another Indian gateway you register your sender ID and template on a DLT portal first.
  Please check the provider's current India page before choosing, as the rules change.
- Each SMS costs money (roughly ₹0.5–₹5 depending on provider and country); the provider bills you directly.
- Keep **Enable phone confirmations** on. OTP expiry of 600 seconds (10 minutes) matches the sign-in page.

The first admin (you) also verifies a mobile number, so set up the SMS provider before step 4.

The free plan sends only a few emails per hour from Supabase's own address. For more, add your own SMTP
(for example a Gmail app password or Resend) under **Authentication → Emails → SMTP settings**.

## 3. Connect the site

In **Project Settings → API** copy the **Project URL** and the **anon public** key into
[`../site/collab/config.js`](../site/collab/config.js):

```js
window.SPC_CONFIG = {
  supabaseUrl: "https://xxxx.supabase.co",
  supabaseAnonKey: "eyJ...",
  storageBucket: "uploads"
};
```

The anon key is meant to be public. The row-level security rules in `schema.sql` decide what each person can read and change.

## 4. Become admin and invite people

1. Open `login.html` → **Join with invite**, enter the admin invite code from step 1, your name, email, mobile number and a password.
2. Confirm your email, sign in, enter the SMS code sent to your mobile, and open **Admin → Invites** to create a code for each person.
   Copy the invite link and send it yourself (WhatsApp, email). Each code works once and can be locked to one email.

## What the database enforces

| Rule | Where |
| --- | --- |
| Nothing works until both email and mobile number are verified (copied from Supabase Auth; members cannot set it themselves) | `sync_verification`, `is_active()` |
| No account without a valid, unused, unexpired invite code (and the right email if the invite names one) | `check_invite` trigger on `auth.users` |
| Role comes from the invite; members cannot change their own role or status | `handle_new_user`, `guard_profile` |
| Members see their own items in any status and other members' items only once approved | `c_read` policy |
| New items always start as *pending*; editing your own item sends it back for review; approved items are locked | `guard_contribution` |
| Per-member hourly limit on new items (Admin → Site controls) | `guard_contribution` |
| Files go only into the member's own folder; others can open them only after approval | storage policies |
| Tracker entries are private to the member; staff can read them for the leaderboard | `a_own`, `a_staff` |
| At most 20 unresolved comments per member; comments are acknowledged before they can be resolved (deleted); overdue comments first | `guard_contribution`, `guard_comment_delete`, `overdue_guard` |
| Paused members cannot sign in, send items or log activity | `is_active()` in policies |
| Every sign-up, invite, review, role change and setting change is logged | `audit` table |

## Comments and the 24-hour rule

- Every event or data row on a page gets a **🔗 Source** chip (when the item links to its source) and a **💬** pin. Members can also pick any spot on a page. Many comments can sit on the same spot.
- Each member can have at most **20 unresolved comments** at a time.
- The **resolver** (comment / feedback resolution manager) works the queue in **Admin → Comment resolution**: *Acknowledge*, take the action, then *Resolve and delete*. The note of what was done is kept in the activity log.
- A comment older than **24 hours** flashes on the dashboard, in the queue and on the resolver's Contribute button on every page. While any comment is overdue, newer comments are locked. The database enforces this (`overdue_guard`), so it cannot be bypassed.

## Roles

- **member**: comment, suggest edits, upload, use the tracker.
- **resolver**: works only the comment queue (acknowledge and resolve comments).
- **moderator**: also reviews the queue and sees the dashboard.
- **admin**: also manages members, invites, site controls, score rules and backups.

## Note on the members-only switch

GitHub Pages serves the page files publicly, so **Admin → Site controls → Members-only site** sends visitors
who are not signed in to the sign-in page, but anyone who knows how can still fetch the files directly.
Everything members add (comments, uploads, tracker, scores) is protected by the database and is never public.

## My bhajans (record, upload and link on the Audio page)

Members can record a bhajan in the browser, upload an audio or video file, or save a link to a video or audio,
from the **My bhajans** panel on `audio.html`. To turn it on for the live site, run
[`bhajans.sql`](bhajans.sql) in the SQL Editor **after** `schema.sql`. It adds the `bhajans` and `bhajan_reports`
tables, their row-level security, and a private storage bucket called `bhajans`. Until Supabase is connected the
panel runs in demo mode in the visitor's browser.

**Sing along.** In the Record tab a member can pick a bhajan from their space (or one shared with them) and
record themselves singing over the same music. The music plays in their headphones and is mixed with their voice
into one file as they sing, with music volume, voice volume and a timing fix. A BhaktiSound track playing on the
page can also be used, but that site does not allow the browser to mix its audio, so the recording holds either
the voice alone (headphones) or whatever the microphone hears (speakers). The result is saved as a private recording.

**Privacy.** Every item starts as *Only me*. Its owner chooses who else may see it: *People I choose* (members'
sign-in emails), *All members*, or *Everyone*. Items for everyone wait for a moderator (Approve / Hide on the
same page) while `reviewPublic` is on. Admins and moderators cannot see private items, and see items shared with
named people only after members report them. Files are opened through one-hour signed links.

**Safety.** Before anything is sent, the browser checks: audio/video types only (MP3, M4A, AAC, WAV, OGG, OPUS,
FLAC, WEBM, MP4, MOV); the file's real signature matches its name; no hidden program or script code inside; no
double names like `song.exe.mp3` or hidden characters; it must actually play; size and length limits; MP3 tags
are removed. Links must be https and from the safe list, with no short links, IP addresses, look-alike names,
passwords or ports, redirects, downloads, or login/payment/prize pages. The database repeats what it can:
own folder only, audio/video MIME types and 50 MB in the bucket, link rules, text limits, rate limits and quotas,
and three reports hide an item until a moderator checks it.

These checks stop disguised and unsafe files but are not an antivirus scan of the stored file. A Supabase Edge
Function with a scanner (for example ClamAV) could be added later for that.

Settings live in the `settings` row with key `bhajans` (all optional):

```json
{"enabled": true, "maxMB": 50, "maxMinutes": 30, "perHour": 10, "perDay": 40, "maxItems": 200, "quotaMB": 500,
 "reviewPublic": true, "reportsToHide": 3, "linkHosts": ["youtube.com", "youtu.be", "vimeo.com", "..."]}
```

The free plan stores 1 GB of files in total, so `quotaMB` × members should stay under that or move to a paid plan.

Tests: `python3 supabase/tests/bhajans_rls_test.py` runs 50 permission checks against a plain local PostgreSQL 16.

## PORTO smart answers (optional)

PORTO, the assistant on every page (`site/porto/porto.js`), works without any server: it reads pages aloud,
opens and reads the books, finds references in the books, kirtans and bhajans, and takes feedback.
To let it also understand questions in any language and answer in that language, deploy the edge function:

1. `supabase functions deploy porto --no-verify-jwt` (visitors who are not signed in can ask too; the function limits each visitor to 12 questions a minute).
2. `supabase secrets set ANTHROPIC_API_KEY=<your key> ALLOWED_ORIGIN=https://hardyshah.github.io`
   (get a key at https://console.anthropic.com; each question costs a fraction of a US cent).
3. In `site/collab/config.js` set `portoAI: true` (the Supabase URL and anon key must be filled in too).

Questions, the first part of the page text and the book passages PORTO found are sent to the function, and from it to Anthropic's API, to write the answer. Nothing else about the visitor is sent.
