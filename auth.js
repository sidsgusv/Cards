(() => {
  const SUPABASE_URL = window.SUPABASE_URL || "https://YOUR_PROJECT_ID.supabase.co";
  const SUPABASE_ANON_KEY = window.SUPABASE_ANON_KEY || "YOUR_SUPABASE_ANON_KEY";
  const hasConfiguredCredentials =
    SUPABASE_URL !== "https://YOUR_PROJECT_ID.supabase.co" &&
    SUPABASE_ANON_KEY !== "YOUR_SUPABASE_ANON_KEY";

  const createClient = window.supabase?.createClient;
  const supabase = hasConfiguredCredentials && createClient
    ? createClient(SUPABASE_URL, SUPABASE_ANON_KEY)
    : null;

  function isSupabaseReady() {
    return Boolean(supabase);
  }

  async function registerUser({ name, email, password }) {
    if (!supabase) {
      return { data: null, error: new Error("Supabase credentials are not configured in supabase.config.js.") };
    }

    return supabase.auth.signUp({
      email,
      password,
      options: {
        data: {
          display_name: name
        }
      }
    });
  }

  async function loginUser({ email, password }) {
    if (!supabase) {
      return { data: null, error: new Error("Supabase credentials are not configured in supabase.config.js.") };
    }

    return supabase.auth.signInWithPassword({ email, password });
  }

  async function logoutUser() {
    if (!supabase) {
      return { error: new Error("Supabase credentials are not configured in supabase.config.js.") };
    }

    return supabase.auth.signOut();
  }

  async function getSession() {
    if (!supabase) {
      return { data: { session: null }, error: new Error("Supabase credentials are not configured in supabase.config.js.") };
    }

    return supabase.auth.getSession();
  }

  function onAuthStateChange(callback) {
    if (!supabase) {
      return {
        data: {
          subscription: {
            unsubscribe() {}
          }
        }
      };
    }

    return supabase.auth.onAuthStateChange((_event, session) => {
      callback(session);
    });
  }

  window.AuthService = {
    isSupabaseReady,
    registerUser,
    loginUser,
    logoutUser,
    getSession,
    onAuthStateChange
  };
})();
