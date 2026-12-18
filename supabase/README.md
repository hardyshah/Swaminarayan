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

## PORTO smart answers (optional)

PORTO, the assistant on every page (`site/porto/porto.js`), works without any server: it reads pages aloud,
opens and reads the books, finds references in the books, kirtans and bhajans, and takes feedback.
To let it also understand questions in any language and answer in that language, deploy the edge function:

1. `supabase functions deploy porto --no-verify-jwt` (visitors who are not signed in can ask too; the function limits each visitor to 12 questions a minute).
2. `supabase secrets set ANTHROPIC_API_KEY=<your key> ALLOWED_ORIGIN=https://hardyshah.github.io`
   (get a key at https://console.anthropic.com; each question costs a fraction of a US cent).
3. In `site/collab/config.js` set `portoAI: true` (the Supabase URL and anon key must be filled in too).

Questions, the first part of the page text and the book passages PORTO found are sent to the function, and from it to Anthropic's API, to write the answer. Nothing else about the visitor is sent.
