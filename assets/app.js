(function () {
  "use strict";

  const I18N = {
    zh: {
      topTitle: "赞助",
      demo: "演示数据", qrPending: "赞赏码待添加", qrZoom: "放大微信赞赏码",
      close: "关闭", empty: "还没有赞助记录。", error: "赞助数据暂时无法加载。",
      langSwitch: "EN", toDark: "深色", toLight: "浅色",
      statReceived: "收到 {times} 次赞赏",
      statSupporters: "{count} 位支持者",
      statTotal: "累计 {cur}{total}",
      boardTitle: "赞助榜",
      tabRank: "按累计金额",
      tabRecent: "按最近时间",
      anonymous: "匿名",
      timesFmt: "共 {n} 次",
      singleTime: "1 次赞赏",
      latestFmt: "最近 {date}",
      recordTitle: "赞助明细",
      noNote: "未留备注",
      modalHint: "微信扫一扫", modalTitle: "微信赞赏码",
    },
    en: {
      topTitle: "Support",
      demo: "Sample data", qrPending: "QR code not yet available", qrZoom: "Enlarge WeChat QR code",
      close: "Close", empty: "No tips yet.", error: "Could not load sponsor data.",
      langSwitch: "中文", toDark: "Dark", toLight: "Light",
      statReceived: "{times} tips received",
      statSupporters: "{count} supporters",
      statTotal: "Total {cur}{total}",
      boardTitle: "Supporters",
      tabRank: "By total",
      tabRecent: "Most Recent",
      anonymous: "Anonymous",
      timesFmt: "{n} times",
      singleTime: "1 tip",
      latestFmt: "Last {date}",
      recordTitle: "Tip details",
      noNote: "No message",
      modalHint: "Scan with WeChat", modalTitle: "WeChat tip code",
    }
  };

  const state = {
    lang: "zh",
    sortMode: "rank", // 'rank' | 'recent'
    config: null,
    sponsors: []
  };

  function t(key, vars) {
    const dict = I18N[state.lang] || I18N.zh;
    let str = dict[key] || key;
    if (vars) {
      Object.keys(vars).forEach((k) => {
        str = str.replace(new RegExp("\\{" + k + "\\}", "g"), String(vars[k]));
      });
    }
    return str;
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function resolveTier(amount, tiers) {
    const sorted = [...tiers].sort((a, b) => a.min - b.min);
    let matched = {key: "", min: 0};
    for (const item of sorted) {
      if (amount >= item.min) matched = item;
    }
    return matched;
  }

  function normalizeSponsors(rawList, tiers) {
    return rawList.map((raw, idx) => {
      const name = (raw.name || "").trim();
      const avatar = (raw.avatar || "").trim();
      let records = [];

      if (Array.isArray(raw.records) && raw.records.length > 0) {
        records = raw.records
          .map((r) => ({
            amount: Number(r.amount) || 0,
            date: (r.date || "").trim(),
            note: (r.note || "").trim()
          }))
          .sort((a, b) => (b.date || "").localeCompare(a.date || ""));
      } else {
        const amt = Number(raw.amount) || 0;
        records = [
          {
            amount: amt,
            date: (raw.date || "").trim(),
            note: (raw.note || "").trim()
          }
        ];
      }

      const times = raw.times
        ? Math.max(1, Number(raw.times))
        : Math.max(1, records.length);

      const totalAmount =
        raw.total !== undefined
          ? Number(raw.total)
          : Array.isArray(raw.records) && raw.records.length > 0
          ? Number(records.reduce((acc, r) => acc + r.amount, 0).toFixed(2))
          : Number((records[0].amount * times).toFixed(2));

      const tier = resolveTier(totalAmount, tiers);

      return {
        id: raw.id || "sp-" + (idx + 1),
        name,
        isAnonymous: name === "",
        avatar,
        totalAmount,
        times,
        latestDate: records[0] ? records[0].date : "",
        latestNote: (records.find((r) => r.note) || {}).note || "",
        records,
        tier
      };
    });
  }

  function cornerOrnamentSvg() {
    const svg = `<svg viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path d="M1 15V3.5C1 2.12 2.12 1 3.5 1H15" stroke="#d9b46e" stroke-width="1.1"/>
      <path d="M4 9V4H9" stroke="#d9b46e" stroke-width="0.85" stroke-opacity="0.7"/>
      <rect x="3.2" y="3.2" width="2" height="2" fill="#efe0bd"/>
    </svg>`;
    return ["tl", "tr", "bl", "br"]
      .map((pos) => `<span class="ornament-corner ${pos}" aria-hidden="true">${svg}</span>`)
      .join("");
  }

  function renderAvatarHtml(sp) {
    const anonIcon = `<svg class="sp-avatar-anon" viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="8.5" r="3.6"/>
      <path d="M5.2 19.4c1.5-3.3 4-4.9 6.8-4.9s5.3 1.6 6.8 4.9" stroke-linecap="round"/>
    </svg>`;

    const fallbackContent = sp.isAnonymous
      ? anonIcon
      : `<span class="sp-avatar-fallback">${escapeHtml(Array.from(sp.name)[0].toUpperCase())}</span>`;

    if (!sp.avatar) {
      return `<span class="sp-avatar" aria-hidden="true">${fallbackContent}</span>`;
    }

    return `<span class="sp-avatar" aria-hidden="true" data-fallback-char="${sp.isAnonymous ? "" : escapeHtml(Array.from(sp.name)[0].toUpperCase())}">
      <img src="${escapeHtml(sp.avatar)}" alt="" loading="lazy" referrerpolicy="no-referrer" class="js-avatar-img">
    </span>`;
  }

  function bindAvatarFallbacks(root) {
    root.querySelectorAll(".js-avatar-img").forEach((img) => {
      img.addEventListener("error", function () {
        const box = img.parentElement;
        if (!box) return;
        const ch = box.getAttribute("data-fallback-char");
        if (ch) {
          box.innerHTML = `<span class="sp-avatar-fallback">${escapeHtml(ch)}</span>`;
        } else {
          box.innerHTML = `<svg class="sp-avatar-anon" viewBox="0 0 24 24" aria-hidden="true">
            <circle cx="12" cy="8.5" r="3.6"/>
            <path d="M5.2 19.4c1.5-3.3 4-4.9 6.8-4.9s5.3 1.6 6.8 4.9" stroke-linecap="round"/>
          </svg>`;
        }
      }, { once: true });
    });
  }

  function buildBoardGrains(tierKey) {
    // [lane, length in px, cycle in seconds, phase in seconds]
    const tracks = tierKey === "t100" ? [
      [17, 27, 4.8, .8], [75, 38, 4.1, 3], [30, 52, 5.9, 3.9],
      [86, 19, 3.8, 1.3], [50, 76, 5.3, 1.1], [61, 31, 4.6, 2.5]
    ] : tierKey === "t66" ? [
      [31, 25, 5.2, 3.2], [53, 39, 4.6, 1.7], [70, 19, 5.9, .6]
    ] : [];
    if (!tracks.length) return "";
    const grains = tracks.map(([lane, length, period, phase]) =>
      `<span class="sp-grain-track" style="--lane:${lane}%;--streak:${length}px;--period:${period}s;--phase:-${phase}s"><span class="sp-grain-streak"></span></span>`
    ).join("");
    return `<span class="sp-grains" aria-hidden="true"><span class="sp-grain-ambient">${grains}</span><span class="sp-grain-burst"></span></span>`;
  }

  function buildCardHtml(sp, index, isRanked) {
    const cur = (state.config && state.config.currency) || "¥";
    const tierKey = sp.tier.key;
    const tierLabel = tierKey ? `${cur}${sp.tier.min}+` : "";
    const rankClass = isRanked && index < 3 ? `rank-top-${index + 1}` : "";
    const rankText = isRanked ? String(index + 1).padStart(2, "0") : "·";

    const displayName = sp.isAnonymous ? t("anonymous") : sp.name;
    const nameClass = sp.isAnonymous ? "sp-name is-anon" : "sp-name";

    const cornersHtml =
      tierKey === "t66" || tierKey === "t100" ? cornerOrnamentSvg() : "";

    const metaParts = [];
    if (sp.latestDate) metaParts.push(t("latestFmt", { date: sp.latestDate }));
    const metaHtml = metaParts.length
      ? `<span class="sp-meta">${escapeHtml(metaParts.join(" · "))}</span>`
      : "";

    const noteHtml = sp.latestNote
      ? `<span class="sp-note">“${escapeHtml(sp.latestNote)}”</span>`
      : "";

    const rows = sp.records.map((record) => `<div class="sp-history-row">
      <span>${record.date ? `<time>${escapeHtml(record.date)}</time> · ` : ""}${escapeHtml(record.note || t("noNote"))}</span>
      <strong>${escapeHtml(cur + record.amount)}</strong>
    </div>`).join("");

    const timesText =
      sp.times > 1 ? t("timesFmt", { n: sp.times }) : t("singleTime");


    const cardClass = `sponsor-card tier-${escapeHtml(tierKey)} ${rankClass}`;
    const hasBoardEffect = ["t20", "t66", "t100"].includes(tierKey);
    const heading = `
      ${hasBoardEffect ? '<span class="sp-board-light" aria-hidden="true"></span>' : ""}
      ${buildBoardGrains(tierKey)}
      <span class="sp-foil" aria-hidden="true"></span>
      ${cornersHtml}
      <span class="sp-rank">${rankText}</span>
      ${renderAvatarHtml(sp)}
      <span class="sp-main">
        <span class="sp-head">
          <span class="${nameClass}">${escapeHtml(displayName)}</span>
          ${tierLabel ? `<span class="sp-badge">${escapeHtml(tierLabel)}</span>` : ""}
          ${metaHtml}
        </span>
        ${noteHtml}
      </span>
      <span class="sp-right">
        <span class="sp-amount">${escapeHtml(cur + sp.totalAmount)}</span>
        <span class="sp-times">${escapeHtml(timesText)}</span>
      </span>`;

    if (sp.times === 1 && sp.records.length === 1 && sp.records[0].amount === sp.totalAmount) {
      return `<article class="${cardClass}">
        <button type="button" class="sp-summary sp-single">${heading}</button>
      </article>`;
    }

    return `<details class="${cardClass}">
      <summary class="sp-summary">
        ${heading}
        <svg class="sp-chevron" viewBox="0 0 16 16" aria-hidden="true"><path d="m4 6 4 4 4-4"/></svg>
      </summary>
      <div class="sp-disclosure">
        <div class="sp-history">
          <div class="sp-history-title">${escapeHtml(t("recordTitle"))}</div>
          ${rows}
        </div>
      </div>
    </details>`;
  }

  const systemAppearance = window.matchMedia("(prefers-color-scheme: dark)");
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  let entryObserver;
  let grainObserver;

  const foilAnimations = new WeakMap();
  const disclosures = new WeakMap();

  function playCardFoil(trigger) {
    const foil = trigger.querySelector(".sp-foil");
    if (reducedMotion.matches || !foil?.animate || foilAnimations.has(foil)) return;
    trigger.classList.add("foil-interacted");
    const animation = foil.animate([
      { transform: "translateX(-110%)" },
      { transform: "translateX(110%)" }
    ], { duration: 1050, easing: "ease-out" });
    foilAnimations.set(foil, animation);
    animation.onfinish = animation.oncancel = () => {
      if (foilAnimations.get(foil) === animation) foilAnimations.delete(foil);
    };
  }

  const cardTiltAnimations = new WeakMap();
  const boardLightAnimations = new WeakMap();
  let pressedCard = null;

  function cardTiltAt(trigger, event) {
    if (event.type === "click" && event.detail === 0) return [2, -2.5];
    const rect = trigger.getBoundingClientRect();
    const normalize = (value) => Math.max(-1, Math.min(1, value * 2 - 1));
    const x = normalize((event.clientX - rect.left) / rect.width);
    const y = normalize((event.clientY - rect.top) / rect.height);
    return Math.hypot(x, y) < .12 ? [2, -2.5] : [-y * 5.5, x * 4.5];
  }

  function releaseCardPress(event) {
    if (!pressedCard || (event?.pointerId != null && event.pointerId !== pressedCard.pointerId)) return;
    const {card, trigger} = pressedCard;
    card.classList.remove("card-pressed");
    playBoardLight(trigger, 0, 0, "release");
    pressedCard = null;
  }

  function bindCardPress(list) {
    list.addEventListener("pointerdown", (event) => {
      const trigger = event.target.closest(".sp-summary");
      if (!trigger || !event.isPrimary || event.button !== 0 || reducedMotion.matches) return;
      const card = trigger.parentElement;
      if (cardTiltAnimations.has(card)) return;
      releaseCardPress();
      const [x, y] = cardTiltAt(trigger, event);
      card.style.setProperty("--card-tilt-x", `${x}deg`);
      card.style.setProperty("--card-tilt-y", `${y}deg`);
      card.classList.add("card-pressed");
      playBoardLight(trigger, x, y, "press");
      pressedCard = {card, trigger, pointerId: event.pointerId};
    });
    list.addEventListener("pointerout", (event) => {
      if (pressedCard && !pressedCard.trigger.contains(event.relatedTarget)) releaseCardPress(event);
    });
    window.addEventListener("pointerup", releaseCardPress);
    window.addEventListener("pointercancel", releaseCardPress);
    window.addEventListener("blur", releaseCardPress);
  }

  function playBoardLight(trigger, x, y, phase = "tap") {
    const layer = trigger.querySelector(".sp-board-light");
    if (!layer?.animate) return;
    const previous = boardLightAnimations.get(layer);
    if (reducedMotion.matches) { previous?.cancel(); return; }
    const style = getComputedStyle(layer);
    const from = {opacity: Number(style.opacity), transform: style.transform};
    const dx = y * 5;
    const dy = -x * 2.5;
    const near = `translate(${-dx}px, ${-dy}px)`;
    const far = `translate(${dx}px, ${dy}px)`;
    const frames = phase === "press" ? [from, {opacity: .64, transform: near}]
      : phase === "release" ? [from, {opacity: 0, transform: from.transform}]
      : [from, {opacity: 1, transform: near, offset: .24}, {opacity: 0, transform: far}];
    previous?.cancel();
    const motion = layer.animate(frames, {
      duration: phase === "press" ? 150 : phase === "release" ? 240 : 620,
      easing: "cubic-bezier(.25,.65,.3,1)", fill: phase === "press" ? "forwards" : "none"
    });
    boardLightAnimations.set(layer, motion);
    const clear = () => {
      if (boardLightAnimations.get(layer) === motion) boardLightAnimations.delete(layer);
    };
    motion.oncancel = clear;
    if (phase !== "press") motion.onfinish = clear;
  }

  function playCardTilt(trigger, event) {
    const card = trigger.parentElement;
    if (reducedMotion.matches || !card.animate || cardTiltAnimations.has(card)) return;
    const [x, y] = cardTiltAt(trigger, event);
    playBoardLight(trigger, x, y);
    const animation = card.animate([
      {transform: getComputedStyle(card).transform},
      {transform: `perspective(920px) rotateX(${x}deg) rotateY(${y}deg) scale(.992)`, offset: .32},
      {transform: "perspective(920px) rotateX(0deg) rotateY(0deg) scale(1)"}
    ], {duration: 260, easing: "cubic-bezier(.37,0,.22,1)"});
    cardTiltAnimations.set(card, animation);
    animation.onfinish = animation.oncancel = () => {
      if (cardTiltAnimations.get(card) === animation) cardTiltAnimations.delete(card);
    };
  }

  function playGrainBurst(trigger, event) {
    if (reducedMotion.matches) return;
    const layer = trigger.querySelector(".sp-grain-burst");
    if (!layer?.animate || layer.childElementCount) return;
    const {left, top, width, height} = trigger.getBoundingClientRect();
    if (!width || !height) return;
    const clamp = (value) => Math.max(12, Math.min(88, value));
    const x = event.detail ? clamp((event.clientX - left) / width * 100) : 50;
    const y = event.detail ? clamp((event.clientY - top) / height * 100) : 50;
    const count = trigger.parentElement.classList.contains("tier-t100") ? 8 : 5;
    for (let i = 0; i < count; i++) {
      const grain = document.createElement("span");
      grain.className = "sp-grain";
      grain.style.setProperty("--gx", `${x}%`);
      grain.style.setProperty("--gy", `${y}%`);
      layer.append(grain);
      const angle = i * 2 * Math.PI / count + .24;
      const distance = 15 + (i % 4) * 6;
      const dx = Math.cos(angle) * distance * 1.4;
      const dy = Math.sin(angle) * distance * .72;
      const motion = grain.animate([
        {opacity: 0, transform: "translate(0,0) scale(.55)"},
        {opacity: .8, offset: .22},
        {opacity: 0, transform: `translate(${dx}px,${dy}px) scale(.75)`}
      ], {duration: 510 + (i % 3) * 55, easing: "cubic-bezier(.18,.58,.35,1)"});
      const remove = () => grain.remove();
      motion.finished.then(remove, remove);
    }
  }

  function handleCardClick(event) {
    const trigger = event.target.closest(".sp-summary");
    if (!trigger) return;
    playGrainBurst(trigger, event);
    playCardTilt(trigger, event);
    playCardFoil(trigger);
    if (trigger.classList.contains("sp-single")) return;

    const card = trigger.parentElement;
    const panel = card.querySelector(".sp-disclosure");
    const previous = disclosures.get(card);
    const opening = previous ? !previous.opening : !card.open;
    if ((!panel.animate || reducedMotion.matches) && !previous) return;
    event.preventDefault();

    const panelStyle = card.open ? getComputedStyle(panel) : null;
    const fromHeight = panelStyle ? parseFloat(panelStyle.height) : 0;
    const fromOpacity = panelStyle ? Number(panelStyle.opacity) : 0;
    previous?.animation.cancel();
    delete card.dataset.closing;
    if (!panel.animate || reducedMotion.matches) {
      disclosures.delete(card);
      card.open = opening;
      return;
    }

    card.open = true;
    if (!opening) card.dataset.closing = "true";
    const animation = panel.animate([
      { height: `${fromHeight}px`, opacity: fromOpacity },
      { height: `${opening ? panel.scrollHeight : 0}px`, opacity: opening ? 1 : 0 }
    ], { duration: opening ? 300 : 230, easing: "cubic-bezier(.2,.72,.25,1)", fill: "both" });
    disclosures.set(card, { animation, opening });
    animation.onfinish = () => {
      if (disclosures.get(card)?.animation !== animation) return;
      card.open = opening;
      delete card.dataset.closing;
      disclosures.delete(card);
      animation.cancel();
    };
  }

  function watchCardEntries(list) {
    entryObserver?.disconnect();
    if (!("IntersectionObserver" in window) || reducedMotion.matches) return;

    entryObserver = new IntersectionObserver((entries, observer) => {
      for (const {target, isIntersecting} of entries) {
        if (!isIntersecting) continue;
        target.classList.remove("await-entry");
        target.classList.add("has-entered");
        observer.unobserve(target);
      }
    }, { threshold: 0 });

    for (const card of list.querySelectorAll(".sponsor-card")) {
      card.classList.add("await-entry");
      entryObserver.observe(card);
    }
  }

  function watchBoardGrains(list) {
    grainObserver?.disconnect();
    if (!("IntersectionObserver" in window)) return;
    grainObserver = new IntersectionObserver((entries) => {
      for (const {target, isIntersecting} of entries) {
        target.classList.toggle("grains-visible", isIntersecting);
      }
    });
    for (const layer of list.querySelectorAll(".sp-grains")) grainObserver.observe(layer);
  }

  function renderBoard() {
    const listEl = document.getElementById("sponsor-list");
    if (!listEl) return;

    const items = [...state.sponsors];
    const isRanked = state.sortMode === "rank";

    if (isRanked) {
      items.sort(
        (a, b) =>
          b.totalAmount - a.totalAmount ||
          b.times - a.times ||
          (b.latestDate || "").localeCompare(a.latestDate || "")
      );
    } else {
      items.sort(
        (a, b) =>
          (b.latestDate || "").localeCompare(a.latestDate || "") ||
          b.totalAmount - a.totalAmount
      );
    }

    listEl.innerHTML = items
      .map((sp, idx) => buildCardHtml(sp, idx, isRanked))
      .join("") || `<p class="empty">${escapeHtml(t("empty"))}</p>`;

    bindAvatarFallbacks(listEl);
    watchCardEntries(listEl);
    watchBoardGrains(listEl);
  }

  function renderAllText() {
    if (!state.config) return;
    const cur = state.config.currency || "¥";

    document.documentElement.lang = state.lang === "zh" ? "zh-CN" : "en";
    document.getElementById("top-title").textContent = t("topTitle");
    document.getElementById("lang-btn").textContent = t("langSwitch");

    const quoteStr =
      (state.config.quote && state.config.quote[state.lang]) || "感谢支持呀";
    document.getElementById("quote-text").textContent = quoteStr;

    const totalTimes = state.sponsors.reduce((s, x) => s + x.times, 0);
    const totalAmt = Number(
      state.sponsors.reduce((s, x) => s + x.totalAmount, 0).toFixed(2)
    );

    document.getElementById("stat-times").textContent = t("statReceived", {
      times: totalTimes
    });
    document.getElementById("stat-count").textContent = t("statSupporters", {
      count: state.sponsors.length
    });
    document.getElementById("stat-total").innerHTML = `${escapeHtml(
      t("statTotal", { cur, total: totalAmt })
    )}`;

    const qr = state.config.qrcodes?.[0];
    const activeQr = Boolean(qr?.image && qr.image !== "assets/wechat-qr.svg");
    const trigger = document.getElementById("qr-trigger");
    const placeholder = document.getElementById("qr-placeholder");
    trigger.hidden = !activeQr;
    trigger.setAttribute("aria-label", t("qrZoom"));
    placeholder.hidden = activeQr;
    placeholder.textContent = t("qrPending");
    document.getElementById("qr-caption").textContent = qr?.name?.[state.lang] || "";
    document.getElementById("qr-sub").textContent = activeQr ? t("modalHint") : "";
    if (activeQr) {
      document.getElementById("qr-modal-img").alt = qr?.name?.[state.lang] || t("qrZoom");
    }
    const sample = document.getElementById("demo-label");
    sample.hidden = !state.config.demo;
    sample.textContent = t("demo");
    document.getElementById("board-title").textContent = t("boardTitle");
    document.getElementById("tab-rank").textContent = t("tabRank");
    document.getElementById("tab-recent").textContent = t("tabRecent");
    document.getElementById("modal-title").textContent = t("modalTitle");
    document.getElementById("modal-hint").textContent = t("modalHint");
    document.getElementById("modal-close").textContent = t("close");
    renderAppearance();
    renderBoard();
  }

  function currentAppearance() {
    return document.documentElement.dataset.theme || (systemAppearance.matches ? "dark" : "light");
  }

  function renderAppearance() {
    const next = currentAppearance() === "dark" ? "toLight" : "toDark";
    document.getElementById("theme-btn").textContent = t(next);
    renderQrImage();
  }

  function renderQrImage() {
    const qr = state.config?.qrcodes?.[0];
    if (!qr?.image || qr.image === "assets/wechat-qr.svg") return;
    const path = (currentAppearance() === "dark" && qr.imageDark) || qr.image;
    for (const id of ["qr-img", "qr-modal-img"]) {
      const img = document.getElementById(id);
      if (img.getAttribute("src") !== path) img.src = path;
    }
  }

  let warmedQr;
  function warmAlternateQr() {
    if (reducedMotion.matches || !document.startViewTransition) return;
    const qr = state.config?.qrcodes?.[0];
    if (!qr?.image || !qr.imageDark || qr.image === qr.imageDark) return;
    const path = currentAppearance() === "dark" ? qr.image : qr.imageDark;
    let url;
    try { url = new URL(path, document.baseURI); } catch (_) { return; }
    // Only prepare images already hosted with this page, never third-party assets.
    if (url.protocol !== location.protocol || url.origin !== location.origin || url.host !== location.host) return;
    warmedQr = new Image();
    warmedQr.fetchPriority = "low";
    warmedQr.src = url.href;
    warmedQr.decode?.().catch(() => {});
  }

  async function toggleAppearance(event) {
    const root = document.documentElement;
    if (root.classList.contains("theme-ripple")) return;
    const next = currentAppearance() === "dark" ? "light" : "dark";
    function apply() {
      root.dataset.theme = next;
      try { localStorage.setItem("sponsor-color-mode", next); } catch (_) { /* Still applies to this visit. */ }
      renderAppearance();
    }

    if (reducedMotion.matches || !document.startViewTransition) {
      apply();
      return;
    }

    const rect = event.currentTarget.getBoundingClientRect();
    const x = rect.left + rect.width / 2;
    const y = rect.top + rect.height / 2;
    const radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    root.style.setProperty("--ripple-x", `${x}px`);
    root.style.setProperty("--ripple-y", `${y}px`);
    // Leave room for the feather so the farthest corner ends fully opaque.
    root.style.setProperty("--ripple-radius", `${Math.ceil(radius) + 22}px`);
    root.classList.add("theme-ripple");

    try {
      const transition = document.startViewTransition(apply);
      transition.ready.catch(() => {});
      await transition.finished;
    } catch (_) {
      if (root.dataset.theme !== next) apply();
    } finally {
      root.classList.remove("theme-ripple");
      for (const prop of ["--ripple-x", "--ripple-y", "--ripple-radius"]) root.style.removeProperty(prop);
    }
  }

  function bindQrInteraction() {
    const button = document.getElementById("qr-trigger");
    const sheet = button.querySelector(".qr-sheet");
    const modal = document.getElementById("qr-modal");
    let press = null;
    let settling = false;

    function tiltAt(event) {
      const rect = button.getBoundingClientRect();
      const clamp = (value) => Math.max(-1, Math.min(1, value));
      const x = clamp((event.clientX - rect.left) / rect.width * 2 - 1);
      const y = clamp((event.clientY - rect.top) / rect.height * 2 - 1);
      if (Math.hypot(x, y) < .12) return [2.4, -3];
      return [-y * 7.5, x * 7.5];
    }
    function liftPress() { sheet.classList.remove("is-pressed"); }
    function openZoom() { if (!modal.open) modal.showModal(); }

    button.addEventListener("pointerdown", (event) => {
      if (!event.isPrimary || event.button !== 0 || settling || reducedMotion.matches) return;
      press = tiltAt(event);
      sheet.style.setProperty("--tilt-x", `${press[0]}deg`);
      sheet.style.setProperty("--tilt-y", `${press[1]}deg`);
      sheet.classList.add("is-pressed");
    });
    button.addEventListener("pointerup", liftPress);
    for (const type of ["pointerleave", "pointercancel", "blur"]) {
      button.addEventListener(type, () => { liftPress(); press = null; });
    }
    button.addEventListener("click", (event) => {
      if (settling || modal.open) return;
      liftPress();
      const tilt = event.detail === 0 ? [2.4, -3] : (press || tiltAt(event));
      press = null;
      if (reducedMotion.matches || !sheet.animate) { openZoom(); return; }

      settling = true;
      const neutral = "perspective(740px) rotateX(0deg) rotateY(0deg) scale(1)";
      const motion = sheet.animate([
        { transform: getComputedStyle(sheet).transform },
        { transform: `perspective(740px) rotateX(${tilt[0]}deg) rotateY(${tilt[1]}deg) scale(.986)`, offset: .34 },
        { transform: neutral }
      ], { duration: 260, easing: "cubic-bezier(.37,0,.22,1)" });
      // Let the card settle behind the sheet rather than delaying the opening.
      openZoom();
      const finish = () => { settling = false; };
      motion.finished.then(finish, finish);
    });
    function closeSheet() {
      if (!modal.open || modal.classList.contains("is-closing")) return;
      if (reducedMotion.matches || !modal.animate) { modal.close(); return; }
      const from = getComputedStyle(modal).transform;
      modal.classList.add("is-closing");
      const motion = modal.animate([
        { transform: from },
        { transform: "translateY(100%)" }
      ], { duration: 220, easing: "cubic-bezier(.4,0,.8,.55)", fill: "forwards" });
      const finish = () => {
        modal.close();
        modal.classList.remove("is-closing");
        motion.cancel();
      };
      motion.finished.then(finish, finish);
    }

    document.getElementById("modal-close").addEventListener("click", closeSheet);
    modal.addEventListener("cancel", (event) => {
      event.preventDefault();
      closeSheet();
    });
    modal.addEventListener("click", (event) => {
      if (event.target !== modal) return;
      const {left, right, top, bottom} = modal.getBoundingClientRect();
      if (event.clientX < left || event.clientX >= right || event.clientY < top || event.clientY >= bottom) closeSheet();
    });
  }

  async function init() {
    systemAppearance.addEventListener("change", renderAppearance);
    document.getElementById("theme-btn").addEventListener("click", toggleAppearance);
    const list = document.getElementById("sponsor-list");
    list.addEventListener("click", handleCardClick);
    bindCardPress(list);
    const syncParticleVisibility = () => list.classList.toggle("grains-suspended", document.hidden);
    document.addEventListener("visibilitychange", syncParticleVisibility);
    syncParticleVisibility();
    renderAppearance();
    try {
      const [cfgRes, spRes] = await Promise.all([
        fetch("data/config.json"),
        fetch("data/sponsors.json")
      ]);
      if (!cfgRes.ok || !spRes.ok) throw new Error("Missing sponsor data");
      state.config = await cfgRes.json();
      const rawSponsors = await spRes.json();
      state.lang = state.config.defaultLanguage || "zh";
      state.sponsors = normalizeSponsors(rawSponsors, state.config.tiers || []);
    } catch (err) {
      // 若用户直接用 file:// 双击打开，使用内联兜底数据保证可预览
      if (location.protocol === "file:" && window.__FALLBACK_DATA__) {
        state.config = window.__FALLBACK_DATA__.config;
        state.sponsors = normalizeSponsors(
          window.__FALLBACK_DATA__.sponsors,
          state.config.tiers
        );
      } else {
        document.getElementById("sponsor-list").textContent = t("error");
        return;
      }
    }

    renderAllText();
    warmAlternateQr();
    if (state.config.christmas?.enabled) window.startWinter?.(currentAppearance);

    document.getElementById("lang-btn").addEventListener("click", () => {
      state.lang = state.lang === "zh" ? "en" : "zh";
      renderAllText();
    });

    document.querySelectorAll(".seg-tabs button").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.sortMode = btn.getAttribute("data-sort");
        document
          .querySelectorAll(".seg-tabs button")
          .forEach((b) => b.setAttribute("aria-pressed", String(b === btn)));
        renderBoard();
      });
    });

    bindQrInteraction();
  }

  document.addEventListener("DOMContentLoaded", init);
})();
