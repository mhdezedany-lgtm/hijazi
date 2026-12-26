/* Shop area: sign-up, sign-in, details, waiting for approval, own orders. Approval and prices are decided on the server.
   Form contents live only in the fields themselves: passwords are never kept or drawn again. */
window.shopAccount = ({ api, esc, money, put, ic, cat, amount, refresh, reorder, cartFull, wa, onOut }) => {
  const $ = s => document.querySelector(s);
  let user = null, ready = false, syncing = false, mode = "in", edit = false, orders = null, ordersFailed = false, loading = false, sure = 0, back = "";
  const ST = { new: "مؤكد", preparing: "قيد التجهيز", ready: "جاهز", out: "في الطريق", delivered: "تم التسليم", cancelled: "ملغى" };
  const ERR = [[/invalid login/i, "البريد أو كلمة المرور غير صحيحة."], [/not confirmed/i, "أكّد بريدك أولا: افتح الرابط في الرسالة التي أرسلناها إليك."], [/already registered|already been registered/i, "هذا البريد مسجل. ادخل بكلمة المرور."], [/different from the old/i, "اختر كلمة مرور مختلفة عن القديمة."], [/password/i, "كلمة المرور ضعيفة. اكتب 8 أحرف على الأقل، حروفا وأرقاما."], [/rate limit|too many|security purposes/i, "محاولات كثيرة. انتظر قليلا وحاول مرة أخرى."], [/valid.*email|email.*invalid/i, "البريد غير صحيح."], [/bad_phone/, "رقم الهاتف غير صحيح."], [/bad_name/, "اكتب اسم المحل."], [/session|jwt|login_required/i, "انتهت الجلسة. ادخل من جديد."]];
  const say = e => ERR.find(([r]) => r.test(e.message))?.[1] || "لم ننجح في ذلك. تحقق من الاتصال وحاول مرة أخرى.";
  const field = (k, t, type, ac, v = "", more = "") => `<label class="f">${t}<input id="r-${k}" name="${k}" type="${type}" autocomplete="${ac}" value="${esc(v)}" ${type === "email" || type === "tel" || type === "password" ? 'dir="ltr"' : ""} ${more}></label>`;
  const eye = '<label class="chk"><input type="checkbox" data-eye>إظهار كلمة المرور</label>';
  const form = (k, inner, btn) => `<form class="box" data-acc="${k}" novalidate>${inner}<p class="err" role="alert"></p><button class="btn w">${btn}</button></form>`;
  const google = () => SITE.google ? `<div class="or">أو</div><button class="btn d w" data-ac="google">المتابعة مع Google</button><p class="err" id="ge" role="alert"></p>` : "";

  function guest() {
    if (mode === "sent") return `<div class="box"><h3>راجع بريدك</h3><p>أرسلنا رسالة إلى <bdi>${esc(back)}</bdi>. افتح الرابط فيها لتكمل. قد تصل إلى البريد غير المرغوب.</p><p class="note" style="margin-top:8px">إذا كان عندك حساب من قبل، ادخل بكلمة المرور أو اطلب كلمة جديدة.</p><button class="btn d" style="margin-top:16px" data-ac="in">إلى الدخول</button></div>`;
    if (mode === "forgot") return form("forgot", `<h3>كلمة مرور جديدة</h3><p>اكتب بريدك ونرسل لك رابطا.</p>${field("email", "البريد الإلكتروني", "email", "email", "", "required")}`, "أرسل الرابط") + '<p><button class="lnk" data-ac="in">رجوع إلى الدخول</button></p>';
    const up = mode === "up";
    return `<p>${up ? "أنشئ حسابا، اكتب تفاصيل محلك، ونعتمدك لتظهر لك أسعار الجملة." : "ادخل لترى أسعار الجملة وطلباتك السابقة."}</p><div class="sw2"><button data-ac="in" aria-pressed="${!up}">دخول</button><button data-ac="up" aria-pressed="${up}">محل جديد</button></div>`
      + form(up ? "up" : "in", field("email", "البريد الإلكتروني", "email", "email", "", "required") + field("password", up ? "كلمة مرور جديدة (8 أحرف على الأقل)" : "كلمة المرور", "password", up ? "new-password" : "current-password", "", "required") + eye, up ? "إنشاء حساب" : "دخول") + google()
      + `<p class="links">${up ? "" : '<button class="lnk" data-ac="forgot">نسيت كلمة المرور؟</button>'}<button class="lnk" data-a="kind" data-v="home">أشتري للبيت</button></p>`;
  }
  function details() {
    const m = cat().me || {}, A = cat().areas;
    return form("details", `<h3>تفاصيل المحل</h3>${field("business", "اسم المحل", "text", "organization", m.business_name, 'maxlength="120" required')}${field("contact", "اسم صاحب المحل أو المسؤول", "text", "name", m.contact_name, 'maxlength="120"')}${field("phone", "رقم الهاتف", "tel", "tel", m.phone, "required")}
      <label class="f">البلدة<select id="r-area" name="area"><option value="">بلدة أخرى (اكتبها في العنوان)</option>${A.map(a => `<option value="${a.id}" ${a.id === m.area_id ? "selected" : ""}>${esc(a.name)}</option>`).join("")}</select></label>${field("address", "العنوان", "text", "street-address", m.address, 'maxlength="300"')}`, m.business_name ? "حفظ التفاصيل" : "إرسال للاعتماد") + (edit ? '<p><button class="lnk" data-ac="keep">رجوع بدون تغيير</button></p>' : "");
  }
  const out = '<p class="links"><button class="lnk" data-ac="out">تسجيل الخروج</button></p>';
  function list() {
    if (ordersFailed) return '<p>تعذر تحميل الطلبات.</p><button class="btn d" data-ac="orders">حاول مرة أخرى</button>';
    if (!orders) { if (!loading) loadOrders(); return '<p role="status">جار تحميل الطلبات…</p>'; }
    if (!orders.length) return '<p>لا توجد طلبات بعد. طلبك الأول سيظهر هنا، ويمكنك تكراره بضغطة.</p>';
    return orders.map(o => `<article class="mo"><div class="row"><h4>طلب <bdi>${o.id}</bdi> · ${new Date(o.created_at).toLocaleDateString("en-GB", { timeZone: "Asia/Jerusalem" })}</h4><span class="pill">${o.status === "new" && !o.confirmed ? "بانتظار التأكيد" : ST[o.status] || ""}</span></div><p>${o.items.map(i => `${esc(i.name)} · ${amount(i.id, i.units)}`).join("<br>")}</p>${o.cancel_reason ? `<p class="note">سبب الإلغاء: ${esc(o.cancel_reason)}</p>` : ""}<div class="row"><b>${money(+o.total)}</b><button class="btn d" data-ac="again" data-v="${o.id}">${sure === o.id ? "يستبدل السلة الحالية. متأكد؟" : "اطلبه مرة أخرى"}</button></div></article>`).join("");
  }
  function draw() {
    $("#sh").textContent = user ? "حساب المحل" : "دخول المحلات"; const c = cat(), st = c?.customer_status;
    put($("#acc"), !SITE.shops ? `<div class="box"><h3>أسعار الجملة للمحلات</h3><p>تسجيل المحلات في الموقع سيُفتح قريبا. حتى ذلك الحين راسلنا باسم المحل والبلدة، ونجيبك عن أسعار الجملة.</p><div class="acts" style="margin-top:18px"><a class="btn g" target="_blank" rel="noopener" href="${esc(wa("مرحبا، عندي محل وأريد أسعار الجملة"))}">${ic("chat")}راسلنا في واتساب</a><button class="btn d" data-a="kind" data-v="home">أشتري للبيت</button></div></div>`
      : !ready ? '<p role="status">جار التحميل…</p>'
      : mode === "bad" ? '<div class="box"><h3>الرابط غير صالح</h3><p>انتهت صلاحية الرابط أو استُعمل من قبل. اطلب رابطا جديدا.</p><button class="btn" style="margin-top:16px" data-ac="forgot">كلمة مرور جديدة</button> <button class="btn d" style="margin-top:16px" data-ac="in">دخول</button></div>'
      : !user ? guest()
      : mode === "recover" ? form("newpass", `<h3>اختر كلمة مرور جديدة</h3>${field("password", "كلمة مرور جديدة (8 أحرف على الأقل)", "password", "new-password", "", "required")}${eye}`, "حفظ كلمة المرور")
      : syncing || !c ? '<p role="status">جار التحميل…</p>'
      : !st || edit && st === "pending" ? details() + out
      : st === "pending" ? `<div class="box"><h3>طلبك قيد المراجعة</h3><p>وصلتنا تفاصيل «${esc(c.me.business_name)}». نعتمد المحل بعد مراجعته، وتظهر أسعار الجملة هنا وفي المنتجات تلقائيا.</p><p class="note" style="margin-top:8px">حتى الاعتماد ترى أسعار المفرّق ويمكنك الشراء بها.</p><div class="acts" style="margin-top:18px"><a class="btn g" target="_blank" rel="noopener" href="${esc(wa(`مرحبا، سجّلت محل «${c.me.business_name}» في الموقع وأنتظر الاعتماد`))}">${ic("chat")}أخبرنا في واتساب</a><button class="btn d" data-ac="edit">تعديل التفاصيل</button></div></div>${out}`
      : st === "blocked" ? `<div class="box"><h3>الحساب موقوف</h3><p>أسعار الجملة غير متاحة لهذا الحساب. راسلنا للاستفسار.</p><a class="btn g" style="margin-top:18px" target="_blank" rel="noopener" href="${esc(wa("مرحبا، حساب محلي في الموقع موقوف"))}">${ic("chat")}واتساب</a></div>${out}`
      : `<div class="box"><h3>أهلا ${esc(c.me.business_name)}</h3><p>أسعار الجملة تظهر لك الآن في كل المنتجات. الطلب بالكراتين.</p><a class="btn" style="margin-top:16px" href="#products">إلى المنتجات</a></div><div class="box"><h3>طلباتي</h3>${list()}</div>${out}`);
  }
  // An answer that arrives after someone else signed in is dropped
  async function loadOrders() { const who = user?.id; loading = true; try { const l = await api.orders(); if (who === user?.id) { orders = l; ordersFailed = false; } } catch (e) { if (who === user?.id) ordersFailed = !orders; } loading = false; draw(); }
  const enter = open => { if (open !== false && user && cat()?.customer_status === "approved") loadOrders(); };
  const go = m => { mode = m; edit = false; draw(); $("#acc input,#acc button")?.focus(); };
  const DO = {
    in: () => go("in"), up: () => go("up"), forgot: () => go("forgot"), edit: () => { edit = true; draw(); $("#r-business")?.focus(); }, keep: () => { edit = false; draw(); }, orders: loadOrders,
    out: async () => { await api.signOut().catch(() => {}); }, google: async () => { try { await api.google(); } catch (e) { $("#ge").textContent = say(e); } },
    again: v => { const o = orders.find(x => x.id === +v); if (!o) return; if (cartFull() && sure !== o.id) { sure = o.id; draw(); return; } sure = 0; reorder(o); }
  };
  document.addEventListener("click", e => { const b = e.target.closest("[data-ac]"); if (b) DO[b.dataset.ac](b.dataset.v); });
  document.addEventListener("change", e => { if ("eye" in e.target.dataset) e.target.closest("form").querySelectorAll('[name="password"]').forEach(i => i.type = e.target.checked ? "text" : "password"); });
  document.addEventListener("submit", async e => {
    const f = e.target.closest("[data-acc]"); if (!f) return; e.preventDefault(); const b = f.querySelector("button.btn"), er = f.querySelector(".err"), k = f.dataset.acc, v = Object.fromEntries(new FormData(f)); if (b.disabled) return;
    const bad = {}; if ("email" in v && !/^\S+@\S+\.\S+$/.test(v.email.trim())) bad.email = "اكتب بريدا صحيحا."; if ("password" in v && v.password.length < (k === "in" ? 1 : 8)) bad.password = k === "in" ? "اكتب كلمة المرور." : "كلمة المرور قصيرة. اكتب 8 أحرف على الأقل.";
    if (k === "details") { if (v.business.trim().length < 2) bad.business = "اكتب اسم المحل."; if (!/^(\+?972|0)\d{8,9}$/.test(v.phone.replace(/[^\d+]/g, ""))) bad.phone = "رقم الهاتف غير صحيح."; }
    f.querySelectorAll("input").forEach(i => i.toggleAttribute("aria-invalid", false) || (bad[i.name] && i.setAttribute("aria-invalid", "true"))); er.textContent = Object.values(bad).join(" "); if (Object.keys(bad).length) return f.querySelector(`[name="${Object.keys(bad)[0]}"]`).focus();
    b.disabled = true; const mail = v.email?.trim();
    try {
      if (k === "in") await api.signIn(mail, v.password);
      if (k === "up") { const s = await api.signUp(mail, v.password); if (!s) { back = mail; go("sent"); } }
      if (k === "forgot") { await api.reset(mail); back = mail; go("sent"); }
      if (k === "newpass") { await api.setPassword(v.password); mode = "in"; draw(); }
      if (k === "details") { await api.register({ business_name: v.business, contact_name: v.contact, phone: v.phone, area_id: v.area ? +v.area : null, address: v.address }); edit = false; await refresh(); draw(); $("#sh").focus(); }
    } catch (x) { console.error(x); er.textContent = say(x); }
    b.disabled = false;
  });
  // {event, user}: once at the start, then on every sign-in and sign-out, also from another tab
  if (SITE.shops) api.onAuth(async ({ event, user: u }) => {
    const was = user, first = !ready; user = u; ready = true;
    if (event === "RECOVER" && u) mode = "recover"; else if (event === "BAD") mode = "bad";
    if (event === "RECOVER" || event === "BAD" || event === "RETURNED") location.hash = "shop";
    if ((was?.id || "") !== (u?.id || "")) { orders = null; sure = 0; if (was && !u) { mode = "in"; edit = false; onOut(); } if (!first || u) { syncing = true; draw(); await refresh(); syncing = false; } }
    draw(); enter(location.hash === "#shop");
  });
  return { draw, enter, signedIn: () => !!user };
};
