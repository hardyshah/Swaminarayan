/* Collaboration backend settings.
   Leave both blank to run in DEMO mode (everything stays in this browser only, nothing is shared).
   To go live: create a free Supabase project, run supabase/schema.sql in its SQL editor,
   then paste the Project URL and the "anon public" key below (see supabase/README.md).
   The anon key is meant to be public; the database's row-level security rules are what protect the data. */
window.SPC_CONFIG = {
  supabaseUrl: "https://oawsvljjdtbmraqypbnh.supabase.co",
  supabaseAnonKey: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im9hd3N2bGpqZHRibXJhcXlwYm5oIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTc1MTQ4NTQsImV4cCI6MjExMzA5MDg1NH0.Aq4RYlUFt_iuv3xmit44lajwh9xb0fB_KKHJIvAwNrQ",
  storageBucket: "uploads",
  /* PORTO smart answers: true once supabase/functions/porto is deployed with an Anthropic API key (supabase/README.md). */
  portoAI: false
};
