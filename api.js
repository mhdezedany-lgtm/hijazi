/* Everything the shop asks the server. Prices, promotions and totals are decided there. */
window.shopApi = (() => {
  const sb = supabase.createClient(SITE.url, SITE.key, { auth: { persistSession: false, autoRefreshToken: false } });
  const rpc = async (name, args) => { const { data, error } = await sb.rpc(name, args); if (error) throw error; return data; };
  return {
    catalog: () => rpc("catalog"),
    quote: (items, area) => rpc("quote", { items, area }),
    order: (items, contact) => rpc("place_order", { items, contact }),
    // The message says only "something changed"; on (re)connect we ask too, in case one was missed.
    onChange(cb) { sb.channel("catalog").on("broadcast", { event: "changed" }, cb).subscribe(s => { if (s === "SUBSCRIBED") cb(); }); }
  };
})();
