/* عافية — واجهة الموقع */
(function () {
  "use strict";

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  const STORAGE_UNLOCK = "afia_unlock";
  const STORAGE_WEIGHTS = "afia_weights_v1";
  const DAY_NAMES_AR = ["الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"];

  const state = {
    plan: null,
    payload: null,
    unlockCode: safeGet(STORAGE_UNLOCK) || "",
    premiumDay: 0,
    submitting: false,
    meal: null,
    foodsLoaded: false,
    exerciseGuideLoaded: false,
  };

  const form = $("#plan-form");
  const mealForm = $("#meal-form");
  const mealResult = $("#meal-result");
  const mealError = $("#meal-error");
  const submitBtn = $("#submit-btn");
  const formError = $("#form-error");
  const result = $("#result");
  const resultBody = $("#result-body");
  const modal = $("#modal");
  const codeForm = $("#code-form");
  const toastEl = $("#toast");

  /* ---------- Helpers ---------- */
  function safeGet(key) {
    try { return window.localStorage.getItem(key); } catch { return null; }
  }
  function safeSet(key, value) {
    try { window.localStorage.setItem(key, value); } catch { /* private mode */ }
  }
  function safeRemove(key) {
    try { window.localStorage.removeItem(key); } catch { /* private mode */ }
  }
  function esc(value) {
    return String(value ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }
  function fmt(n) {
    const v = Math.round(Number(n) || 0);
    return new Intl.NumberFormat("en-US").format(v);
  }
  function fmt1(n) {
    const v = Math.round((Number(n) || 0) * 10) / 10;
    return Number.isInteger(v) ? String(v) : v.toFixed(1);
  }
  function todayKey() {
    const d = new Date();
    const p = (x) => String(x).padStart(2, "0");
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
  }
  function prettyDate(key) {
    const d = new Date(`${key}T12:00:00`);
    if (Number.isNaN(d.getTime())) return key;
    return `${DAY_NAMES_AR[d.getDay()]} ${d.getDate()}/${d.getMonth() + 1}`;
  }
  let toastTimer = null;
  function toast(message) {
    toastEl.textContent = message;
    toastEl.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove("show"), 3200);
  }
  function showFormError(message) {
    formError.textContent = message;
    formError.hidden = false;
    formError.scrollIntoView({ behavior: "smooth", block: "center" });
  }
  function hideFormError() {
    formError.hidden = true;
    formError.textContent = "";
  }

  /* ---------- Payload ---------- */
  function collectPayload() {
    const fd = new FormData(form);
    const picked = $$("#dislike-chips input:checked").map((i) => i.value);
    const typed = String(fd.get("dislikesOther") || "")
      .split(/[،,\n]/)
      .map((s) => s.trim())
      .filter(Boolean);
    const dislikes = Array.from(new Set([...picked, ...typed]));
    return {
      sex: fd.get("sex") || "male",
      age: Number(fd.get("age")),
      heightCm: Number(fd.get("heightCm")),
      weightKg: Number(fd.get("weightKg")),
      activity: fd.get("activity") || "sedentary",
      goal: fd.get("goal") || "maintain",
      daysPerWeek: Number(fd.get("daysPerWeek")),
      place: fd.get("place") || "home",
      preferences: {
        dislikes,
        mealsPerDay: Number(fd.get("mealsPerDay") || 3),
        fasting: fd.get("fasting") || "none",
      },
    };
  }

  async function requestPlan(payload) {
    const headers = { "content-type": "application/json" };
    if (state.unlockCode) headers["x-afia-unlock"] = state.unlockCode;
    let res;
    try {
      res = await fetch("/api/plan", { method: "POST", headers, body: JSON.stringify(payload) });
    } catch {
      throw new Error("مش قادرين نوصل للسيرفر. اتأكد من النت وجرّب تاني.");
    }
    let data = null;
    try { data = await res.json(); } catch { data = null; }
    if (!res.ok || !data || data.ok === false) {
      const fallback = res.status === 400
        ? "في حاجة في البيانات محتاجة تتظبط. راجع الأرقام وجرّب تاني."
        : "حصلت مشكلة وحنا بنحسب خطتك. جرّب تاني بعد شوية.";
      const message = (data && (data.error || (Array.isArray(data.errors) ? data.errors.join(" ") : ""))) || fallback;
      throw new Error(message);
    }
    return data;
  }

  /* ---------- Render: summary ---------- */
  function profileChips(p) {
    const sexAr = p.sex === "male" ? "ذكر" : "أنثى";
    const goalAr = { fatLoss: "تخسيس دهون", maintain: "تثبيت الوزن", muscleGain: "بناء عضل" }[p.goal] || "";
    const actAr = { sedentary: "نشاط قاعد", light: "نشاط خفيف", moderate: "نشاط متوسط", high: "نشاط عالي" }[p.activity] || "";
    const parts = [sexAr, `${fmt(p.age)} سنة`, `${fmt1(p.heightCm)} سم`, `${fmt1(p.weightKg)} كجم`, actAr, goalAr];
    return parts.map((t) => `<span class="profile-chip">${esc(t)}</span>`).join("");
  }

  function renderSummaryCard(plan) {
    const s = plan.summary;
    let rate;
    if (s.direction < 0) {
      rate = `خطة آمنة: <b>نزول حوالي ${fmt1(s.weeklyRateKg)} كجم في الأسبوع</b> (حوالي ${fmt1(s.weeklyRatePct)}٪ من وزنك).`;
    } else if (s.direction > 0) {
      rate = `خطة آمنة: <b>زيادة حوالي ${fmt1(s.weeklyRateKg)} كجم في الأسبوع</b> (حوالي ${fmt1(s.weeklyRatePct)}٪ من وزنك).`;
    } else {
      rate = `سعراتك اليومية على قد احتياجك، <b>من غير نزول ولا زيادة</b>.`;
    }
    const notes = (s.notes || []).map((n) => `<li>${esc(n)}</li>`).join("");
    return `<section class="card summary-card">
      <div class="result-top">
        <div>
          <span class="eyebrow">خطتك جاهزة</span>
          <h2 class="result-title">${esc(s.goalLabelAr)}</h2>
        </div>
        <div class="profile-chips">${profileChips(plan.profile)}</div>
      </div>
      <div class="calorie-hero">
        <div>
          <div class="hero-label">هدفك اليومي</div>
          <div class="num">${fmt(s.targetCalories)}</div>
          <div class="hero-unit">سعرة حرارية في اليوم</div>
        </div>
        <div class="hero-side">
          <div class="mini-stat"><span>احتياجك اليومي</span><b>${fmt(s.tdee)} سعرة</b></div>
          <div class="mini-stat"><span>جسمك بيحرق وهو مرتاح</span><b>${fmt(s.bmr)} سعرة</b></div>
          <div class="mini-stat"><span>كتلة الجسم</span><b>${fmt1(s.bmi)} · ${esc(s.bmiLabelAr)}</b></div>
        </div>
      </div>
      <p class="rate-line">${rate}</p>
      ${notes ? `<ul class="notes">${notes}</ul>` : ""}
      <p class="soft-note">${esc(plan.meta.disclaimer)}</p>
    </section>`;
  }

  function renderMacrosCard(plan) {
    const m = plan.summary.macros;
    const row = (key, label, grams, pct) => `<div class="macro-row">
      <div class="macro-top">
        <span class="macro-name"><i class="dot ${key}"></i>${label}</span>
        <span class="macro-grams">${fmt1(grams)} جم</span>
        <span class="macro-pct">${fmt(pct)}٪</span>
      </div>
      <div class="bar"><span class="bar-fill ${key}" style="width:${Math.min(100, Math.max(2, Number(pct) || 0))}%"></span></div>
    </div>`;
    return `<section class="card">
      <div class="card-head"><h3>ماكروز اليوم</h3><span class="badge free">مجاني</span></div>
      <div class="macros">
        ${row("protein", "بروتين", m.proteinG, m.pct.protein)}
        ${row("carbs", "كارب", m.carbsG, m.pct.carbs)}
        ${row("fat", "دهون", m.fatG, m.pct.fat)}
      </div>
      <p class="soft-note">بروتين ${fmt1(m.proteinPerKg)} جم لكل كجم من وزنك، ودهون ${fmt1(m.fatPerKg)} جم لكل كجم، والباقي كارب.</p>
    </section>`;
  }

  /* ---------- Render: meals ---------- */
  function portionThumb(it, size) {
    if (!it.portionImage) return "";
    const cls = size === "sm" ? "food-thumb sm" : "food-thumb";
    return `<img class="${cls}" src="${esc(it.portionImage)}" alt="صورة تقريبية لـ100 جم ${esc(it.nameAr)}" width="46" height="46" loading="lazy">`;
  }
  function portionLine(it) {
    if (!it.portionAr) return "";
    return `<small class="item-portion">${esc(it.portionAr)}${it.portionApprox ? " · تقريبي" : ""}</small>`;
  }

  function itemsHtml(items) {
    return `<div class="items">${items.map((it) => `<div class="item">
      ${portionThumb(it, "sm")}
      <span class="item-name">${esc(it.nameAr)}${it.approxAr ? `<small>${esc(it.approxAr)}</small>` : ""}${portionLine(it)}</span>
      <span class="item-qty">${fmt(it.grams)} جم</span>
      <span class="item-kcal">${fmt(it.kcal)} سعرة</span>
    </div>`).join("")}</div>`;
  }

  function mealHtml(meal, open) {
    const alt = meal.alternative;
    return `<details class="meal"${open ? " open" : ""}>
      <summary class="meal-head">
        <span class="meal-slot"><span class="slot-name">${esc(meal.nameAr)}</span><span class="slot-hint">${esc(meal.hintAr || "")}</span></span>
        <span class="meal-main"><b>${esc(meal.titleAr)}</b><span class="meal-meta">${fmt(meal.kcal)} سعرة · بروتين ${fmt1(meal.proteinG)} جم</span></span>
        <span class="chev" aria-hidden="true">▾</span>
      </summary>
      <div class="meal-body">
        ${itemsHtml(meal.items)}
        <div class="meal-total">
          <span>سعرات الوجبة: <b>${fmt(meal.kcal)}</b> من حوالي ${fmt(meal.targetKcal)}</span>
          <span>بروتين <b>${fmt1(meal.proteinG)}</b> · كارب <b>${fmt1(meal.carbsG)}</b> · دهون <b>${fmt1(meal.fatG)}</b></span>
        </div>
        ${alt ? `<details class="alt">
          <summary><span>بديل الوجبة: ${esc(alt.titleAr)}</span><span class="chev" aria-hidden="true">▾</span></summary>
          ${itemsHtml(alt.items)}
          <p class="alt-note">البديل محسوب على نفس سعرات الوجبة تقريبًا (${fmt(alt.kcal)} سعرة)، فتقدر تبدل براحتك.</p>
        </details>` : ""}
      </div>
    </details>`;
  }

  function renderDay1Card(plan) {
    const day = plan.free.day1Meals;
    const notes = plan.free.notes || [];
    return `<section class="card">
      <div class="card-head">
        <div>
          <h3>خطة اليوم الأول</h3>
          <p class="sub">${esc(day.labelAr)} · إجمالي ${fmt(day.totals.kcal)} سعرة من هدف ${fmt(plan.summary.targetCalories)} تقريبًا</p>
        </div>
        <span class="badge free">مجاني</span>
      </div>
      ${notes.length ? `<ul class="notes small">${notes.map((n) => `<li>${esc(n)}</li>`).join("")}</ul>` : ""}
      <div class="meals">${day.meals.map((m) => mealHtml(m, true)).join("")}</div>
      <p class="soft-note">الكميات بالجرام بعد الطهي. لو مش لاقي مكوّن، استخدم بديل الوجبة. جرّب باقي الأيام كاملة مع عافية بلس.</p>
    </section>`;
  }

  /* ---------- Render: workout ---------- */
  function renderWorkoutCard(plan) {
    const w = plan.free.workout;
    state.exercises = {};
    const days = w.days.map((d) => `<article class="workout-day">
      <header>
        <span class="day-pill">${esc(d.dayOfWeekAr)}</span>
        <h4>${esc(d.titleAr)}</h4>
        <span class="sub">${esc(d.focusAr)} · حوالي ${fmt(d.estimatedMinutes)} دقيقة</span>
      </header>
      <div class="ex-list">${d.exercises.map((ex) => {
        const cover = ex.image || `workouts/${ex.id}-2.jpg`;
        const frames = Array.isArray(ex.frames) ? ex.frames : [];
        state.exercises[ex.id] = { nameAr: ex.nameAr, image: cover, frames };
        return `<details class="ex">
        <summary>
          <img class="ex-thumb" src="${esc(cover)}" alt="صورة توضيحية لتمرين ${esc(ex.nameAr)}" width="52" height="52" loading="lazy">
          <span class="ex-name">${esc(ex.nameAr)}</span><span class="ex-dose">${fmt(ex.sets)} × ${esc(ex.reps)}</span>
        </summary>
        <div class="ex-body">
          <p><b>العضلة:</b> ${esc(ex.focusAr)} · <b>الراحة:</b> ${fmt(ex.restSec)} ثانية بين المجاميع</p>
          <p><b>إزاي تعمله:</b> ${esc(ex.howToAr)}</p>
          <p><b>لو الجهاز مش متاح:</b> ${esc(ex.altAr)}</p>
        </div>
      </details>`;
      }).join("")}</div>
    </article>`).join("");
    return `<section class="card">
      <div class="card-head">
        <div>
          <h3>خطة التمرين الأسبوعية</h3>
          <p class="sub">${esc(w.placeLabelAr)} · ${fmt(w.daysPerWeek)} أيام في الأسبوع · مستوى ${esc(w.levelLabelAr)}</p>
        </div>
        <span class="badge free">مجاني</span>
      </div>
      ${days}
      <div class="tips-box">
        <b>قبل وبعد التمرين</b>
        <ul>
          <li><b>التسخين:</b> ${esc(w.warmupAr)}</li>
          <li><b>التهدية:</b> ${esc(w.cooldownAr)}</li>
          ${(w.guidelinesAr || []).map((g) => `<li>${esc(g)}</li>`).join("")}
        </ul>
      </div>
    </section>`;
  }

  /* ---------- Render: weight tracking ---------- */
  function loadWeights() {
    try {
      const raw = JSON.parse(safeGet(STORAGE_WEIGHTS) || "[]");
      if (!Array.isArray(raw)) return [];
      return raw
        .filter((e) => e && typeof e.date === "string" && Number.isFinite(Number(e.kg)))
        .map((e) => ({ date: e.date, kg: Number(e.kg) }))
        .sort((a, b) => a.date.localeCompare(b.date));
    } catch {
      return [];
    }
  }
  function saveWeights(list) {
    safeSet(STORAGE_WEIGHTS, JSON.stringify(list.slice(-60)));
  }
  function renderWeightLog() {
    const box = $("#weight-log");
    if (!box) return;
    const list = loadWeights();
    if (!list.length) {
      box.innerHTML = `<p class="soft-note">لسه مفيش تسجيلات. سجّل وزنك النهارده، وبعدها مرة في الأسبوع في نفس الوقت.</p>`;
      return;
    }
    const last = list[list.length - 1];
    const first = list[0];
    const diff = Math.round((last.kg - first.kg) * 10) / 10;
    let trend;
    if (list.length === 1) trend = "دي أول تسجيل لوزنك. كررها بعد أسبوع.";
    else if (diff < -0.05) trend = `نزلت ${fmt1(Math.abs(diff))} كجم من أول تسجيل.`;
    else if (diff > 0.05) trend = `زاد وزنك ${fmt1(diff)} كجم من أول تسجيل.`;
    else trend = "وزنك ثابت من أول تسجيل.";
    const rows = list.slice(-8).reverse().map((e) => `<div class="weight-row"><span>${esc(prettyDate(e.date))}</span><b>${fmt1(e.kg)} كجم</b></div>`).join("");
    box.innerHTML = `<div class="weight-trend">${esc(trend)}</div><div class="weight-log">${rows}</div>`;
  }
  function renderWeightCard(plan) {
    const wt = plan.free.weightTracking;
    const last = loadWeights().slice(-1)[0];
    const initial = last ? last.kg : plan.profile.weightKg;
    return `<section class="card">
      <div class="card-head"><h3>${esc(wt.titleAr || "تتبع الوزن")}</h3><span class="badge free">مجاني</span></div>
      <p class="sub">${esc(wt.howToAr || "")}</p>
      <form id="weight-form" class="weight-form" novalidate>
        <label class="field">
          <span class="label">وزنك النهارده (كجم)</span>
          <input name="weight" type="number" inputmode="decimal" step="0.1" min="35" max="250" value="${esc(fmt1(initial))}" required>
        </label>
        <button class="btn primary" type="submit">سجّل الوزن</button>
      </form>
      <div id="weight-log"></div>
      <p class="soft-note">التسجيلات دي محفوظة على الجهاز ده بس.</p>
    </section>`;
  }

  /* ---------- Render: premium ---------- */
  function renderPremiumLocked(premium) {
    const cards = [
      ["خطة أكل ٧ أيام كاملة", "كل يوم بوجباته، وبديل لكل وجبة، وكميات بالجرام."],
      ["قائمة مشتريات الأسبوع", "كل اللي هتحتاجه مجمّع ومقسّم: بروتين، ألبان، نشويات، خضار وفاكهة."],
      ["برنامج تمرين 4 أسابيع", "تقدم تدريجي واضح، وإزاي تزوّد الوزن أو التكرارات كل أسبوع."],
      ["تعديل سعرات أسبوعي", "تسجّل وزنك، وإحنا نظبط السعرات على وزنك الجديد. مع وضع رمضان والصيام."],
    ];
    return `<section class="card premium-card locked" id="premium">
      <div class="premium-head">
        <span class="premium-kicker">عافية بلس</span>
        <h3>كمّل خطتك لكل الأسبوع</h3>
        <p>${esc(premium.preview?.teaserAr || "")}</p>
      </div>
      <div class="locked-grid">
        ${cards.map(([title, text]) => `<div class="locked-item">
          <span class="badge lock">للمشتركين</span>
          <h4>${esc(title)}</h4>
          <p>${esc(text)}</p>
          <div class="skeleton" aria-hidden="true"><i></i><i></i><i></i><i></i></div>
        </div>`).join("")}
      </div>
      <div class="locked-cta">
        <button class="btn accent" type="button" data-open-modal="subscribe">اشترك في عافية بلس</button>
        <button class="btn ghost" type="button" data-open-modal="code">عندك كود تجربة؟</button>
      </div>
    </section>`;
  }

  function renderPremiumDay() {
    const box = $("#premium-day");
    if (!box || !state.plan || !state.plan.premium || !state.plan.premium.mealPlan) return;
    const days = state.plan.premium.mealPlan.days;
    const day = days[Math.min(state.premiumDay, days.length - 1)];
    box.innerHTML = `<div class="day-totals">
        <span class="pill">${esc(day.labelAr)}</span>
        <span class="pill">إجمالي ${fmt(day.totals.kcal)} سعرة</span>
        <span class="pill orange">بروتين ${fmt1(day.totals.proteinG)} جم</span>
        <span class="pill orange">كارب ${fmt1(day.totals.carbsG)} جم</span>
        <span class="pill orange">دهون ${fmt1(day.totals.fatG)} جم</span>
      </div>
      <div class="meals">${day.meals.map((m) => mealHtml(m, false)).join("")}</div>`;
    $$("#premium-tabs .tab").forEach((tab) => {
      const active = Number(tab.dataset.day) === state.premiumDay;
      tab.classList.toggle("active", active);
      tab.setAttribute("aria-selected", active ? "true" : "false");
    });
  }

  function renderPremiumUnlocked(plan) {
    const p = plan.premium;
    const mp = p.mealPlan;
    const sl = p.shoppingList;
    const prog = p.workoutProgram;
    const adj = p.weeklyAdjustment;
    const fasting = p.ramadanMode;

    const tabs = mp.days.map((d, i) => `<button class="tab${i === 0 ? " active" : ""}" type="button" role="tab" data-day="${i}" aria-selected="${i === 0 ? "true" : "false"}">${esc(d.labelAr)}</button>`).join("");
    const shop = sl.groups.map((g) => `<div class="shop-group">
        <h5>${esc(g.nameAr)}</h5>
        ${g.items.map((it) => `<label class="shop-item">
          <input type="checkbox">
          <span class="shop-name">${esc(it.nameAr)}${it.approxAr ? `<small>${esc(it.approxAr)}</small>` : ""}${it.priceSourceAr ? `<small class="shop-source">مصدر السعر: ${esc(it.priceSourceAr)}</small>` : ""}</span>
          <span class="shop-qty">${esc(it.displayAr)}</span>
          ${it.priceDisplayAr ? `<span class="shop-price">${esc(it.priceDisplayAr)}</span>` : ""}
        </label>`).join("")}
      </div>`).join("");
    const shopTotal = sl.estimatedTotalDisplayAr
      ? `<div class="shop-total"><span>تكلفة الأسبوع التقديرية</span><b>${esc(sl.estimatedTotalDisplayAr)}</b></div>`
      : "";
    const shopUpdated = sl.pricesUpdatedDisplayAr ? `<p class="shop-updated">${esc(sl.pricesUpdatedDisplayAr)}</p>` : "";
    const shopPriceNote = sl.priceNoteAr ? `<p class="shop-price-note">${esc(sl.priceNoteAr)}</p>` : "";
    const shopStale = sl.pricesStale && sl.pricesStaleNoteAr ? `<p class="shop-price-note shop-stale">${esc(sl.pricesStaleNoteAr)}</p>` : "";
    const weeks = prog.weeks.map((w) => `<div class="week-card">
        <h5><span>الأسبوع ${fmt(w.week)}</span> · ${esc(w.titleAr)}</h5>
        <p>${esc(w.summaryAr)}</p>
        <ul>${w.stepsAr.map((s) => `<li>${esc(s)}</li>`).join("")}</ul>
      </div>`).join("");
    const tips = fasting.tipsAr.map((t) => `<li>${esc(t)}</li>`).join("");
    const soon = (p.unreleasedFeatures || []).map((f) => `<span class="profile-chip">${esc(f.titleAr)} · قريبًا</span>`).join("");

    return `<section class="card premium-card premium-unlocked" id="premium">
      <div class="premium-head">
        <span class="premium-kicker">عافية بلس</span>
        <div class="card-head" style="margin:0">
          <h3>عافية بلس مفعّل — وضع التجربة</h3>
          <button class="btn ghost small" type="button" data-cancel-trial>إلغاء كود التجربة</button>
        </div>
        <p>كل حاجة تحت دي متاحة لك دلوقتي: خطة الأسبوع كاملة، المشتريات، وبرنامج التمرين المتقدم.</p>
      </div>

      <div class="premium-block">
        <h4>${esc(mp.titleAr)}</h4>
        <p class="sub">${esc(mp.noteAr)}</p>
        <div class="tabs" id="premium-tabs" role="tablist" aria-label="أيام خطة الأكل">${tabs}</div>
        <div id="premium-day"></div>
      </div>

      <div class="premium-block">
        <h4>${esc(sl.groups.length ? "قائمة مشتريات الأسبوع" : "قائمة المشتريات")}</h4>
        <p class="sub">${esc(sl.noteAr)}</p>
        ${shopTotal}
        ${shopUpdated}
        ${shop}
        ${shopPriceNote}
        ${shopStale}
      </div>

      <div class="premium-block">
        <h4>${esc(prog.titleAr)}</h4>
        <p class="sub">${esc(prog.noteAr)}</p>
        ${weeks}
        <div class="rule-box"><b>قاعدة التقدم:</b> ${esc(prog.progressionRuleAr)}</div>
        <div class="rule-box"><b>أسبوع الراحة:</b> ${esc(prog.deloadAr)}</div>
        <div class="rule-box"><b>نصايح:</b> ${prog.tipsAr.map((t) => esc(t)).join(" · ")}</div>
      </div>

      <div class="premium-block">
        <h4>${esc(adj.titleAr)}</h4>
        <p class="sub">${esc(adj.ruleAr)}</p>
        <ul class="notes small">${adj.stepsAr.map((s) => `<li>${esc(s)}</li>`).join("")}</ul>
        <div class="rule-box">على وزنك الحالي (${fmt1(adj.recalculatedForCurrentWeight.weightKg)} كجم): هدفك ${fmt(adj.recalculatedForCurrentWeight.targetCalories)} سعرة، بروتين ${fmt1(adj.recalculatedForCurrentWeight.macros.proteinG)} جم، كارب ${fmt1(adj.recalculatedForCurrentWeight.macros.carbsG)} جم، دهون ${fmt1(adj.recalculatedForCurrentWeight.macros.fatG)} جم.</div>
      </div>

      <div class="premium-block">
        <h4>${esc(fasting.titleAr)}${fasting.active ? ' <span class="badge trial">مفعّل</span>' : ""}</h4>
        <ul class="notes small">${tips}</ul>
      </div>

      ${soon ? `<div class="premium-block">
        <h4>هييجي قريبًا في عافية بلس</h4>
        <div class="profile-chips" style="margin-top:8px">${soon}</div>
      </div>` : ""}
    </section>`;
  }

  function renderResult(plan) {
    state.plan = plan;
    const premiumHtml = plan.premium.locked ? renderPremiumLocked(plan.premium) : renderPremiumUnlocked(plan);
    resultBody.innerHTML = [
      renderSummaryCard(plan),
      renderMacrosCard(plan),
      renderDay1Card(plan),
      renderWorkoutCard(plan),
      renderWeightCard(plan),
      premiumHtml,
    ].join("");
    const notice = $("#medical-notice");
    if (notice && plan.meta && plan.meta.medicalNotice) notice.textContent = plan.meta.medicalNotice;
    renderWeightLog();
    if (!plan.premium.locked) renderPremiumDay();
    result.hidden = false;
  }

  /* ---------- Submission flow ---------- */
  async function submitPlan(event) {
    if (event) event.preventDefault();
    if (state.submitting) return;
    hideFormError();
    const payload = collectPayload();
    state.payload = payload;
    state.premiumDay = 0;
    state.submitting = true;
    const label = submitBtn.textContent;
    submitBtn.disabled = true;
    submitBtn.textContent = "بنحسب خطتك…";
    try {
      const plan = await requestPlan(payload);
      if (state.unlockCode && plan.access.tier !== "premium") {
        safeRemove(STORAGE_UNLOCK);
        state.unlockCode = "";
      }
      renderResult(plan);
      result.scrollIntoView({ behavior: "smooth", block: "start" });
    } catch (err) {
      showFormError(err.message || "حصلت مشكلة. جرّب تاني.");
    } finally {
      state.submitting = false;
      submitBtn.disabled = false;
      submitBtn.textContent = label;
    }
  }

  async function rerunPlan() {
    if (!state.payload) return;
    try {
      const plan = await requestPlan(state.payload);
      state.premiumDay = 0;
      renderResult(plan);
    } catch (err) {
      toast(err.message || "حصلت مشكلة. جرّب تاني.");
    }
  }

  async function cancelTrial() {
    safeRemove(STORAGE_UNLOCK);
    state.unlockCode = "";
    toast("تم إلغاء كود التجربة.");
    await rerunPlan();
  }

  /* ---------- Weight form ---------- */
  async function handleWeightSubmit(event) {
    event.preventDefault();
    const input = event.target.querySelector('input[name="weight"]');
    const kg = Number(String(input.value).replace(",", "."));
    if (!Number.isFinite(kg) || kg < 35 || kg > 250) {
      toast("اكتب وزن بين 35 و250 كجم.");
      input.focus();
      return;
    }
    const list = loadWeights();
    const key = todayKey();
    const idx = list.findIndex((e) => e.date === key);
    if (idx >= 0) list[idx].kg = Math.round(kg * 10) / 10;
    else list.push({ date: key, kg: Math.round(kg * 10) / 10 });
    saveWeights(list);
    renderWeightLog();
    toast("تم تسجيل وزنك.");
  }

  /* ---------- Exercise step frames viewer ---------- */
  const exViewer = $("#ex-viewer");
  function openExerciseViewer(id) {
    if (!exViewer) return;
    const media = (state.exercises || {})[id];
    if (!media || !media.frames.length) return;
    lastFocus = document.activeElement;
    $("#ex-viewer-title").textContent = media.nameAr;
    $("#ex-viewer-note").textContent = "فيديو التمرين مش متاح حاليًا. دي صور توضّح الحركة خطوة بخطوة، وهي تقريبية لتوصيل الفكرة.";
    $("#ex-viewer-frames").innerHTML = media.frames.map((f, i) => `<figure class="ex-frame">
      <img src="${esc(f.src)}" alt="${esc(media.nameAr)} — ${esc(f.labelAr)}" width="640" height="640" loading="lazy">
      <figcaption><b>${i + 1}.</b> ${esc(f.labelAr)}</figcaption>
    </figure>`).join("");
    exViewer.hidden = false;
    document.body.style.overflow = "hidden";
    const closeBtn = exViewer.querySelector(".modal-close");
    if (closeBtn) closeBtn.focus();
  }
  function closeExerciseViewer() {
    if (!exViewer || exViewer.hidden) return;
    exViewer.hidden = true;
    document.body.style.overflow = "";
    if (lastFocus && typeof lastFocus.focus === "function") lastFocus.focus();
  }

  /* ---------- Modal ---------- */
  let lastFocus = null;
  function revealCode(show) {
    codeForm.hidden = !show;
    const msg = $("#code-msg");
    if (msg) { msg.textContent = ""; msg.className = "code-msg"; }
    if (show) {
      const input = codeForm.querySelector("input");
      if (input) setTimeout(() => input.focus(), 30);
    }
  }
  function openModal(kind) {
    lastFocus = document.activeElement;
    const feats = (state.plan && state.plan.premium && state.plan.premium.features) || [];
    $("#modal-features").innerHTML = feats.map((f) => `<li><span class="check">✓</span><span>${esc(f.titleAr)}${f.available ? "" : ' <em class="soon">قريبًا</em>'}</span></li>`).join("");
    const notifyMsg = $("#notify-msg");
    if (notifyMsg) { notifyMsg.textContent = ""; notifyMsg.className = "code-msg"; }
    modal.hidden = false;
    document.body.style.overflow = "hidden";
    revealCode(kind === "code");
    const closeBtn = modal.querySelector(".modal-close");
    if (closeBtn) closeBtn.focus();
  }
  function closeModal() {
    modal.hidden = true;
    document.body.style.overflow = "";
    if (lastFocus && typeof lastFocus.focus === "function") lastFocus.focus();
  }

  async function handleCodeSubmit(event) {
    event.preventDefault();
    const msg = $("#code-msg");
    const input = codeForm.querySelector("input");
    const code = String(new FormData(codeForm).get("code") || "").trim();
    if (!code) {
      msg.textContent = "اكتب الكود الأول.";
      msg.className = "code-msg error";
      input.focus();
      return;
    }
    const btn = codeForm.querySelector('button[type="submit"]');
    btn.disabled = true;
    try {
      let res;
      try {
        res = await fetch("/api/admin/unlock", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ code }),
        });
      } catch {
        throw new Error("مش قادرين نوصل للسيرفر. جرّب تاني.");
      }
      let data = null;
      try { data = await res.json(); } catch { data = null; }
      if (!res.ok || !data || !data.ok) throw new Error((data && data.error) || "الكود مش صح. راجع الكود وجرب تاني.");
      state.unlockCode = code;
      safeSet(STORAGE_UNLOCK, code);
      codeForm.reset();
      closeModal();
      toast(data.messageAr || "تم تفعيل عافية بلس.");
      await rerunPlan();
    } catch (err) {
      msg.textContent = err.message || "الكود مش صح.";
      msg.className = "code-msg error";
      input.select();
    } finally {
      btn.disabled = false;
    }
  }

  /* ---------- Meal calculator ---------- */
  const MEAL_DISCLAIMER = "ده تقدير — مش بديل عن دكتور تغذية.";
  const r1 = (n) => Math.round((Number(n) || 0) * 10) / 10;

  function mealTotals(items) {
    return {
      kcal: Math.round(items.reduce((s, it) => s + (Number(it.kcal) || 0), 0)),
      proteinG: r1(items.reduce((s, it) => s + (Number(it.proteinG) || 0), 0)),
      carbsG: r1(items.reduce((s, it) => s + (Number(it.carbsG) || 0), 0)),
      fatG: r1(items.reduce((s, it) => s + (Number(it.fatG) || 0), 0)),
      fiberG: r1(items.reduce((s, it) => s + (Number(it.fiberG) || 0), 0)),
    };
  }

  function scaleMealItem(item, grams) {
    const ratio = grams / (item.grams || 1);
    return {
      ...item,
      grams,
      quantityAr: `${fmt(grams)} جم`,
      kcal: Math.round(item.kcal * ratio),
      proteinG: r1(item.proteinG * ratio),
      carbsG: r1(item.carbsG * ratio),
      fatG: r1(item.fatG * ratio),
      fiberG: r1(item.fiberG * ratio),
      assumed: false,
      assumptionAr: null,
    };
  }

  function mealPct(value, target) {
    return Number(target) > 0 ? Math.round((Number(value) / Number(target)) * 100) : 0;
  }

  function renderMealResult() {
    const meal = state.meal;
    if (!meal || !mealResult) return;
    const totals = mealTotals(meal.items);

    const photoTagHtml = meal.photo
      ? `<p class="meal-photo-tag">📷 النتيجة دي تقدير من الصورة — الكميات تقدير بالعين، عدّلها بالجرام لو عايز أدق.</p>`
      : "";

    const unknownHtml = meal.unknown.length
      ? `<div class="meal-unknown"><b>مش عارفين نحسب دي:</b><ul>${meal.unknown.map((u) => `<li>${esc(u.messageAr || u.raw)}</li>`).join("")}</ul></div>`
      : "";

    const itemsHtml = meal.items.length
      ? `<div class="meal-items">${meal.items.map((it, i) => `<div class="meal-item">
          <div class="meal-item-head">
            ${portionThumb(it, "sm")}
            <div class="meal-item-name"><b>${esc(it.nameAr)}</b><small>${esc(it.quantityAr || "")}</small>${portionLine(it)}${it.cookingNoteAr ? `<em class="meal-cooked">${esc(it.cookingNoteAr)}</em>` : ""}${it.assumptionAr ? `<em class="meal-assumed">${esc(it.assumptionAr)}</em>` : ""}</div>
            <label class="meal-grams">
              <input type="number" inputmode="decimal" min="1" max="10000" step="1" value="${it.grams}" data-meal-grams="${i}" aria-label="كمية ${esc(it.nameAr)} بالجرام">
              <span>جم</span>
            </label>
            <button type="button" class="meal-remove" data-meal-remove="${i}" aria-label="شيل ${esc(it.nameAr)}">×</button>
          </div>
          <div class="meal-item-macros">
            <span>${fmt(it.kcal)} سعرة</span>
            <span>بروتين ${fmt1(it.proteinG)} جم</span>
            <span>كارب ${fmt1(it.carbsG)} جم</span>
            <span>دهون ${fmt1(it.fatG)} جم</span>
            ${Number(it.fiberG) > 0 ? `<span>ألياف ${fmt1(it.fiberG)} جم</span>` : ""}
          </div>
        </div>`).join("")}</div>`
      : `<p class="soft-note">مفيش مكوّنات في الأكلة دلوقتي. اكتب المكونات تاني أو زوّد مكوّن.</p>`;

    const daily = meal.targets;
    const dailyHtml = daily
      ? `<div class="meal-daily">
          <div class="meal-daily-main">ده حوالي <b>${fmt(mealPct(totals.kcal, daily.kcal))}٪</b> من احتياجك اليومي (${fmt(daily.kcal)} سعرة)</div>
          <div class="meal-daily-row">
            <span>بروتين ${fmt(mealPct(totals.proteinG, daily.proteinG))}٪</span>
            <span>كارب ${fmt(mealPct(totals.carbsG, daily.carbsG))}٪</span>
            <span>دهون ${fmt(mealPct(totals.fatG, daily.fatG))}٪</span>
          </div>
        </div>`
      : "";

    mealResult.innerHTML = `
      ${photoTagHtml}
      ${unknownHtml}
      ${itemsHtml}
      <div class="meal-total-card">
        <div class="meal-total-label">مجموع الأكلة</div>
        <div class="meal-total-kcal"><b>${fmt(totals.kcal)}</b> سعرة</div>
        <div class="meal-total-macros">
          <span><b>${fmt1(totals.proteinG)}</b> جم بروتين</span>
          <span><b>${fmt1(totals.carbsG)}</b> جم كارب</span>
          <span><b>${fmt1(totals.fatG)}</b> جم دهون</span>
          <span><b>${fmt1(totals.fiberG)}</b> جم ألياف</span>
        </div>
        ${dailyHtml}
      </div>
      <p class="meal-note">${esc(meal.noteAr || "")}</p>
      <p class="meal-disclaimer">${MEAL_DISCLAIMER}</p>`;
    mealResult.hidden = false;
  }

  async function submitMeal(event) {
    if (event) event.preventDefault();
    const input = $("#meal-text");
    const text = String(input.value || "").trim();
    mealError.hidden = true;
    mealError.textContent = "";
    if (!text) {
      mealError.textContent = "اكتب المكونات الأول (مثال: 2 بيضة وكوب رز).";
      mealError.hidden = false;
      input.focus();
      return;
    }
    const btn = $("#meal-btn");
    const label = btn.textContent;
    btn.disabled = true;
    btn.textContent = "بنحسب…";
    try {
      let payload = { text };
      try { payload = { text, ...collectPayload() }; } catch { payload = { text }; }
      let res;
      try {
        res = await fetch("/api/meal-macros", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(payload),
        });
      } catch {
        throw new Error("مش قادرين نوصل للسيرفر. اتأكد من النت وجرّب تاني.");
      }
      let data = null;
      try { data = await res.json(); } catch { data = null; }
      if (!res.ok || !data || !data.ok) {
        const msg = (data && (data.error || (Array.isArray(data.errors) ? data.errors.join(" ") : ""))) || "حصلت مشكلة وحنا بنحسب الأكلة. جرّب تاني.";
        throw new Error(msg);
      }
      applyMealResponse(data);
    } catch (err) {
      mealError.textContent = err.message || "حصلت مشكلة. جرّب تاني.";
      mealError.hidden = false;
    } finally {
      btn.disabled = false;
      btn.textContent = label;
    }
  }

  function applyMealResponse(data) {
    const d = data.daily;
    state.meal = {
      items: (data.items || []).slice(),
      unknown: (data.unknown || []).slice(),
      noteAr: data.noteAr || "",
      photo: data.source === "photo",
      targets: d ? { kcal: d.targetCalories, proteinG: d.proteinTargetG, carbsG: d.carbsTargetG, fatG: d.fatTargetG } : null,
    };
    renderMealResult();
  }

  /* ---------- صورة الأكلة: تصغير الصورة محليًا وبعتها لـ /api/meal-photo ---------- */
  function readFileAsDataUrl(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ""));
      reader.onerror = () => reject(new Error("مش قادرين نقرأ الصورة. جرّب صورة تانية."));
      reader.readAsDataURL(file);
    });
  }

  function loadImage(src) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error("الصورة مش مقروءة. جرّب صورة تانية."));
      img.src = src;
    });
  }

  async function resizeImageFile(file) {
    if (!file || !String(file.type || "").startsWith("image/")) {
      throw new Error("اختار صورة بصيغة JPG أو PNG أو WebP.");
    }
    if (file.size > 25 * 1024 * 1024) throw new Error("الصورة كبيرة قوي. اختار صورة أصغر.");
    const dataUrl = await readFileAsDataUrl(file);
    const img = await loadImage(dataUrl);
    const maxSide = 1024;
    const scale = Math.min(1, maxSide / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
    const w = Math.max(1, Math.round((img.naturalWidth || 1) * scale));
    const h = Math.max(1, Math.round((img.naturalHeight || 1) * scale));
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("المتصفح مش قادر يجهّز الصورة. جرّب متصفح تاني.");
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(img, 0, 0, w, h);
    return canvas.toDataURL("image/jpeg", 0.82);
  }

  async function submitMealPhoto(event) {
    const file = event?.target?.files && event.target.files[0];
    const input = $("#meal-photo-input");
    if (input) input.value = "";
    if (!file) return;
    const btn = $("#meal-photo-btn");
    const btnLabel = btn ? btn.textContent : "";
    if (btn) {
      btn.disabled = true;
      btn.textContent = "بنحلل الصورة…";
    }
    mealError.hidden = true;
    mealError.textContent = "";
    try {
      const image = await resizeImageFile(file);
      let payload = { image };
      try { payload = { image, ...collectPayload() }; } catch { payload = { image }; }
      let res;
      try {
        res = await fetch("/api/meal-photo", {
          method: "POST",
          headers: { "content-type": "application/json", ...(state.unlockCode ? { "x-afia-unlock": state.unlockCode } : {}) },
          body: JSON.stringify(payload),
        });
      } catch {
        throw new Error("مش قادرين نوصل للسيرفر. اتأكد من النت وجرّب تاني.");
      }
      let data = null;
      try { data = await res.json(); } catch { data = null; }
      if (!res.ok || !data || !data.ok) {
        const msg = (data && (data.error || (Array.isArray(data.errors) ? data.errors.join(" ") : ""))) || "حصلت مشكلة وحنا بنحلل الصورة. جرّب صورة تانية.";
        throw new Error(msg);
      }
      applyMealResponse(data);
    } catch (err) {
      mealError.textContent = err.message || "حصلت مشكلة. جرّب تاني.";
      mealError.hidden = false;
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.textContent = btnLabel;
      }
    }
  }

  /* ---------- Guides (100g portions + exercise steps): مقفولين وبيتحمّلوا أول مرة بس ---------- */
  async function loadFoodsGuide() {
    const grid = $("#foods-guide-grid");
    if (!grid || state.foodsLoaded) return;
    try {
      const res = await fetch("/api/foods");
      const data = await res.json();
      if (!res.ok || !data || !data.ok || !Array.isArray(data.foods) || !data.foods.length) return;
      grid.innerHTML = data.foods.map((f) => {
        const p100 = f.per100 || {};
        const img = f.portionImage
          ? `<img class="foods-grid-img" src="${esc(f.portionImage)}" alt="صورة تقريبية لـ100 جرام ${esc(f.nameAr)}" width="320" height="320" loading="lazy">`
          : "";
        return `<article class="foods-grid-item">
          ${img}
          <h3>${esc(f.nameAr)}${f.portionApprox ? ' <em class="portion-approx">تقريبي</em>' : ""}</h3>
          <p class="foods-portion">${esc(f.portionAr || "")}</p>
          <p class="foods-macros">${fmt(p100.kcal)} سعرة · بروتين ${fmt1(p100.protein)} جم لكل 100 جم</p>
        </article>`;
      }).join("");
      const note = $("#foods-guide .foods-guide-note");
      if (note && data.noteAr) note.textContent = data.noteAr;
      state.foodsLoaded = true;
    } catch {
      // لو /api/foods مش متاح، الجريد يفضل فاضي ومش نبوّظ الصفحة.
    }
  }

  async function loadExerciseGuide() {
    const grid = $("#exercise-guide-grid");
    if (!grid || state.exerciseGuideLoaded) return;
    try {
      const res = await fetch("/api/exercises");
      const data = await res.json();
      if (!res.ok || !data || !data.ok || !Array.isArray(data.exercises) || !data.exercises.length) return;
      state.exercises = state.exercises || {};
      grid.innerHTML = data.exercises.map((ex) => {
        const cover = ex.image || `workouts/${ex.id}-2.jpg`;
        const frames = Array.isArray(ex.frames) ? ex.frames : [];
        state.exercises[ex.id] = { nameAr: ex.nameAr, image: cover, frames };
        const framesHtml = frames.length
          ? `<div class="ex-guide-frames">${frames.map((f, i) => `<figure class="ex-guide-frame">
              <img src="${esc(f.src)}" alt="${esc(ex.nameAr)} — ${esc(f.labelAr)}" width="220" height="220" loading="lazy">
              <figcaption><b>${i + 1}.</b> ${esc(f.labelAr)}</figcaption>
            </figure>`).join("")}</div>`
          : "";
        return `<article class="exercise-guide-item">
          <img class="exercise-guide-cover" src="${esc(cover)}" alt="شكل الجسم في تمرين ${esc(ex.nameAr)}" width="320" height="320" loading="lazy">
          <h3>${esc(ex.nameAr)}</h3>
          <p class="sub">${esc(ex.focusAr || "")}</p>
          ${framesHtml}
          ${frames.length ? `<button class="btn ghost ex-steps-btn" type="button" data-ex-viewer="${esc(ex.id)}">▶ كبّر الصور (${fmt(frames.length)} صور)</button>` : ""}
        </article>`;
      }).join("");
      const note = $("#exercise-guide-note");
      if (note && data.noteAr) note.textContent = data.noteAr;
      state.exerciseGuideLoaded = true;
    } catch {
      // لو /api/exercises مش متاح، الجريد يفضل فاضي ومش نبوّظ الصفحة.
    }
  }

  async function toggleGuide(id, btn) {
    const body = $(`#${id}-body`);
    if (!body) return;
    const willOpen = body.hidden;
    body.hidden = !willOpen;
    if (btn) {
      btn.setAttribute("aria-expanded", willOpen ? "true" : "false");
      btn.textContent = id === "foods-guide"
        ? (willOpen ? "اقفل صور 100 جرام" : "شوف صور 100 جرام قد إيه؟")
        : (willOpen ? "اقفل صور التمارين" : "شوف صور التمارين خطوة بخطوة");
    }
    if (willOpen) {
      if (id === "foods-guide") await loadFoodsGuide();
      if (id === "exercise-guide") await loadExerciseGuide();
    }
  }

  /* ---------- Events ---------- */
  form.addEventListener("submit", submitPlan);

  mealForm.addEventListener("submit", submitMeal);
  $("#meal-photo-btn")?.addEventListener("click", () => $("#meal-photo-input")?.click());
  $("#meal-photo-input")?.addEventListener("change", submitMealPhoto);
  document.querySelector(".meal-examples")?.addEventListener("click", (event) => {
    const chip = event.target.closest("[data-example]");
    if (!chip) return;
    $("#meal-text").value = chip.dataset.example;
    submitMeal();
  });
  mealResult.addEventListener("change", (event) => {
    const input = event.target.closest("[data-meal-grams]");
    if (!input || !state.meal) return;
    const idx = Number(input.dataset.mealGrams);
    const item = state.meal.items[idx];
    if (!item) return;
    const grams = Math.round(Number(String(input.value).replace(",", ".")));
    if (!Number.isFinite(grams) || grams < 1 || grams > 10000) {
      toast("اكتب كمية بالجرام بين 1 و10000.");
      renderMealResult();
      return;
    }
    state.meal.items[idx] = scaleMealItem(item, grams);
    renderMealResult();
  });
  mealResult.addEventListener("click", (event) => {
    const btn = event.target.closest("[data-meal-remove]");
    if (!btn || !state.meal) return;
    const idx = Number(btn.dataset.mealRemove);
    state.meal.items.splice(idx, 1);
    renderMealResult();
  });

  resultBody.addEventListener("submit", (event) => {
    if (event.target && event.target.id === "weight-form") handleWeightSubmit(event);
  });

  resultBody.addEventListener("click", (event) => {
    const opener = event.target.closest("[data-open-modal]");
    if (opener) {
      openModal(opener.dataset.openModal);
      return;
    }
    if (event.target.closest("[data-cancel-trial]")) {
      cancelTrial();
      return;
    }
    const tab = event.target.closest("#premium-tabs .tab");
    if (tab) {
      state.premiumDay = Number(tab.dataset.day) || 0;
      renderPremiumDay();
    }
  });

  modal.addEventListener("click", (event) => {
    if (event.target.closest("[data-close-modal]")) closeModal();
  });
  exViewer?.addEventListener("click", (event) => {
    if (event.target.closest("[data-close-ex-viewer]")) closeExerciseViewer();
  });
  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape") return;
    if (exViewer && !exViewer.hidden) { closeExerciseViewer(); return; }
    if (!modal.hidden) closeModal();
  });
  codeForm.addEventListener("submit", handleCodeSubmit);
  $("#toggle-code").addEventListener("click", () => revealCode(codeForm.hidden));
  $("#notify-btn").addEventListener("click", () => {
    const msg = $("#notify-msg");
    msg.textContent = "تمام، سجّلنا اهتمامك. الاشتراك هيتاح قريبًا وهنعلن السعر هنا.";
    msg.className = "code-msg ok";
  });

  document.addEventListener("click", (event) => {
    const guideBtn = event.target.closest("[data-guide-toggle]");
    if (guideBtn) {
      toggleGuide(guideBtn.dataset.guideToggle, guideBtn);
      return;
    }
    const viewerBtn = event.target.closest("[data-ex-viewer]");
    if (viewerBtn) openExerciseViewer(viewerBtn.dataset.exViewer);
  });

  const yearEl = $("#year");
  if (yearEl) yearEl.textContent = String(new Date().getFullYear());
})();
