{
const C = window.SITE, $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => "&#" + c.charCodeAt(0) + ";");
const money = n => { n = Math.round(n * 100) / 100; return n.toLocaleString("en-US", { minimumFractionDigits: n % 1 ? 2 : 0 }) + " ₪"; };
const cartons = n => n === 1 ? "كرتون واحد" : n === 2 ? "كرتونان" : n >= 3 && n <= 10 ? n + " كراتين" : n + " كرتون";
const I = {
  no: '<circle cx="12" cy="12" r="9"/><path d="M8 12h8"/>', leaf: '<path d="M5 19c0-9 5-14 15-14 0 10-5 15-14 14M5 21c2-6 5-9 9-11"/>',
  seal: '<circle cx="12" cy="9" r="6"/><path d="M9 14l-2 7 5-3 5 3-2-7M10 9l1.500 1.500L14.500 7.500"/>', date: '<ellipse cx="12" cy="14" rx="5" ry="7"/><path d="M12 7c0-3 2-5 5-5M12 11v6"/>',
  truck: '<path d="M22 6H9v11h13zM9 10H5l-3 4v3h7"/><circle cx="6" cy="18" r="2"/><circle cx="17" cy="18" r="2"/>', chat: '<path d="M21 12a8.500 8.500 0 0 1-12.500 7.500L3 21l1.500-5A8.500 8.500 0 1 1 21 12z"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>', ok: '<path d="M5 13l5 5L20 6"/>'
};
const ic = k => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${I[k]}</svg>`;
$$("[data-i]").forEach(e => e.insertAdjacentHTML("afterbegin", ic(e.dataset.i)));

/* الحالة: محفوظة في متصفح الزبون فقط */
const KEY = "hijazi-order-1", blank = () => ({ cart: {}, step: 0, type: "", form: { pay: "cash" }, last: null });
let S = blank();
try { S = Object.assign(S, JSON.parse(localStorage.getItem(KEY) || "{}")); } catch (e) {}
for (const k in S.cart) S.cart[k] = S.cart[k] > 0 ? Math.min(C.maxCartons, Math.max(C.moq, S.cart[k])) : 0;
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} };

/* السعر: ينزل تدريجيا من price إلى minPrice كلما زادت الكمية */
const P = id => C.products.find(p => p.id === id);
const unit = (p, q) => Math.round((p.price - (p.price - p.minPrice) * (Math.min(Math.max(q, C.moq), C.maxCartons) - C.moq) / (C.maxCartons - C.moq)) * 10) / 10; // تقريب إلى 10 أغورات
const lines = () => C.products.filter(p => S.cart[p.id] > 0).map(p => ({ id: p.id, name: p.name, q: S.cart[p.id], u: unit(p, S.cart[p.id]) }));
function totals(l = lines()) {
  const n = l.reduce((s, i) => s + i.q, 0), sub = l.reduce((s, i) => s + i.q * i.u, 0), full = l.reduce((s, i) => s + i.q * P(i.id).price, 0);
  const del = !sub || sub >= C.freeDeliveryFrom ? 0 : C.deliveryFee;
  return { n, sub, del, saved: full - sub, total: sub + del };
}
const N = 25;
function slider(p, where) {
  return `<div class="ps" data-w="${p.id}"><div class="two"><div><small>المجموع</small><b class="tp"></b><small class="cq"></small></div><div><small>سعر الوحدة (كرتون)</small><b class="up"></b><small class="sv"></small></div></div>
  <div class="top"><span>الكمية</span><div class="st"><button type="button" data-d="1" aria-label="زيادة كرتون">+</button><input inputmode="numeric" id="n-${where}-${p.id}" aria-label="عدد الكراتين – ${esc(p.name)}"><button type="button" data-d="-1" aria-label="إنقاص كرتون">−</button></div></div>
  <div class="bars" aria-hidden="true">${Array.from({ length: N }, (_, i) => `<i style="height:${Math.round(100 - i * 70 / (N - 1))}%"></i>`).join("")}</div>
  <input type="range" id="r-${where}-${p.id}" min="${C.moq}" max="${C.maxCartons}" step="1" aria-label="اسحب لتغيير الكمية – ${esc(p.name)}">
  <div class="ends"><span>${cartons(C.moq)}<br><i> · </i>${money(p.price)}</span><span>${cartons(C.maxCartons)}<br><i> · </i>${money(p.minPrice)}</span></div>
  <button type="button" class="btn w add" data-a="toggle" data-v="${p.id}"></button></div>`;
}
const clearErr = () => ["#e", "#ce"].forEach(k => { const e = $(k); if (e) e.textContent = ""; });
function setQ(id, v) { S.cart[id] = Math.max(C.moq, Math.min(C.maxCartons, Math.round(+v) || 0)); save(); clearErr(); sync(); }
function sync() {
  $$("[data-w]").forEach(w => {
    const p = P(w.dataset.w), inCart = S.cart[p.id] > 0, q = S.cart[p.id] || C.moq, part = (q - C.moq) / (C.maxCartons - C.moq), u = unit(p, q), off = Math.round((1 - u / p.price) * 100);
    w.querySelector(".up").textContent = money(u); w.querySelector(".tp").textContent = money(q * u); w.querySelector(".cq").textContent = cartons(q);
    w.querySelector(".sv").textContent = off > 0 ? `وفّرت ${off}%` : "ينزل مع الكمية";
    const r = w.querySelector("[type=range]"), n = w.querySelector(".st input");
    r.value = q; r.style.setProperty("--p", part * 100 + "%"); r.setAttribute("aria-valuetext", `${cartons(q)}، ${money(u)} للكرتون`);
    if (document.activeElement !== n) n.value = q;
    const b = w.querySelector(".add"); b.textContent = inCart ? "✓ في الطلب · إزالة" : "أضف إلى الطلب"; b.classList.toggle("d", inCart); w.classList.toggle("off", !inCart);
    w.querySelectorAll(".bars i").forEach((b, i) => b.classList.toggle("on", i < Math.max(1, Math.ceil(part * N))));
  });
  const t = totals(), v = view();
  const s = $("#sum"); if (s) s.innerHTML = sumHtml(t);
  const onHome = v === "home", inQty = v === "order" && S.step === 3;
  $("#bar").hidden = !(t.n && onHome || inQty);
  document.body.classList.toggle("bar", !$("#bar").hidden);
  $("#bar b").textContent = money(t.sub);
  $("#bar small").textContent = cartons(t.n || 0) + (t.saved ? ` · وفّرت ${money(t.saved)}` : "");
  $("#barGo").textContent = inQty ? "التالي" : "أكمل الطلب";
}
const sumHtml = t => `<div><span>المنتجات (${cartons(t.n)})</span><span>${money(t.sub)}</span></div>
${t.saved ? `<div class="ok"><span>وفّرت بفضل الكمية</span><span>${money(t.saved)}</span></div>` : ""}
<div><span>التوصيل</span><span>${t.del ? money(t.del) : "مجاني"}</span></div>
<div class="t"><span>المجموع</span><span>${money(t.total)}</span></div>
${t.n ? `<div><span>معدّل سعر الوحدة (بدون التوصيل)</span><span>${money(t.sub / t.n)}</span></div>` : ""}
${t.del && t.sub ? `<p class="note">أضف ${money(C.freeDeliveryFrom - t.sub)} لتحصل على توصيل مجاني.</p>` : ""}`;
const sample = C.samplePrices ? '<p class="note">الأسعار ورسوم التوصيل تجريبية وليست نهائية.</p>' : "";

/* الأسئلة */
const TYPES = ["بقالة / ميني ماركت", "مخبز أو مقهى", "عطارة / محل تسالي", "سوبرماركت / شبكة", "غير ذلك"];
const opt = (a, v, html, on, multi) => `<button type="button" class="opt" data-a="${a}" data-v="${esc(v)}" aria-pressed="${!!on}">${html}${multi ? `<em>${on ? "✓" : ""}</em>` : ""}</button>`;
const Q = [
  () => `<h2>لمن الطلب؟</h2><div class="opts">${opt("who", "shop", "<span>لمحل أو مصلحة<small>طلب بالجملة بالكراتين</small></span>")}${opt("who", "private", "<span>لي وللعائلة<small>زبون خاص</small></span>")}</div>`,
  () => `<h2>ما نوع المحل؟</h2><div class="opts">${TYPES.map(t => opt("type", t, `<span>${t}</span>`, S.type === t)).join("")}</div>`,
  () => `<h2>أي منتجات تهمّك؟</h2><p class="note">يمكنك اختيار أكثر من منتج.</p><div class="opts">${C.products.map(p => opt("pick", p.id, `<img src="${p.img}" alt=""><span>${esc(p.name)}<small>${esc(p.desc)}</small></span>`, S.cart[p.id] > 0, 1)).join("")}</div><p class="err" id="e" role="alert"></p><button class="btn w" data-a="next">التالي</button>`,
  () => `<h2>كم كرتونا من كل منتج؟</h2><p>اسحب الشريط: كلما زادت الكمية نزل سعر الكرتون. يبدأ الشريط من الحد الأدنى: ${cartons(C.moq)} لكل منتج.</p>${lines().map(i => `<div class="box"><div class="row"><img src="${P(i.id).img}" alt=""><h3>${esc(i.name)}</h3></div><div style="margin-top:12px">${slider(P(i.id), "q")}</div></div>`).join("")}<div style="margin-top:14px">${sample}</div><p class="err" id="e" role="alert"></p>`,
  () => `<h2>إلى أين نوصّل؟</h2><div class="opts">${C.areas.map(a => opt("area", a, `<span>${a}</span>`, S.form.area === a)).join("")}</div>`
];
const PRIVATE = () => `<div class="done"><h2>أهلا وسهلا!</h2><p>البيع عبر الموقع للمحلات فقط. للزبائن الأفراد: تجدون منتجاتنا في طمرة – سوق نادر بقاعي.</p><div class="acts" style="justify-content:center;margin-top:20px"><a class="btn" href="#home">إلى الصفحة الرئيسية</a><button class="btn d" data-a="back">رجوع</button></div></div>`;
function drawOrder() {
  if (S.step > 2 && !lines().length) S.step = 2;
  $("#order").innerHTML = `<div class="in">${S.step === "private" ? PRIVATE() : `<div class="prog"><button class="lnk" data-a="back">رجوع</button><div><i style="width:${(S.step + 1) / Q.length * 100}%"></i></div><span>${S.step + 1} من ${Q.length}</span></div>${Q[S.step]()}${S.step < 3 && lines().length ? '<p style="text-align:center"><button class="lnk" data-a="skip">تخطَّ الأسئلة إلى إتمام الطلب</button></p>' : ""}`}</div>`;
}
const step = n => { S.step = n; save(); drawOrder(); sync(); scrollTo(0, 0); };

/* إتمام الطلب */
const F = [["shop", "اسم المحل", "text", "organization"], ["name", "اسم الشخص المسؤول", "text", "name"], ["phone", "رقم الهاتف", "tel", "tel"], ["tax", "رقم المشغّل المرخّص / ح.ف (اختياري)", "text", "off"], ["address", "البلدة والعنوان", "text", "street-address"]];
const PAY = { cash: ["نقدا عند التسليم", "تدفع عند استلام البضاعة"], card: ["بطاقة ائتمان", "تجريبي: الدفع الإلكتروني لم يُفعّل بعد، ولن يتم خصم أي مبلغ"] };
function drawCheckout() {
  const l = lines();
  $("#checkout").innerHTML = `<div class="in"><h2>إتمام الطلب</h2>${!l.length ? `<p style="margin:12px 0 20px">لم تختر منتجات بعد.</p><a class="btn" href="#order">ابدأ الطلب</a>` : `
  <div class="box">${l.map(i => `<div class="item"><div class="row"><img src="${P(i.id).img}" alt=""><h3>${esc(i.name)}</h3></div>${slider(P(i.id), "c")}</div>`).join("")}<p style="margin-top:10px"><button class="lnk" data-a="more">أضف منتجا آخر</button></p></div>
  <div class="box sum"><div id="sum" style="display:block;padding:0"></div>${sample}</div>
  <div class="box"><h3>تفاصيل المحل</h3>${F.map(([k, t, ty, ac]) => `<label class="f">${t}<input id="f-${k}" data-f="${k}" type="${ty}" autocomplete="${ac}" value="${esc(S.form[k])}"></label>`).join("")}
  <label class="f">منطقة التوصيل<select id="f-area" data-f="area"><option value="">اختر المنطقة</option>${C.areas.map(a => `<option ${S.form.area === a ? "selected" : ""}>${a}</option>`).join("")}</select></label>
  <label class="f">ملاحظات (اختياري)<textarea id="f-notes" data-f="notes" rows="2" placeholder="مثلا: ساعات استلام البضاعة">${esc(S.form.notes)}</textarea></label></div>
  <div class="box"><h3>طريقة الدفع</h3>${Object.entries(PAY).map(([k, [a, b]]) => `<label class="pay"><input type="radio" name="pay" data-f="pay" value="${k}" ${S.form.pay === k ? "checked" : ""}><span>${a}<small>${b}</small></span></label>`).join("")}</div>
  <p class="err" id="ce" role="alert"></p><button class="btn w" style="margin-top:16px" data-a="place">تأكيد الطلب</button>`}</div>`;
}
function place() {
  const t = totals(), bad = [];
  if (!t.n) bad.push("منتج واحد على الأقل");
  const need = { shop: "اسم المحل", name: "اسم الشخص المسؤول", phone: "رقم هاتف صحيح", address: "العنوان", area: "منطقة التوصيل" };
  let first;
  for (const k in need) {
    const v = String(S.form[k] || "").trim(), no = k === "phone" ? !/^(0|972)\d{8,9}$/.test(v.replace(/\D/g, "")) : !v, el = $("#f-" + k);
    el.setAttribute("aria-invalid", no); if (no) { bad.push(need[k]); first = first || el; }
  }
  if (bad.length) { $("#ce").textContent = "ينقص: " + bad.join("، "); if (first) first.focus(); return; }
  const d = new Date(), z = n => String(n).padStart(2, "0");
  S.last = { no: `${z(d.getDate())}${z(d.getMonth() + 1)}-${z(d.getHours())}${z(d.getMinutes())}${z(d.getSeconds())}`, l: lines(), t, f: { ...S.form }, type: S.type };
  S.cart = {}; S.step = 0; save(); location.hash = "done";
}
function message(o) {
  return [`طلب جديد من الموقع – رقم ${o.no}`, C.samplePrices ? "(الأسعار تجريبية)" : null, "", ...o.l.map(i => `• ${i.name}: ${cartons(i.q)} × ${money(i.u)} = ${money(i.q * i.u)}`), "", `التوصيل: ${o.t.del ? money(o.t.del) : "مجاني"}`, `المجموع: ${money(o.t.total)}`, "", `المحل: ${o.f.shop}${o.type ? ` (${o.type})` : ""}`, `المسؤول: ${o.f.name}`, `هاتف: ${o.f.phone}`, o.f.tax ? `مشغّل / ح.ف: ${o.f.tax}` : null, `العنوان: ${o.f.address} – ${o.f.area}`, `الدفع: ${PAY[o.f.pay][0]}`, o.f.notes ? `ملاحظات: ${o.f.notes}` : null].filter(x => x !== null).join("\n");
}
function drawDone() {
  const o = S.last;
  $("#done").innerHTML = `<div class="in done">${!o ? `<h2>لا يوجد طلب</h2><a class="btn" style="margin-top:16px" href="#order">ابدأ الطلب</a>` : `<div class="c">${ic("ok")}</div><h2>طلبك جاهز للإرسال</h2><p>رقم الطلب <b dir="ltr">${o.no}</b></p><p>بقيت خطوة واحدة: اضغط الزر ليصلنا الطلب في واتساب.</p>
  <a class="btn g w" style="margin-top:14px" id="wa" target="_blank" rel="noopener" href="https://wa.me/${C.whatsapp}?text=${encodeURIComponent(message(o))}">${ic("chat")}أرسل الطلب في واتساب</a>
  <div class="box sum">${o.l.map(i => `<div><span>${esc(i.name)} · ${cartons(i.q)} × ${money(i.u)}</span><span>${money(i.q * i.u)}</span></div>`).join("")}<div><span>التوصيل</span><span>${o.t.del ? money(o.t.del) : "مجاني"}</span></div><div class="t"><span>المجموع</span><span>${money(o.t.total)}</span></div></div>
  <p><button class="lnk" data-a="edit">تعديل الطلب</button> <a class="lnk" href="#home">الصفحة الرئيسية</a></p>`}</div>`;
}

/* الصفحات */
const view = () => ["order", "checkout", "done"].includes(location.hash.slice(1)) ? location.hash.slice(1) : "home";
function show() {
  const v = view();
  for (const k of ["home", "order", "checkout", "done"]) $("#" + k).hidden = k !== v;
  document.body.classList.toggle("inflow", v !== "home");
  $("#menu").classList.remove("on"); $("#burger").setAttribute("aria-expanded", false);
  if (v === "order") drawOrder(); if (v === "checkout") drawCheckout(); if (v === "done") drawDone();
  sync();
  const a = v === "home" && location.hash.length > 1 && location.hash !== "#home" && document.getElementById(location.hash.slice(1));
  a ? a.scrollIntoView() : scrollTo({ top: 0, behavior: "instant" });
}
addEventListener("hashchange", show);
function next() {
  if ((S.step === 2 || S.step === 3) && !lines().length) return $("#e").textContent = "اختر منتجا واحدا على الأقل.";
  step(S.step + 1);
}
const A = {
  who: v => step(v === "shop" ? 1 : "private"), type: v => { S.type = v; step(2); }, next,
  pick: v => { S.cart[v] = S.cart[v] > 0 ? 0 : C.moq; save(); const y = scrollY; drawOrder(); sync(); scrollTo({ top: y, behavior: "instant" }); $(`#order [data-v="${v}"]`).focus({ preventScroll: true }); },
  area: v => { S.form.area = v; S.step = 0; save(); location.hash = "checkout"; },
  toggle: v => { S.cart[v] = S.cart[v] > 0 ? 0 : C.moq; save(); clearErr(); if (view() === "checkout") drawCheckout(); sync(); },
  back: () => S.step === "private" ? step(0) : S.step ? step(S.step - 1) : location.hash = "home",
  skip: () => location.hash = "checkout", more: () => { S.step = 2; save(); location.hash = "order"; }, place,
  edit: () => { S.last.l.forEach(i => S.cart[i.id] = i.q); save(); location.hash = "checkout"; }
};
document.addEventListener("click", e => {
  const b = e.target.closest("[data-a]"); if (b) return A[b.dataset.a](b.dataset.v);
  const d = e.target.closest("[data-d]"); if (d) { const id = d.closest("[data-w]").dataset.w; setQ(id, (S.cart[id] || C.moq) + +d.dataset.d); }
});
document.addEventListener("input", e => {
  const w = e.target.closest("[data-w]"); if (w) { if (e.target.type === "range") setQ(w.dataset.w, e.target.value); return; }
  if (e.target.dataset.f) { S.form[e.target.dataset.f] = e.target.value; e.target.removeAttribute("aria-invalid"); clearErr(); save(); }
});
document.addEventListener("change", e => { const w = e.target.closest(".st") && e.target.closest("[data-w]"); if (w) setQ(w.dataset.w, e.target.value.replace(/\D/g, "")); });
document.addEventListener("focusout", e => { if (e.target.closest(".st")) setTimeout(sync); });
$("#barGo").onclick = () => view() === "order" ? next() : location.hash = "checkout";
$("#burger").onclick = () => $("#burger").setAttribute("aria-expanded", $("#menu").classList.toggle("on"));

