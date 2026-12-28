# Vendored libraries for site/motion.js

- `gsap.min.js`, `ScrollTrigger.min.js` — GSAP 3.13.0 by GreenSock (https://gsap.com), from the npm package `gsap@3.13.0`.
  Free to use under the GSAP Standard "No Charge" License: https://gsap.com/standard-license
- three.js is not copied again: motion.js imports the copy already in `../murti-3d/lib/three.module.min.js` (r160, MIT).

# Sign-in library for site/collab/store.js

- `supabase-2.45.4.min.js` — supabase-js 2.45.4 (UMD build, `dist/umd/supabase.js` of the npm package `@supabase/supabase-js@2.45.4`), MIT licence: https://github.com/supabase/supabase-js/blob/master/LICENSE
  store.js loads this copy first and falls back to cdn.jsdelivr.net only if it fails.
