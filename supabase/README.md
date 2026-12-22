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

- Keep **Email** on. Keep **Confirm email** on (new members confirm their email with a 6-digit code or the link before their first sign-in).
- Leave **Allow new users to sign up** on. Who may join is decided by the database, not by this switch:
  with an invite code the person is let in at once; without one they can only *ask* to join (while
  **Admin → Site controls → Anyone can ask to join** is on) and wait as *pending* until an admin or moderator approves them.

### Sign-in codes by email (needed for "Email code" and the join form)

Members can sign in with a 6-digit code instead of a password. Supabase sends the code only if the email
templates contain `{{ .Token }}`. In **Authentication → Emails → Templates**:

- **Confirm signup**: add a line such as `Your code: <b>{{ .Token }}</b>` (keep the link as well).
- **Magic Link**: add the same line. This is the email used for "Email code" sign-in.

Under **Authentication → Sign In / Providers → Email**, an **Email OTP expiration** of 600 seconds matches the page.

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
- The same SMS provider sends the **Mobile code** sign-in: a member types their verified mobile number and gets a code.
  Only numbers already verified by a member can receive a sign-in code; nobody can create an account this way.

The first admin (you) also verifies a mobile number, so set up the SMS provider before step 4.

The free plan sends only a few emails per hour from Supabase's own address. For more, add your own SMTP
(for example a Gmail app password or Resend) under **Authentication → Emails → SMTP settings**.

### Ten tester logins (optional)

Run [`testers.sql`](testers.sql) in the SQL Editor after `schema.sql`. It makes **admin001 … admin010** with passwords
**pass001 … pass010**. They type just `admin001` on **Sign in → Password**. They are members (My Satsang, tracker,
layout, comments, edit suggestions, uploads for review), not admins, and need no email or mobile check because they
come in through the pass `PASS-TESTERS`. Switch that pass off in **Admin → Demo pass links** to shut all ten out at
once. The passwords are easy to guess, so do that when testing is over. Their comments arrive in **Admin → Comment
resolution** and their edits and uploads in **Review queue**.

### Demo pass links (optional)

**Admin → Demo pass links** makes one link (`login.html?pass=PASS-XXXX-XXXX`) you can send to several people.
They type their name and are in at once: no sign-up, email, mobile code or approval. Each person gets their own
guest account through Supabase *anonymous sign-in*, so turn on **Authentication → Sign In / Providers →
Allow anonymous sign-ins**. The database refuses any anonymous sign-in that does not carry a valid pass, so the
switch does not open the site to anyone else. Each pass can end after a number of days or people, and
**Switch off** cuts off everyone who came in with it at once.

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

1. Open `login.html` → **Ask to join**, enter your name, email, mobile number and the admin invite code from step 1.
2. Type the code from the email, then the SMS code sent to your mobile. With the admin code you are let in straight away.
3. From then on people can either:
   - **Ask to join** without a code: they confirm email and mobile by code, then appear in **Admin → Join requests**,
     where an admin or moderator approves them (an admin can also pick their role) or turns them down with a note they will see; or
   - join with an **invite code** from **Admin → Invites** (copy the link and send it on WhatsApp or email), which skips the wait.
   Turn **Anyone can ask to join** off in Site controls to go back to invite only.

Nothing is emailed to a person when they are approved; tell them yourself, or they see it next time they sign in.

## What the database enforces

| Rule | Where |
| --- | --- |
| Nothing works until both email and mobile number are verified (copied from Supabase Auth; members cannot set it themselves) | `sync_verification`, `is_active()` |
| A sign-up with an invite code needs a valid, unused, unexpired code (and the right email if the invite names one); without a code it is allowed only while join requests are open | `check_invite` trigger on `auth.users` |
| Without an invite the account starts as *pending*; pending and turned-down accounts can read only their own profile and cannot comment, upload or log activity | `handle_new_user`, `is_active()` |
| Anonymous sign-in works only with a demo pass that is on, not expired and not full; its guests are members while the pass is on, and lose access the moment it is switched off | `check_invite`, `handle_new_user`, `pass_ok()` in `is_active()` |
| Admins and moderators approve or turn down join requests; only an admin can give a role above member; who decided and when is stamped | `guard_profile`, `p_staff_decide` |
| Role comes from the invite; members cannot change their own role or status | `handle_new_user`, `guard_profile` |
| Members see their own items in any status and other members' items only once approved | `c_read` policy |
| New items always start as *pending*; editing your own item sends it back for review; approved items are locked | `guard_contribution` |
| Per-member hourly limit on new items (Admin → Site controls) | `guard_contribution` |
| Files go only into the member's own folder; others can open them only after approval | storage policies |
| Tracker entries are private to the member; staff can read them for the leaderboard | `a_own`, `a_staff` |
| At most 20 unresolved comments per member; comments are acknowledged before they can be resolved (deleted); overdue comments first | `guard_contribution`, `guard_comment_delete`, `overdue_guard` |
| Paused members cannot sign in, send items or log activity | `is_active()` in policies |
| Every sign-up, join request, approval, invite, review, role change and setting change is logged | `audit` table |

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

