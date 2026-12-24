{
const C = window.SITE, api = window.shopApi, $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => "&#" + c.charCodeAt(0) + ";");
const src = u => /^(https:\/\/|img\/)/.test(u || "") ? esc(u) : "img/logo.webp";
const money = n => { n = Math.round(n * 100) / 100; return `<bdi dir="ltr">${n.toLocaleString("en-US", { minimumFractionDigits: n % 1 ? 2 : 0 })} ₪</bdi>`; };
const count = (n, one, two, few, many) => n === 1 ? one : n === 2 ? two : n >= 3 && n <= 10 ? `${n} ${few}` : `${n} ${many}`;
const boxes = n => count(n, "علبة واحدة", "علبتان", "علب", "علبة"), cartons = n => count(n, "كرتونة واحدة", "كرتونتان", "كراتين", "كرتونة");
const DAYS = ["الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"];
const I = {
  no: '<circle cx="12" cy="12" r="9"/><path d="M8 12h8"/>', leaf: '<path d="M5 19c0-9 5-14 15-14 0 10-5 15-14 14M5 21c2-6 5-9 9-11"/>',
  seal: '<circle cx="12" cy="9" r="6"/><path d="M9 14l-2 7 5-3 5 3-2-7M10 9l1.500 1.500L14.500 7.500"/>', date: '<ellipse cx="12" cy="14" rx="5" ry="7"/><path d="M12 7c0-3 2-5 5-5M12 11v6"/>',
  truck: '<path d="M22 6H9v11h13zM9 10H5l-3 4v3h7"/><circle cx="6" cy="18" r="2"/><circle cx="17" cy="18" r="2"/>', chat: '<path d="M21 12a8.500 8.500 0 0 1-12.500 7.500L3 21l1.500-5A8.500 8.500 0 1 1 21 12z"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>', ok: '<path d="M5 13l5 5L20 6"/>', shop: '<path d="M4 10v10h16V10M3 10l2-6h14l2 6a3 3 0 0 1-6 0 3 3 0 0 1-6 0 3 3 0 0 1-6 0zM10 20v-5h4v5"/>', home: '<path d="M3 11l9-8 9 8M6 9v11h12V9M10 20v-6h4v6"/>'
};
const ic = k => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${I[k]}</svg>`;
$$("[data-i]").forEach(e => e.insertAdjacentHTML("afterbegin", ic(e.dataset.i)));

/* Saved in the customer's browser only: cart (in boxes), who they are, contact details, and the total they last saw */
const KEY = "hijazi-shop-2", FORM = { get: "delivery", area: "", name: "", phone: "", address: "", notes: "" };
let S = { cart: {}, kind: "", form: FORM, seen: null, last: null, req: null };
try { const old = JSON.parse(localStorage.getItem(KEY) || "{}"); S = { ...S, ...old, form: { ...FORM, ...old.form } }; } catch (e) {}
S.cart = Object.fromEntries(Object.entries(S.cart || {}).filter(([, n]) => Number.isInteger(n) && n > 0));
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} };

let CAT = null, raw = "", failed = false;            // catalog from the server
let QT = null, waiting = false, quoteFailed = false; // server total for the cart
let changed = null, gone = [], sending = false, err = "";

const P = id => CAT?.products.find(p => p.id === id);
const step = p => CAT.business ? p.pack_size : 1, MAX = 10000;
const qty = (p, q) => CAT.business ? cartons(q / p.pack_size) : boxes(q);
const unit = (p, q) => Number(p.steps.filter(s => s.from <= Math.max(q, 1)).at(-1).price);
const items = () => (CAT?.products || []).filter(p => S.cart[p.id] > 0).map(p => ({ id: p.id, units: S.cart[p.id] }));
const areaId = () => S.form.get === "delivery" && S.form.area ? +S.form.area : null;

/* Redraw only when the content changed, and keep the place of someone who is typing */
function put(el, html) {
  if (!el || el.drawn === html) return; const a = document.activeElement, id = el.contains(a) ? a.id : "", sel = id && a.type === "text" ? [a.selectionStart, a.selectionEnd] : null;
  el.innerHTML = el.drawn = html; const n = id && document.getElementById(id); if (n) { n.focus({ preventScroll: true }); if (sel) try { n.setSelectionRange(...sel); } catch (e) {} }
}

/* ---- product card and quantity ---- */
function range(p, i) {
  const s = p.steps, k = CAT.business ? p.pack_size : 1, a = Math.ceil(s[i].from / k), b = s[i + 1] ? Math.ceil(s[i + 1].from / k) - 1 : 0, name = CAT.business ? "كرتونة" : "علبة", few = CAT.business ? "كراتين" : "علب";
  return !b ? `من ${a} ${a <= 10 && a > 2 ? few : name} وأكثر` : a === b ? `${a} ${name}` : `${a}–${b} ${b <= 10 ? few : name}`;
}
function stepper(p, where) {
  const q = S.cart[p.id] || 0, id = `${where}-${esc(p.id)}`, k = step(p);
  return `<div class="top"><span>${CAT.business ? "الكراتين" : "العلب"}</span><div class="st"><button type="button" id="u-${id}" data-a="more" data-v="${esc(p.id)}" aria-label="زيادة – ${esc(p.name)}" ${q + k > MAX ? "disabled" : ""}>+</button><input type="text" inputmode="numeric" id="n-${id}" data-q="${esc(p.id)}" value="${q / k}" aria-label="الكمية – ${esc(p.name)}"><button type="button" id="d-${id}" data-a="less" data-v="${esc(p.id)}" aria-label="إنقاص – ${esc(p.name)}">−</button></div></div>`;
}
function widget(p) {
  const q = S.cart[p.id] || 0, u = unit(p, q || step(p)), pack = unit(p, p.pack_size) * p.pack_size, at = p.steps.filter(s => s.from <= (q || step(p))).length - 1;
  return `<div class="two"><div><small>سعر العلبة</small><b>${money(u)}</b></div><div>${q ? `<small>${qty(p, q)}</small><b>${money(u * q)}</b>` : `<small>كرتونة ${p.pack_size} علبة</small><b>${money(pack)}</b>`}</div></div>
  ${p.steps.length > 1 ? `<ul class="steps" aria-label="السعر حسب الكمية">${p.steps.map((s, i) => { const next = p.steps[i + 1]; return CAT.business && next && Math.ceil(next.from / p.pack_size) <= Math.ceil(s.from / p.pack_size) ? "" : `<li class="${i === at ? "on" : ""}"><span>${range(p, i)}</span><b>${money(s.price)}</b></li>`; }).join("")}</ul>` : ""}
  ${CAT.promotions.filter(o => o.products.includes(p.id)).map(o => `<p class="offer">${offer(o)}</p>`).join("")}
  ${!p.available ? '<p class="out">غير متوفر حاليا</p>' : q ? stepper(p, "h") : `<button type="button" class="btn w add" id="a-${esc(p.id)}" data-a="add" data-v="${esc(p.id)}">أضف إلى السلة</button>`}`;
}
const offer = o => `كل ${boxes(o.qty)} ${o.total_price != null ? `بـ ${money(o.total_price)}` : `بخصم ${+o.percent}%`}`;
function setQ(id, v) {
  const p = P(id); if (!p || sending) return; const k = step(p), q = Math.max(0, Math.min(Math.floor(MAX / k), Math.round(+v) || 0)) * k;
  if (q) S.cart[id] = q; else delete S.cart[id]; err = ""; S.req = null; save(); requote(true); draw();
}

/* ---- totals: always from the server ---- */
let turn = 0, timer, byUser = false;
function requote(user) {
  byUser ||= user; const my = ++turn; clearTimeout(timer);
  if (!items().length) { QT = null; waiting = quoteFailed = byUser = false; changed = null; S.seen = null; save(); return; }
  waiting = true; timer = setTimeout(async () => {
    try {
      const q = await api.quote(items(), areaId()); if (my !== turn) return;
      // The customer changed the cart: the new total is what they asked for. Otherwise a price moved and they must agree to it.
      if (byUser) { if (changed) changed = {}; } else if (S.seen != null && q.total !== S.seen) changed = { from: changed ? changed.from : S.seen, to: q.total };
      if (changed && changed.from === q.total) changed = null;
      QT = q; quoteFailed = false; S.seen = q.total; save();
    } catch (e) {
      if (my !== turn) return; QT = null; quoteFailed = true; const m = String(e.message);
      if (/bad_area/.test(m)) { S.form.area = ""; save(); waiting = false; return load(true); }
      if (/unavailable|whole_cartons/.test(m) && Date.now() - lastLoad > 2000) load(true);
    }
    waiting = byUser = false; draw();
  }, user ? 200 : 0);
}

/* ---- catalog: loaded at start, on every change signal, when the page comes back, and once a minute ---- */
let loading = false, again = false, lastLoad = 0, soon;
async function load(force) {
  if (loading) { again = true; return; } loading = true;
  try {
    const c = await api.catalog(), s = JSON.stringify(c); failed = false; lastLoad = Date.now();
    if (s !== raw || force) {
      const names = Object.fromEntries((CAT?.products || []).map(p => [p.id, p.name])); raw = s; CAT = c;
      for (const id of Object.keys(S.cart)) {
        const p = P(id); if (!p || !p.available) { gone.push(p?.name || names[id] || "منتج"); delete S.cart[id]; }
        else if (S.cart[id] % step(p)) S.cart[id] = Math.ceil(S.cart[id] / step(p)) * step(p);
      }
      if (S.form.area && !CAT.areas.some(a => a.id === +S.form.area)) S.form.area = "";
      if (S.form.get === "delivery" && !CAT.areas.length) S.form.get = "pickup";
      save(); requote(false);
    }
  } catch (e) { console.error(e); failed = !CAT; }
  loading = false; draw(); if (again) { again = false; load(); }
}
// Signals can come in bursts, and anyone could send one: at most one request every 3 seconds, spread between visitors.
const signal = () => { soon ||= setTimeout(() => { soon = 0; load(); }, Math.max(lastLoad + 3000 - Date.now(), 0) + 200 + Math.random() * 600); };

/* ---- drawing ---- */
const view = () => ["cart", "shop", "done"].includes(location.hash.slice(1)) ? location.hash.slice(1) : "home";
function draw() {
  const n = items().reduce((s, i) => s + i.units, 0), v = view(), stop = CAT && !CAT.accepting_orders;
  put($("#notice"), [CAT?.notice && esc(CAT.notice), stop && "لا نستقبل طلبات جديدة حاليا. يمكنك تصفح المنتجات والأسعار."].filter(Boolean).map(t => `<p>${t}</p>`).join("")); $("#notice").hidden = !$("#notice").drawn;
  $$("[data-n]").forEach(e => e.textContent = n ? ` (${n})` : "");
  if (v === "home") home(); if (v === "cart") cart(); if (v === "done") done();
  $("#bar").hidden = !(n && ["home", "shop"].includes(v)); document.body.classList.toggle("bar", !$("#bar").hidden);
  if (n && CAT) put($("#barT"), `<b class="${waiting ? "old" : ""}">${QT ? money(QT.subtotal) : "…"}</b><small>${CAT.business ? cartons(items().reduce((s, i) => s + i.units / P(i.id).pack_size, 0)) : boxes(n)}${QT && +QT.discount ? ` · وفّرت ${money(QT.discount)}` : ""}</small>`);
}
function home() {
  if (!CAT) return put($("#cards"), failed ? '<div class="box state"><p>تعذر تحميل المنتجات. تحقق من الاتصال بالإنترنت.</p><button class="btn" data-a="retry">حاول مرة أخرى</button></div>' : '<p class="state" role="status">جار تحميل المنتجات والأسعار…</p>');
  // Pictures stay in place; only the price part under them is redrawn.
  put($("#cards"), CAT.products.map(p => `<article class="card"><img src="${src(p.img)}" alt="${esc(p.name)}" loading="lazy"><div><h3>${esc(p.name)}</h3><p>${esc(p.desc)}</p><div class="tags">${p.tags.map(t => `<span>${esc(t)}</span>`).join("")}</div><div class="ps" data-w="${esc(p.id)}"></div></div></article>`).join("") || '<p class="state">لا توجد منتجات حاليا</p>');
  $$("#cards [data-w]").forEach(w => put(w, widget(P(w.dataset.w))));
  $("#offers").hidden = !CAT.promotions.length;
  put($("#offerList"), CAT.promotions.map(o => `<article class="box"><h3>${esc(o.name)}</h3><p class="big">${offer(o)}</p><p>${o.products.map(id => esc(P(id)?.name)).join("، ")}</p>${o.products.length > 1 ? '<p class="note">يمكن الخلط بين هذه المنتجات.</p>' : ""}${o.ends_on ? `<p class="note">حتى ${esc(o.ends_on.split("-").reverse().join("/"))}</p>` : ""}</article>`).join(""));
  $("#kindNote").hidden = CAT.business || S.kind !== "shop";
  const pack = CAT.products[0]?.pack_size || 12, a = CAT.areas;
  put($("#facts"), `<div><b>${pack}</b>علبة في الكرتونة. المحلات تطلب كراتين كاملة</div>${CAT.free_delivery_from != null ? `<div><b>${money(CAT.free_delivery_from)}</b>توصيل مجاني ابتداء منها</div>` : ""}${a.length ? `<div><b>${a.length}</b><span>${a.length === 1 ? "بلدة توصيل" : "بلدات توصيل"}: ${a.map(x => esc(x.name)).join("، ")}</span></div>` : ""}`);
  faq();
}
const changeBox = () => (gone.length ? `<div class="alert" role="alert"><p>لم يعد متوفرا وحذفناه من السلة: ${gone.map(esc).join("، ")}</p><button class="lnk" data-a="seen">حسنا</button></div>` : "")
  + (changed ? `<div class="alert" role="alert"><p><b>تغيّر المجموع.</b> ${changed.from != null ? `كان ${money(changed.from)} وأصبح ${money(changed.to)}.` : `المجموع الآن ${QT ? money(QT.total) : "…"}.`}</p><button class="btn" id="agree" data-a="agree">موافق على المجموع الجديد</button></div>` : "");
function cart() {
  if (!CAT) return put($("#cItems"), failed ? '<p>تعذر تحميل السلة.</p><button class="btn" data-a="retry">حاول مرة أخرى</button>' : '<p role="status">جار التحميل…</p>');
  const L = items(), some = L.length > 0, f = S.form, areas = CAT.areas, a = areas.find(x => x.id === +f.area), line = id => QT?.items.find(i => i.id === id);
  put($("#cAlert"), changeBox());
  put($("#cItems"), some ? L.map(i => { const p = P(i.id), l = line(i.id); return `<div class="item"><div class="row"><img src="${src(p.img)}" alt=""><div><h3>${esc(p.name)}</h3><p class="note">${money(unit(p, i.units))} للعلبة${CAT.business ? ` · ${money(unit(p, i.units) * p.pack_size)} للكرتونة` : ""}</p></div><b class="lt">${l && l.units === i.units ? money(l.line_total) : "…"}</b></div><div class="ps">${stepper(p, "c")}</div></div>`; }).join("") + '<p style="margin-top:10px"><a class="lnk" href="#products">أضف منتجا آخر</a></p>' : '<p>السلة فارغة.</p><a class="btn" style="margin-top:16px" href="#products">تصفح المنتجات</a>');
  $$("#cGet,#cSum,#cPay").forEach(e => e.hidden = !some); if (!some) return;
  put($("#cGet"), `<h3>الاستلام</h3>${areas.length ? `<label class="pay"><input type="radio" id="g1" name="get" data-f="get" value="delivery" ${f.get === "delivery" ? "checked" : ""}><span>توصيل إلى البيت أو المحل<small>${areas.map(x => `${esc(x.name)} ${+x.fee ? money(x.fee) : "مجاني"}`).join("، ")}</small></span></label>` : ""}
  <label class="pay"><input type="radio" id="g2" name="get" data-f="get" value="pickup" ${f.get === "pickup" ? "checked" : ""}><span>استلام ذاتي<small>بدون رسوم. نتفق معك على المكان والموعد</small></span></label>
  ${f.get === "delivery" ? `<label class="f">البلدة<select id="f-area" data-f="area"><option value="">اختر البلدة</option>${areas.map(x => `<option value="${x.id}" ${x.id === +f.area ? "selected" : ""}>${esc(x.name)}</option>`).join("")}</select></label>${a?.days.length ? `<p class="note" style="margin-top:8px">أيام التوصيل: ${a.days.map(d => DAYS[d]).join("، ")}</p>` : ""}` : ""}`);
  const free = CAT.free_delivery_from, needArea = f.get === "delivery" && !a;
  put($("#cSum"), quoteFailed ? '<p>تعذر حساب المجموع.</p><button class="btn d" data-a="retry">حاول مرة أخرى</button>' : !QT ? '<p role="status">جار حساب المجموع…</p>' : `<div class="lines ${waiting ? "old" : ""}">${QT.items.map(i => `<div><span>${esc(i.name)} · ${boxes(i.units)}</span><span>${money(i.line_total)}</span></div>`).join("")}
  ${+QT.discount ? `<div class="ok"><span>${QT.promotions.map(o => `${esc(o.name)}${o.times > 1 ? ` ×${o.times}` : ""}`).join("، ")}</span><span>− ${money(QT.discount)}</span></div>` : ""}
  <div><span>${f.get === "pickup" ? "استلام ذاتي" : "التوصيل"}</span><span>${needArea ? "اختر البلدة" : +QT.delivery_fee ? money(QT.delivery_fee) : "مجاني"}</span></div><div class="t"><span>المجموع${needArea ? " قبل التوصيل" : ""}</span><span id="total">${money(QT.total)}</span></div></div>
  ${CAT.prices_include_vat ? '<p class="note">الأسعار تشمل ضريبة القيمة المضافة.</p>' : ""}${f.get === "delivery" && free != null && +QT.subtotal < free ? `<p class="note">أضف ${money(free - QT.subtotal)} لتحصل على توصيل مجاني.</p>` : ""}`);
  put($("#cPay"), !CAT.accepting_orders ? '<h3>الطلبات متوقفة</h3><p>لا نستقبل طلبات جديدة حاليا. سلتك محفوظة على هذا الجهاز.</p>'
    : !CAT.online_payment ? `<h3>إتمام الطلب</h3><p>أرسل طلبك في واتساب، ونرد عليك لتأكيده والاتفاق على الدفع.</p>
    ${QT && !waiting && !changed && !needArea ? `<a class="btn g w" id="waOrder" style="margin-top:14px" target="_blank" rel="noopener" href="${esc(waOrder())}">${ic("chat")}إرسال الطلب في واتساب</a>` : `<button class="btn g w" style="margin-top:14px" disabled>${changed ? "وافق على المجموع الجديد أولا" : needArea ? "اختر البلدة أولا" : "جار حساب المجموع…"}</button>`}
    <button class="btn w" id="payOff" style="margin-top:12px" disabled>الدفع في الموقع غير متاح حاليا</button>`
    : `<h3>تفاصيلك</h3>${[["name", "الاسم الكامل", "name"], ["phone", "رقم الهاتف", "tel"], ...(f.get === "delivery" ? [["address", "العنوان في البلدة", "street-address"]] : [])].map(([k, t, ac]) => `<label class="f">${t}<input type="text" id="f-${k}" data-f="${k}" autocomplete="${ac}" ${k === "phone" ? 'inputmode="tel" dir="ltr"' : ""} maxlength="${k === "address" ? 300 : 120}" value="${esc(f[k])}"></label>`).join("")}
    <label class="f">ملاحظات (اختياري)<textarea id="f-notes" data-f="notes" rows="2" maxlength="500">${esc(f.notes)}</textarea></label>
    <p class="err" id="ce" role="alert">${esc(err)}</p><button class="btn w" id="place" style="margin-top:16px" data-a="place" ${sending || waiting || changed || !QT ? "disabled" : ""}>${sending ? "جار إرسال الطلب…" : changed ? "وافق على المجموع الجديد أولا" : "متابعة إلى الدفع"}</button>`);
}
// Until a payment company is connected: the order as a WhatsApp message that the customer sends. It is not saved in the panel.
function waOrder() {
  const n = x => Math.round(x * 100) / 100 + " ₪", a = CAT.areas.find(x => x.id === areaId());
  const t = ["مرحبا، أريد أن أطلب:", ...QT.items.map(i => `• ${i.name} – ${CAT.business ? cartons(i.units / P(i.id).pack_size) : boxes(i.units)}: ${n(i.line_total)}`), ...(+QT.discount ? [`خصم (${QT.promotions.map(o => o.name).join("، ")}): −${n(QT.discount)}`] : []), a ? `توصيل إلى ${a.name}: ${+QT.delivery_fee ? n(QT.delivery_fee) : "مجاني"}` : "استلام ذاتي", `المجموع: ${n(QT.total)}`];
  return `https://wa.me/${String(CAT.whatsapp || C.whatsapp).replace(/\D/g, "")}?text=${encodeURIComponent(t.join("\n"))}`;
}
const FAIL = { closed: "لا نستقبل طلبات جديدة حاليا.", payment_closed: "الدفع في الموقع لم يُفتح بعد.", bad_name: "اكتب الاسم الكامل.", bad_phone: "رقم الهاتف غير صحيح.", bad_address: "اكتب العنوان.", bad_area: "اختر البلدة من جديد.", too_many_orders: "وصلتنا عدة طلبات من هذا الرقم. حاول بعد ساعة أو راسلنا.", unavailable: "أحد المنتجات لم يعد متوفرا.", price_changed: "" };
async function place() {
  if (sending || waiting || changed || !QT) return; const f = S.form, bad = [];
  const no = { area: f.get === "delivery" && !f.area, name: f.name.trim().length < 2, phone: !/^(\+?972|0)\d{8,9}$/.test(f.phone.replace(/[^\d+]/g, "")), address: f.get === "delivery" && f.address.trim().length < 2 }, T = { area: "البلدة", name: "الاسم", phone: "رقم هاتف صحيح", address: "العنوان" };
  for (const k in no) { const el = $("#f-" + k); if (el) el.setAttribute("aria-invalid", no[k]); if (no[k]) bad.push(k); }
  if (bad.length) { err = "ينقص: " + bad.map(k => T[k]).join("، "); $("#ce").textContent = err; $("#f-" + bad[0]).focus(); return; }
  sending = true; err = ""; S.req ||= crypto.randomUUID(); save(); draw();
  try {
    const o = await api.order(items(), { name: f.name, phone: f.phone, fulfilment: f.get, area_id: areaId(), address: f.get === "delivery" ? f.address : "", notes: f.notes, payment: "online", expected_total: QT.total, request_id: S.req });
    S.last = { no: o.order, total: o.total, items: o.items.map(i => ({ name: i.name, units: i.units })) }; S.cart = {}; S.seen = S.req = null; S.form.notes = ""; QT = null; sending = false; save(); location.hash = "done";
  } catch (e) {
    console.error(e); sending = false; const k = Object.keys(FAIL).find(x => String(e.message).startsWith(x)); err = k ? FAIL[k] : "لم يتم إرسال الطلب. تحقق من الاتصال وحاول مرة أخرى."; load(true);
  }
  draw();
}
function done() {
  const o = S.last;
  put($("#done"), `<div class="in done">${!o ? '<h2>لا يوجد طلب</h2><a class="btn" style="margin-top:16px" href="#products">تصفح المنتجات</a>' : `<div class="c">${ic("ok")}</div><h2>وصلنا طلبك</h2><p>رقم الطلب <b dir="ltr">${esc(o.no)}</b></p><p>الطلب بانتظار الدفع، ونبدأ تجهيزه بعد إتمامه.</p><div class="box sum">${o.items.map(i => `<div><span>${esc(i.name)}</span><span>${boxes(+i.units)}</span></div>`).join("")}<div class="t"><span>المجموع</span><span>${money(o.total)}</span></div></div><p><a class="lnk" href="#home">الصفحة الرئيسية</a></p>`}</div>`);
}
function faq() {
  const a = CAT.areas, tiers = CAT.products.some(p => p.steps.length > 1), Q = [
    ["كم الأسعار؟", tiers ? "السعر مكتوب تحت كل منتج، وينزل حسب الكمية كما في الجدول." : "السعر مكتوب تحت كل منتج."],
    ["ما الحد الأدنى للطلب؟", "للبيت: علبة واحدة. للمحلات: كرتونة كاملة."],
    ["إلى أين توصّلون؟", a.length ? a.map(x => `${esc(x.name)} (${+x.fee ? money(x.fee) : "مجاني"})`).join("، ") + ". ويمكن الاستلام الذاتي." : "حاليا استلام ذاتي فقط."],
    ["كيف أدفع؟", CAT.online_payment ? "ببطاقة الائتمان في الموقع." : "الدفع في الموقع غير متاح حاليا. أرسل طلبك من السلة في واتساب ونتفق معك على الدفع."],
    ["عندي محل، كيف أحصل على أسعار الجملة؟", "دخول المحلات إلى الموقع سيُفتح قريبا. حتى ذلك الحين راسلنا في واتساب."]
  ]; put($("#faq"), Q.map(([q, t]) => `<details name="faq"><summary>${q}</summary><p>${t}</p></details>`).join(""));
}

