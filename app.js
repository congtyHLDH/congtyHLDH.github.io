/* =========================================================
   CÔNG TY CỔ PHẦN HOÀNG LONG ĐỨC HIẾU — Customer Web App
   - Pure customer-facing portal (100% separated from admin.html)
   - Reads live catalogs & services from HLDHStore (Local + Supabase Cloud Sync)
   ========================================================= */

(() => {
  const Store = window.HLDHStore;
  const { CAR_TYPES, DIVISION_CONTACTS, DIESEL_SYMPTOMS, CARE_CAT_NAMES, PART_CAT_NAMES } = Store;

  let activeView = "overview";
  let selectedCalcService = "wash";
  let selectedCalcCar = "sedan";
  let activeServiceFilter = "all";
  let activeCareFilter = "all";
  let activePartCat = "all";
  let partSearchQuery = "";
  let activeSymptom = "hard-start";

  function formatCurrency(amount) {
    return new Intl.NumberFormat("vi-VN").format(Number(amount) || 0) + "đ";
  }

  function formatPartPrice(amount) {
    if (!amount || Number(amount) <= 0) return "Liên hệ báo giá";
    return formatCurrency(amount);
  }

  function escapeHTML(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  let toastTimer = null;
  function showToast(message) {
    const toastEl = document.getElementById("toast");
    if (!toastEl) return;
    toastEl.textContent = message;
    toastEl.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove("show"), 2600);
  }

  // ================= INSTANT VIEW SWITCHER =================
  const mobileMenuBtn = document.getElementById("mobileMenuBtn");
  const mobileNavDrawer = document.getElementById("mobileNavDrawer");

  function updateFloatingContact(viewKey) {
    const contact = DIVISION_CONTACTS[viewKey] || DIVISION_CONTACTS.overview;
    const fabZaloLink = document.getElementById("fabZaloLink");
    const fabZaloLabel = document.getElementById("fabZaloLabel");
    const fabCallLink = document.getElementById("fabCallLink");
    const fabCallLabel = document.getElementById("fabCallLabel");

    if (fabZaloLink) fabZaloLink.href = `https://zalo.me/${contact.phone}`;
    if (fabZaloLabel) fabZaloLabel.textContent = contact.zaloLabel;
    if (fabCallLink) fabCallLink.href = `tel:${contact.phone}`;
    if (fabCallLabel) fabCallLabel.textContent = contact.callLabel;
  }

  function switchView(viewKey, options = {}) {
    const validViews = ["overview", "duc-hieu", "hoang-son", "hoang-long"];
    const target = validViews.includes(viewKey) ? viewKey : "overview";
    activeView = target;

    document.querySelectorAll("[data-view-panel]").forEach((panel) => {
      const isMatch = panel.dataset.viewPanel === target;
      panel.hidden = !isMatch;
      panel.classList.toggle("active", isMatch);
    });

    document.querySelectorAll("[data-switch-view]").forEach((el) => {
      if (el.classList.contains("nav-link") || el.classList.contains("div-pill")) {
        const isMatch = el.dataset.switchView === target;
        el.classList.toggle("active", isMatch);
        if (el.hasAttribute("aria-selected")) {
          el.setAttribute("aria-selected", isMatch ? "true" : "false");
        }
      }
    });

    updateFloatingContact(target);
    mobileNavDrawer?.classList.remove("open");
    mobileMenuBtn?.setAttribute("aria-expanded", "false");

    if (!options.skipHash) {
      const hash = DIVISION_CONTACTS[target]?.hash;
      if (hash && history.replaceState) {
        history.replaceState(null, "", hash);
      }
    }

    if (options.scrollTargetId) {
      requestAnimationFrame(() => {
        const el = document.getElementById(options.scrollTargetId);
        if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
      });
    } else if (!options.noScrollTop) {
      window.scrollTo({ top: 0, behavior: "instant" });
    }
  }

  document.addEventListener("click", (e) => {
    const switcher = e.target.closest("[data-switch-view]");
    if (switcher) {
      switchView(switcher.dataset.switchView);
    }
  });

  document.getElementById("heroPriceBtn")?.addEventListener("click", () => {
    switchView("duc-hieu", { scrollTargetId: "tra-gia" });
  });

  function syncViewFromHash() {
    const h = window.location.hash;
    if (h === "#duc-hieu-auto" || h === "#tra-gia" || h === "#dich-vu" || h === "#san-pham") {
      switchView("duc-hieu", { skipHash: true, scrollTargetId: h !== "#duc-hieu-auto" ? h.slice(1) : undefined });
    } else if (h === "#phu-tung-hoang-son") {
      switchView("hoang-son", { skipHash: true });
    } else if (h === "#bom-kim-hoang-long") {
      switchView("hoang-long", { skipHash: true });
    } else {
      switchView("overview", { skipHash: true, noScrollTop: true });
    }
  }

  window.addEventListener("hashchange", syncViewFromHash);

  // ================= THEME TOGGLE =================
  const themeToggleBtn = document.getElementById("themeToggle");
  const themeLabel = document.getElementById("themeLabel");

  function applyTheme(theme) {
    const valid = theme === "dark" ? "dark" : "light";
    document.documentElement.setAttribute("data-theme", valid);
    if (themeLabel) themeLabel.textContent = valid === "dark" ? "Sáng" : "Tối";
  }

  applyTheme(Store.getTheme());

  themeToggleBtn?.addEventListener("click", () => {
    const next = document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark";
    Store.setTheme(next);
    applyTheme(next);
    showToast(next === "dark" ? "Đã bật Dark Mode (Nền Đen – Line Xanh Dương)" : "Đã bật Light Mode (Nền Trắng – Nhấn Đỏ)");
  });

  function closeMobileDrawer() {
    mobileNavDrawer?.classList.remove("open");
    mobileMenuBtn?.setAttribute("aria-expanded", "false");
  }

  mobileMenuBtn?.addEventListener("click", (e) => {
    e.stopPropagation();
    const isOpen = mobileNavDrawer?.classList.toggle("open");
    mobileMenuBtn.setAttribute("aria-expanded", isOpen ? "true" : "false");
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && mobileNavDrawer?.classList.contains("open")) {
      closeMobileDrawer();
      mobileMenuBtn?.focus();
    }
  });

  document.addEventListener("click", (e) => {
    if (
      mobileNavDrawer?.classList.contains("open") &&
      !mobileNavDrawer.contains(e.target) &&
      !mobileMenuBtn?.contains(e.target)
    ) {
      closeMobileDrawer();
    }
  });

  // ================= AUTO ĐỨC HIẾU: DYNAMIC CALCULATOR & SERVICES =================
  const calcServiceGroup = document.getElementById("calcServiceGroup");
  const calcCarGroup = document.getElementById("calcCarGroup");

  function renderCalculatorServiceChips() {
    if (!calcServiceGroup) return;
    const services = Store.getServices();
    if (!services.some((s) => s.id === selectedCalcService) && services.length > 0) {
      selectedCalcService = services[0].id;
    }

    calcServiceGroup.innerHTML = services
      .map(
        (svc) => `
      <button type="button" class="select-chip ${svc.id === selectedCalcService ? "active" : ""}" data-calc-service="${escapeHTML(svc.id)}">
        <span class="chip-title">${escapeHTML(svc.name)}</span>
        <span class="chip-sub">${escapeHTML(svc.time || svc.categoryLabel)}</span>
      </button>`
      )
      .join("");
  }

  function renderCalculator() {
    const services = Store.getServices();
    const service = services.find((s) => s.id === selectedCalcService) || services[0];
    const car = CAR_TYPES[selectedCalcCar];
    if (!service || !car) return;

    const price = Number(service.prices?.[selectedCalcCar]) || 0;
    document.getElementById("resultServiceBadge").textContent = service.name;
    document.getElementById("resultCarTag").textContent = `Dòng xe: ${car.label} (${car.desc})`;
    document.getElementById("resultPrice").textContent =
      price <= 0 ? "Liên hệ báo giá" : service.id === "wash" ? formatCurrency(price) : `Từ ${formatCurrency(price)}`;
    document.getElementById("resultTime").textContent = `Thời gian dự kiến: ${service.time || "Theo tình trạng xe"}`;
    document.getElementById("resultItems").innerHTML = (service.items || [])
      .map((i) => `<li>${escapeHTML(i)}</li>`)
      .join("");
  }

  calcServiceGroup?.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-calc-service]");
    if (!btn) return;
    selectedCalcService = btn.dataset.calcService;
    calcServiceGroup.querySelectorAll(".select-chip").forEach((el) => el.classList.toggle("active", el === btn));
    renderCalculator();
  });

  calcCarGroup?.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-car]");
    if (!btn) return;
    selectedCalcCar = btn.dataset.car;
    calcCarGroup.querySelectorAll(".car-btn").forEach((el) => el.classList.toggle("active", el === btn));
    renderCalculator();
  });

  document.getElementById("calcZaloBtn")?.addEventListener("click", () => {
    const services = Store.getServices();
    const service = services.find((s) => s.id === selectedCalcService);
    const car = CAR_TYPES[selectedCalcCar];
    if (service && car) {
      const p = Number(service.prices?.[selectedCalcCar]) || 0;
      const priceText = p <= 0 ? "Báo giá trực tiếp" : service.id === "wash" ? formatCurrency(p) : `Từ ${formatCurrency(p)}`;
      const msg = `Chào AUTO Đức Hiếu (Đức Hữu), mình muốn đặt lịch ${service.name} cho xe ${car.label} (${priceText}).`;
      navigator.clipboard?.writeText(msg).catch(() => {});
      showToast("Đã copy nội dung đặt lịch & mở Zalo Đức Hữu (0983.678.282)");
    }
  });

  document.querySelectorAll("[data-jump-service]").forEach((link) => {
    link.addEventListener("click", () => {
      if (link.dataset.jumpService) {
        activeServiceFilter = link.dataset.jumpService;
        updateServiceTabsUI();
        renderServices();
      }
    });
  });

  const serviceTabs = document.getElementById("serviceTabs");
  const servicesGrid = document.getElementById("servicesGrid");

  function updateServiceTabsUI() {
    serviceTabs?.querySelectorAll(".tab-btn").forEach((btn) => {
      const active = btn.dataset.filter === activeServiceFilter;
      btn.classList.toggle("active", active);
      btn.setAttribute("aria-selected", active ? "true" : "false");
    });
  }

  function renderServices() {
    if (!servicesGrid) return;
    const services = Store.getServices();
    const knownMainIds = ["wash", "interior", "polish", "ceramic", "film", "glass"];
    const list = services.filter((s) => {
      if (activeServiceFilter === "all") return true;
      if (activeServiceFilter === "other") return !knownMainIds.includes(s.id);
      return s.id === activeServiceFilter;
    });

    servicesGrid.innerHTML = list.length
      ? list
          .map(
            (svc) => `
          <article class="service-card">
            <div class="service-card-head">
              <span class="service-cat-badge">${escapeHTML(svc.categoryLabel)}</span>
              <span class="result-time">${escapeHTML(svc.time)}</span>
            </div>
            <h3>${escapeHTML(svc.name)}</h3>
            <p>${escapeHTML(svc.shortDesc)}</p>
            <div class="price-tiers">
              ${(svc.tiers && svc.tiers.length > 0
                ? svc.tiers
                : [
                    { label: "Sedan / CUV / SUV", price: formatPartPrice(svc.prices?.sedan), highlight: true },
                    { label: "MPV / Bán tải", price: formatPartPrice(svc.prices?.mpv), highlight: true },
                  ]
              )
                .map(
                  (tier) => `
                <div class="tier-row">
                  <span>${escapeHTML(tier.label)}</span>
                  <strong class="${tier.highlight ? "accent-price" : ""}">${escapeHTML(tier.price)}</strong>
                </div>`
                )
                .join("")}
            </div>
          </article>`
          )
          .join("")
      : `<div class="empty-state">Chưa có dịch vụ trong nhóm này.</div>`;
  }

  serviceTabs?.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-filter]");
    if (!btn) return;
    activeServiceFilter = btn.dataset.filter;
    updateServiceTabsUI();
    renderServices();
  });

  // ================= AUTO ĐỨC HIẾU: CARE PRODUCTS =================
  const productTabs = document.getElementById("productTabs");
  const productsGrid = document.getElementById("productsGrid");

  function renderCareProducts() {
    if (!productsGrid) return;
    const careProducts = Store.getCareProducts();
    const filtered = careProducts.filter((p) => activeCareFilter === "all" || p.category === activeCareFilter);
    if (filtered.length === 0) {
      productsGrid.innerHTML = `<div class="empty-state">Chưa có sản phẩm trong nhóm này.</div>`;
      return;
    }

    productsGrid.innerHTML = filtered
      .map((p) => {
        const statusClass = p.status === "Tạm hết hàng" ? "out" : p.status === "Sắp hết hàng" ? "low" : "";
        return `
        <article class="product-card">
          <div class="product-top-row">
            <span class="prod-cat">${escapeHTML(CARE_CAT_NAMES[p.category] || p.category)}</span>
            <span class="stock-badge ${statusClass}">${escapeHTML(p.status)}</span>
          </div>
          <h3>${escapeHTML(p.name)}</h3>
          <p>${escapeHTML(p.desc || "Sản phẩm chăm sóc & phụ kiện bán trực tiếp tại xưởng Đức Hiếu.")}</p>
          <div class="product-footer">
            <span class="product-price">${formatCurrency(p.price)}</span>
            <span class="product-tag-local">Mua tại xưởng</span>
          </div>
        </article>`;
      })
      .join("");
  }

  productTabs?.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-prod-filter]");
    if (!btn) return;
    activeCareFilter = btn.dataset.prodFilter;
    productTabs.querySelectorAll(".tab-btn").forEach((el) => {
      const active = el === btn;
      el.classList.toggle("active", active);
      el.setAttribute("aria-selected", active ? "true" : "false");
    });
    renderCareProducts();
  });

  // ================= PHỤ TÙNG Ô TÔ HOÀNG SƠN: CATALOG =================
  const hoangSonGrid = document.getElementById("hoangSonGrid");
  const partsSearchInput = document.getElementById("partsSearchInput");
  const partsCategoryTabs = document.getElementById("partsCategoryTabs");

  function renderHoangSonParts() {
    if (!hoangSonGrid) return;
    const hoangSonParts = Store.getParts();
    const q = partSearchQuery.trim().toLowerCase();
    const filtered = hoangSonParts.filter((item) => {
      const matchCat = activePartCat === "all" || item.category === activePartCat;
      const matchQuery =
        !q ||
        item.name.toLowerCase().includes(q) ||
        item.code.toLowerCase().includes(q) ||
        (item.compat || "").toLowerCase().includes(q);
      return matchCat && matchQuery;
    });

    if (filtered.length === 0) {
      hoangSonGrid.innerHTML = `<div class="empty-state">Không tìm thấy phụ tùng khớp từ khóa "${escapeHTML(partSearchQuery)}". Thử xóa bộ lọc hoặc nhắn Zalo Nguyễn Thị Thuyên (0972.219.288) để tra theo số VIN!</div>`;
      return;
    }

    hoangSonGrid.innerHTML = filtered
      .map((part) => {
        const statusClass = part.status === "Đặt hàng 1-2 ngày" || part.status === "Sắp hết" ? "low" : "";
        return `
        <article class="part-card">
          <div class="part-img-wrap">
            <img src="${escapeHTML(part.image || "./assets/parts-brake.jpg")}" alt="${escapeHTML(part.name)}" width="900" height="600" loading="lazy" decoding="async" onerror="this.src='./assets/parts-brake.jpg'" />
            <span class="stock-badge ${statusClass}">${escapeHTML(part.status || "Sẵn hàng")}</span>
          </div>
          <div class="part-body">
            <div class="part-code-row">
              <span class="part-code">MÃ: ${escapeHTML(part.code)}</span>
              <button type="button" class="copy-code-btn" data-copy-code="${escapeHTML(part.code)}" title="Sao chép mã phụ tùng">Copy mã</button>
            </div>
            <h3 class="part-title">${escapeHTML(part.name)}</h3>
            <p class="part-compat">${escapeHTML(part.compat || PART_CAT_NAMES[part.category] || "Liên hệ kiểm tra tương thích theo VIN")}</p>
            <div class="part-footer">
              <span class="part-price">${formatPartPrice(part.price)}</span>
              <a href="https://zalo.me/0972219288" target="_blank" rel="noopener" class="part-ask-btn" data-ask-part="${escapeHTML(part.code)}">Đặt / Zalo Thuyên</a>
            </div>
          </div>
        </article>`;
      })
      .join("");
  }

  partsSearchInput?.addEventListener("input", (e) => {
    partSearchQuery = e.target.value;
    renderHoangSonParts();
  });

  partsCategoryTabs?.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-part-cat]");
    if (!btn) return;
    activePartCat = btn.dataset.partCat;
    partsCategoryTabs.querySelectorAll(".tab-btn").forEach((el) => {
      const active = el === btn;
      el.classList.toggle("active", active);
      el.setAttribute("aria-selected", active ? "true" : "false");
    });
    renderHoangSonParts();
  });

  hoangSonGrid?.addEventListener("click", (e) => {
    const copyBtn = e.target.closest("[data-copy-code]");
    if (copyBtn) {
      const code = copyBtn.dataset.copyCode;
      navigator.clipboard?.writeText(code).catch(() => {});
      showToast(`Đã sao chép mã phụ tùng: ${code}`);
      return;
    }

    const askBtn = e.target.closest("[data-ask-part]");
    if (askBtn) {
      const code = askBtn.dataset.askPart;
      const part = Store.getParts().find((p) => p.code === code);
      if (part) {
        navigator.clipboard
          ?.writeText(`Chào Phụ tùng Hoàng Sơn (Nguyễn Thị Thuyên), mình hỏi mua: ${part.name} (Mã: ${part.code}, Giá: ${formatPartPrice(part.price)}).`)
          .catch(() => {});
        showToast(`Đã copy mã ${part.code} & mở Zalo Nguyễn Thị Thuyên (0972.219.288)`);
      }
    }
  });

  // ================= BƠM KIM CAO ÁP HOÀNG LONG: SYMPTOM CHECKER =================
  const hlSymptomTabs = document.getElementById("hlSymptomTabs");
  const hlSymptomResult = document.getElementById("hlSymptomResult");

  function renderSymptomResult() {
    const info = DIESEL_SYMPTOMS[activeSymptom];
    if (!info || !hlSymptomResult) return;
    hlSymptomResult.innerHTML = `
      <h4>${escapeHTML(info.title)}</h4>
      <p><strong>Nguyên nhân phổ biến:</strong> ${escapeHTML(info.cause)}</p>
      <p><strong>Xử lý tại Hoàng Long:</strong> ${escapeHTML(info.action)}</p>
      <div class="contact-btn-row">
        <a href="tel:0398533566" class="btn-hl-primary">Gọi Hoàng Long: 0398.533.566</a>
        <a href="https://zalo.me/0398533566" target="_blank" rel="noopener" class="btn-zalo">Zalo 0398.533.566</a>
      </div>`;
  }

  hlSymptomTabs?.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-symptom]");
    if (!btn) return;
    activeSymptom = btn.dataset.symptom;
    hlSymptomTabs.querySelectorAll(".symptom-btn").forEach((el) => el.classList.toggle("active", el === btn));
    renderSymptomResult();
  });

  function renderFeaturedWashPrices() {
    const wash = Store.getServices().find((s) => s.id === "wash");
    if (!wash) return;
    const sedan = Number(wash.prices?.sedan) || 100000;
    const mpv = Number(wash.prices?.mpv) || 120000;
    const pillEl = document.getElementById("featWashPill");
    const sedanEl = document.getElementById("featWashSedan");
    const mpvEl = document.getElementById("featWashMpv");
    if (pillEl) pillEl.textContent = `Từ ${formatCurrency(sedan)}`;
    if (sedanEl) sedanEl.textContent = formatCurrency(sedan);
    if (mpvEl) mpvEl.textContent = formatCurrency(mpv);
  }

  // ================= RENDER ALL & LIVE SYNC =================
  function renderAllCatalogs() {
    applyTheme(Store.getTheme());
    renderFeaturedWashPrices();
    renderCalculatorServiceChips();
    renderCalculator();
    renderServices();
    renderCareProducts();
    renderHoangSonParts();
  }

  renderAllCatalogs();
  renderSymptomResult();
  syncViewFromHash();

  // Live re-render when admin.html updates anything locally or on cloud
  Store.onUpdate(() => renderAllCatalogs());

  // Pull from Supabase Cloud if configured
  Store.syncFromCloud({ includeTransactions: false }).catch(() => {
    // Gracefully stay on local cached/default catalogs if offline
  });
})();