/* أسئلة شائعة */
const FAQ = [
  ["كم الأسعار؟", `السعر حسب الكمية: كل كرتون إضافي ينزّل سعر الكرتون. اسحب الشريط تحت أي منتج وسترى السعر فورا.`],
  ["ما الحد الأدنى للطلب؟", `${cartons(C.moq)} من كل منتج تختاره.`],
  ["كم يكلّف التوصيل؟", `مجاني للطلبات من ${money(C.freeDeliveryFrom)} فما فوق. تحت هذا المبلغ ${money(C.deliveryFee)}${C.samplePrices ? " (رسوم تجريبية)" : ""}.`],
  ["إلى أين توصّلون؟", C.areas.join("، ") + "."],
  ["كيف أدفع؟", "نقدا عند التسليم. الدفع ببطاقة الائتمان سيُضاف قريبا."],
  ["أنا زبون خاص، أين أشتري؟", "تجدون منتجاتنا في طمرة – سوق نادر بقاعي."]
];
$("#faq").innerHTML = FAQ.map(([q, a]) => `<details name="faq"><summary>${q}</summary><p>${a}</p></details>`).join("");
$("#ask").onclick = () => $("#dlg").showModal();
$("#dlg").onclick = e => { if (e.target === $("#dlg") || e.target.closest("[data-x]")) $("#dlg").close(); };
$$("[data-wa]").forEach(a => a.href = `https://wa.me/${C.whatsapp}?text=${encodeURIComponent("مرحبا، عندي سؤال عن منتجاتكم")}`);
$$("[data-ph]").forEach(a => { a.href = "tel:+" + C.whatsapp; a.textContent = C.phoneText; });
$("#cards").innerHTML = C.products.map(p => `<article class="card"><img src="${p.img}" alt="${esc(p.name)}" loading="lazy"><div><h3>${esc(p.name)}</h3><p>${esc(p.desc)}</p><div class="tags">${p.tags.map(t => `<span>${t}</span>`).join("")}</div>${slider(p, "h")}</div></article>`).join("");
$("#sample").innerHTML = sample;
$("#fMoq").textContent = C.moq; $("#fMoqL").textContent = (C.moq >= 3 && C.moq <= 10 ? "كراتين" : "كرتون") + " – الحد الأدنى لكل منتج"; $("#fFree").textContent = money(C.freeDeliveryFrom); $("#fAreas").textContent = C.areas.length; $("#fList").textContent = C.areas.join("، ");
show();
}