## Site voices: Krea Seed TTS 3.0 (read-aloud)

The site's read-aloud uses eight Krea Seed TTS 3.0 voices: a female and a male voice for Gujarati, Indian English, UK English and US English. The default is Gujarati female at 1.2x. Visitors compare and choose them on `voices.html`, or from the voice menu in the Listen box and the Vachanamrut reader.

1. Make an API key at <https://www.krea.ai> (account → API). Krea bills each sentence from your Krea credits.
2. In Supabase, go to **Edge Functions → Secrets → Add new secret**, name it `KREA_API_KEY` and paste the key.
3. The function `tts` is already deployed. Once the secret is saved, the voices start working.

The voices are set in `KREA_VOICES` in [`functions/tts/index.ts`](functions/tts/index.ts). After listening, you can pin a different Krea voice for any slot with a secret such as `KREA_VOICE_GU_M=<voice_id>`.
Krea has only female Gujarati voices (`hetal_gu`, `meera_gu`). Gujarati female uses `meera_gu` with the expressive `katha` style, because `hetal_gu` sounded flat. A request may also ask for `style: calm | katha | katha2`. The Gujarati male and Indian English male slots use an English male voice with an instruction to sound Indian, so check those two by ear first.

## Older option: Cartesia Sonic 3.6

Every read-aloud on the site (the Listen button, PORTO, the Vachanamrut reader, Learn and Play) uses **Cartesia Sonic 3.6 at 1.2x**
by default, through the edge function [`functions/tts`](functions/tts/index.ts). `site/voice.js` sends each sentence there and plays
the audio that comes back. The Cartesia API key stays in the function's secrets, so it is never in the public pages.
Until the key is set, or whenever the voice service fails, pages read with the device's own voices, as before.

1. Create a Cartesia account at <https://play.cartesia.ai>, choose a plan, and make an API key under **API keys**.
2. In Supabase: **Edge Functions → Secrets → Add new secret**, name `CARTESIA_API_KEY`, value = the key. (Or `supabase secrets set CARTESIA_API_KEY=...`.)
3. The function is deployed as `tts` with JWT checking off (`supabase functions deploy tts --no-verify-jwt`), since visitors who are not signed in listen too.

Optional secrets: `CARTESIA_VOICE_ID` (the default voice, for every language; default = the first Hindi voice in the library; set it to the project's own cloned voice once made),
`CARTESIA_VOICE_ID_MALE` and `CARTESIA_VOICE_ID_FEMALE` (the "Indian male" and "Indian female" choices in the voice menu; default = the first Hindi masculine / feminine library voice),
`CARTESIA_MODEL` (default `sonic-3.6`), `ALLOWED_ORIGINS` (default `https://hardyshah.github.io`), `TTS_PER_MINUTE` (default 40 per visitor).
Cartesia bills by characters spoken. Set a spending limit in the Cartesia dashboard. The site caches each sentence's audio in the browser for the visit.

The voice menu offers Sonic 3.6 (default), Sonic 3.6 Indian male, Sonic 3.6 Indian female and the device's own voices. Visitors can switch from the voice menu in the Listen box or the Vachanamrut reader; more voices will be added to
`ENGINES` in `site/voice.js`. To switch the site voice off entirely, set `voice: false` in `site/collab/config.js`.

### Making the voice sound natural

`site/voice.js` cleans each sentence before it is spoken. It removes emoji, links and arrows, reads Vachanamrut references the way satsangis say them (Gadhada III-39 becomes "Gadhada Antya 39", and ગ.પ્ર. ૧ becomes "ગઢડા પ્રથમ ૧"), and respells Gujarati names in English sentences (the `SAYAS` table) so they come out right. It also asks for a calm tone (`window.SP_VOICE_STYLE` changes it for one page) and leaves a short breath after each sentence.
Tune `SAYAS` by ear once the voice is live. For finer control, make a pronunciation dictionary in the Cartesia playground (play.cartesia.ai/pronunciation) and set its ID as the secret `CARTESIA_PRONUNCIATION_DICT_ID`.

## Mobile confirmation on or off

Admin → Site controls → **Members must confirm their mobile number** writes the setting `verify` = `{"phone": true|false}`.
While it is off, `phone_required()` is false, so `is_active()`, `is_staff()`, `is_admin()` and `is_resolver()` accept a confirmed email alone;
the join form's mobile field becomes optional, the SMS step and the "Mobile code" sign-in are hidden, and you still approve every new member.
Turn it on only after connecting an SMS sender (Authentication → Sign In / Providers → Phone). Members without a confirmed mobile then lose access until they confirm one.