/* ---- pages and actions ---- */
function show() {
  const v = view(); for (const k of ["home", "cart", "shop", "done"]) $("#" + k).hidden = k !== v;
  document.body.classList.toggle("inflow", v !== "home"); $("#menu").classList.remove("on"); $("#burger").setAttribute("aria-expanded", false); draw();
  const a = v === "home" && location.hash.length > 1 && location.hash !== "#home" && document.getElementById(location.hash.slice(1));
  a ? a.scrollIntoView() : scrollTo({ top: 0, behavior: "instant" });
}
addEventListener("hashchange", show);
const A = {
  add: v => { setQ(v, 1); $(`#u-h-${CSS.escape(v)}`)?.focus({ preventScroll: true }); }, more: v => setQ(v, (S.cart[v] || 0) / step(P(v)) + 1),
  less: v => { const card = view() === "home"; setQ(v, (S.cart[v] || 0) / step(P(v)) - 1); if (card && !S.cart[v]) $(`#a-${CSS.escape(v)}`)?.focus({ preventScroll: true }); },
  retry: () => { failed = quoteFailed = false; draw(); load(true); }, agree: () => { changed = null; draw(); $("#place")?.focus({ preventScroll: true }); }, seen: () => { gone = []; draw(); }, place,
  kind: v => { S.kind = v; save(); $("#entry").close(); if (v === "shop") location.hash = "shop"; else if (view() === "shop") location.hash = "home"; draw(); }, choose: () => { $("#menu").classList.remove("on"); $("#entry").showModal(); }
};
document.addEventListener("click", e => { const b = e.target.closest("[data-a]"); if (b && !b.disabled) A[b.dataset.a](b.dataset.v); });
document.addEventListener("input", e => { const k = e.target.dataset.f; if (!k) return; S.form[k] = e.target.value; e.target.removeAttribute("aria-invalid"); err = ""; if ($("#ce")) $("#ce").textContent = ""; save(); if (k === "get" || k === "area") { requote(true); draw(); } });
document.addEventListener("change", e => { const el = e.target, id = el.dataset.q; if (!id) return; setQ(id, el.value.replace(/[٠-٩]/g, d => "٠١٢٣٤٥٦٧٨٩".indexOf(d)).replace(/\D/g, "")); if (el.isConnected && P(id)) el.value = (S.cart[id] || 0) / step(P(id)); });
$("#burger").onclick = () => $("#burger").setAttribute("aria-expanded", $("#menu").classList.toggle("on"));
$("#ask").onclick = () => $("#dlg").showModal();
$("#dlg").onclick = e => { if (e.target === $("#dlg") || e.target.closest("[data-x]")) $("#dlg").close(); };
$("#entry").addEventListener("cancel", () => { S.kind ||= "home"; save(); });
$$("[data-wa]").forEach(a => a.href = `https://wa.me/${C.whatsapp}?text=${encodeURIComponent(a.dataset.wa || "مرحبا، عندي سؤال عن منتجاتكم")}`);
$$("[data-ph]").forEach(a => { a.href = "tel:+" + C.whatsapp; a.textContent = C.phoneText; });
show(); if (!S.kind && view() === "home") $("#entry").showModal();
load(); api.onChange(signal);
document.addEventListener("visibilitychange", () => { if (!document.hidden && Date.now() - lastLoad > 3000) load(); });
setInterval(() => { if (!document.hidden && !sending) load(); }, 60000);
}
