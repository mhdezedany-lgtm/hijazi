/* Everything the shop asks the server. Prices, promotions and totals are decided there. */
window.shopApi = (() => {
  // Links from our emails and from Google come back with #access_token=… or #error=…; read before the client clears it
  const back = new URLSearchParams(location.hash.slice(1)), home = location.origin + location.pathname;
  const sb = supabase.createClient(SITE.url, SITE.key, { auth: { storageKey: "hijazi-shop-auth", flowType: "implicit" } });
  const rpc = async (name, args) => { const { data, error } = await sb.rpc(name, args); if (error) throw error; return data; };
  const auth = async p => { const { data, error } = await p; if (error) throw error; return data; };
  return {
    returned: back.has("access_token") || back.has("error"),
    signIn: (email, password) => auth(sb.auth.signInWithPassword({ email, password })),
    // null = the email must be confirmed first
    signUp: async (email, password) => (await auth(sb.auth.signUp({ email, password, options: { emailRedirectTo: home } }))).session,
    google: () => auth(sb.auth.signInWithOAuth({ provider: "google", options: { redirectTo: home } })),
    reset: email => auth(sb.auth.resetPasswordForEmail(email, { redirectTo: home })),
    setPassword: password => auth(sb.auth.updateUser({ password })),
    signOut: () => auth(sb.auth.signOut({ scope: "local" })),
    register: d => rpc("register_business", d),
    orders: () => rpc("my_orders"),
    // The client must not be called from inside its own event, so every event is passed on a moment later
    onAuth(cb) {
      let first = true;
      sb.auth.onAuthStateChange((ev, s) => {
        if (ev === "TOKEN_REFRESHED" || ev === "USER_UPDATED") return;
        let event = ev === "PASSWORD_RECOVERY" ? "RECOVER" : ev;
        if (first && back.has("error")) event = "BAD"; else if (first && back.has("access_token")) event = back.get("type") === "recovery" ? "RECOVER" : s ? "RETURNED" : "BAD"; first = false;
        setTimeout(() => cb({ event, user: s?.user ? { id: s.user.id, email: s.user.email } : null }), 0);
      });
    },
    catalog: () => rpc("catalog"),
    quote: (items, area) => rpc("quote", { items, area }),
    order: (items, contact) => rpc("place_order", { items, contact }),
    // The message says only "something changed"; on (re)connect we ask too, in case one was missed.
    onChange(cb) { sb.channel("catalog").on("broadcast", { event: "changed" }, cb).subscribe(s => { if (s === "SUBSCRIBED") cb(); }); }
  };
})();
