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

  function normalizeText(str) {
    return String(str ?? "")
      .toLowerCase()
      .replace(/đ/g, "d")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "");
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

  // ================= INSTANT VIEW SWITCHER & HERO SERVICES REVEAL =================
  const heroViewServicesBtn = document.getElementById("heroViewServicesBtn");
  const closeSubsidiaryRevealBtn = document.getElementById("closeSubsidiaryRevealBtn");
  const subsidiaryToggleLabel = document.getElementById("subsidiaryToggleLabel");
  const subsidiaryRevealSection = document.getElementById("chon-cong-ty");
  const subsidiaryHub = document.getElementById("subsidiaryHub");

  function setSubsidiaryReveal(open, shouldScroll = false) {
    if (!subsidiaryRevealSection) return;
    subsidiaryRevealSection.hidden = false;
    if (subsidiaryHub) subsidiaryHub.hidden = !open;
    if (heroViewServicesBtn) {
      heroViewServicesBtn.setAttribute("aria-expanded", open ? "true" : "false");
    }
    if (closeSubsidiaryRevealBtn) {
      closeSubsidiaryRevealBtn.setAttribute("aria-expanded", open ? "true" : "false");
      closeSubsidiaryRevealBtn.classList.toggle("is-collapsed", !open);
    }
    if (subsidiaryToggleLabel) {
      subsidiaryToggleLabel.textContent = open ? "Thu gọn" : "Mở rộng";
    }
    if (open && shouldScroll) {
      requestAnimationFrame(() => {
        subsidiaryRevealSection.scrollIntoView({ behavior: "smooth", block: "start" });
      });
    }
  }

  heroViewServicesBtn?.addEventListener("click", () => {
    setSubsidiaryReveal(true, true);
  });

  closeSubsidiaryRevealBtn?.addEventListener("click", () => {
    const isCurrentlyOpen = !subsidiaryHub?.hidden;
    setSubsidiaryReveal(!isCurrentlyOpen, false);
  });

  function updateFloatingContact(viewKey) {
    const contact = DIVISION_CONTACTS[viewKey] || DIVISION_CONTACTS.overview;
    const fabZaloLink = document.getElementById("fabZaloLink");
    const fabZaloLabel = document.getElementById("fabZaloLabel");
    const fabCallLink = document.getElementById("fabCallLink");
    const fabCallLabel = document.getElementById("fabCallLabel");
    const hdrCallLink = document.getElementById("hdrCallLink");
    const hdrCallLabel = document.getElementById("hdrCallLabel");

    if (fabZaloLink) fabZaloLink.href = `https://zalo.me/${contact.phone}`;
    if (fabZaloLabel) fabZaloLabel.textContent = contact.zaloLabel;
    if (fabCallLink) fabCallLink.href = `tel:${contact.phone}`;
    if (fabCallLabel) fabCallLabel.textContent = contact.callLabel;
    if (hdrCallLink) hdrCallLink.href = `tel:${contact.phone}`;
    if (hdrCallLabel) hdrCallLabel.textContent = contact.displayPhone || contact.callLabel.replace(/^Gọi\s+/, "");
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
      if (el.classList.contains("top-nav-tab") || el.classList.contains("nav-link") || el.classList.contains("div-pill")) {
        const isMatch = el.dataset.switchView === target;
        el.classList.toggle("active", isMatch);
        if (el.hasAttribute("aria-selected")) {
          el.setAttribute("aria-selected", isMatch ? "true" : "false");
        }
      }
    });

    updateFloatingContact(target);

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
    showToast(next === "dark" ? "Đã bật chế độ Tối (Midnight Navy – Gold)" : "Đã bật chế độ Sáng (Porcelain Navy – Gold)");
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
      const plate = document.getElementById("calcPlateInput")?.value.trim() || "";
      const slot = document.getElementById("calcTimeSlot")?.value || "";
      const extras = [plate ? `Biển số/Xe: ${plate}` : "", slot ? `Khung giờ: ${slot}` : ""].filter(Boolean).join(" · ");
      const msg = `Chào AUTO Đức Hiếu (Đức Hữu), mình muốn đặt lịch ${service.name} cho xe ${car.label} (${priceText})${extras ? ` — ${extras}` : ""}.`;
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
            <h3>${escapeHTML(svc.name)}</h3>
            <div class="service-card-head">
              <span class="service-cat-badge">${escapeHTML(svc.categoryLabel)}</span>
              <span class="result-time">${escapeHTML(svc.time)}</span>
            </div>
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
  let highlightedPartCode = "";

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
        const isHighlighted = highlightedPartCode && part.code.toLowerCase() === highlightedPartCode.toLowerCase();
        const safeImg = /^(https?:\/\/|\.\/assets\/|assets\/|data:image\/(png|jpeg|jpg|webp|gif);base64,)/i.test(String(part.image || "").trim())
          ? String(part.image).trim()
          : "./assets/parts-brake.jpg";
        return `
        <article class="part-card ${isHighlighted ? "part-highlight" : ""}" data-part-code-card="${escapeHTML(part.code)}">
          <div class="part-img-wrap">
            <img src="${escapeHTML(safeImg)}" alt="${escapeHTML(part.name)}" width="900" height="600" loading="lazy" decoding="async" onerror="this.src='./assets/parts-brake.jpg'" />
            <span class="stock-badge ${statusClass}">${escapeHTML(part.status || "Sẵn hàng")}</span>
          </div>
          <div class="part-body">
            <div class="part-code-row">
              <span class="part-code">MÃ: ${escapeHTML(part.code)}</span>
              <div class="part-code-actions">
                <button type="button" class="copy-code-btn" data-copy-code="${escapeHTML(part.code)}" title="Sao chép mã phụ tùng">Copy mã</button>
                <button type="button" class="copy-code-btn share-part-btn" data-share-part="${escapeHTML(part.code)}" title="Sao chép link sản phẩm này để gửi Zalo">
                  <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.59 13.51 6.83 3.98M15.41 6.51l-6.82 3.98"/></svg>
                  <span>Link</span>
                </button>
              </div>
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

    const shareBtn = e.target.closest("[data-share-part]");
    if (shareBtn) {
      const code = shareBtn.dataset.sharePart;
      const base = `${window.location.origin}${window.location.pathname}`;
      const shareUrl = `${base}?part=${encodeURIComponent(code)}#phu-tung-hoang-son`;
      navigator.clipboard?.writeText(shareUrl).catch(() => {});
      showToast(`Đã copy link chia sẻ mã ${code} — gửi trực tiếp qua Zalo!`);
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
      <div class="hl-booking-row">
        <input type="text" id="hlPlateInput" placeholder="Dòng xe / Biển số (VD: Ford Ranger 14C-088.99)" aria-label="Dòng xe hoặc biển số máy dầu" maxlength="48" />
        <select id="hlTimeSlot" aria-label="Khung giờ mang xe tới Hoàng Long">
          <option value="">Khung giờ tới xưởng...</option>
          <option value="Hôm nay - Sáng">Hôm nay · Sáng</option>
          <option value="Hôm nay - Chiều">Hôm nay · Chiều</option>
          <option value="Ngày mai - Sáng">Ngày mai · Sáng</option>
          <option value="Ngày mai - Chiều">Ngày mai · Chiều</option>
        </select>
      </div>
      <div class="contact-btn-row">
        <a href="tel:0398533566" class="btn-hl-primary">
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/></svg>
          <span>Hoàng Long: 0398.533.566</span>
        </a>
        <a href="https://zalo.me/0398533566" target="_blank" rel="noopener" class="btn-zalo" data-hl-zalo="1">Đặt lịch Zalo 0398.533.566</a>
      </div>`;
  }

  hlSymptomResult?.addEventListener("click", (e) => {
    const zaloBtn = e.target.closest("[data-hl-zalo]");
    if (!zaloBtn) return;
    const info = DIESEL_SYMPTOMS[activeSymptom];
    const plate = document.getElementById("hlPlateInput")?.value.trim() || "";
    const slot = document.getElementById("hlTimeSlot")?.value || "";
    const extras = [plate ? `Xe/Biển số: ${plate}` : "", slot ? `Khung giờ: ${slot}` : ""].filter(Boolean).join(" · ");
    const msg = `Chào Bơm kim Hoàng Long, xe mình có dấu hiệu "${info?.title || "lỗi bơm kim"}"${extras ? ` (${extras})` : ""} — cần tư vấn kiểm tra tại 485 Vũ Văn Hiếu.`;
    navigator.clipboard?.writeText(msg).catch(() => {});
    showToast("Đã copy thông tin kiểm tra & mở Zalo Hoàng Long (0398.533.566)");
  });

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

  // ================= TOP GLOBAL SITE SEARCH =================
  const globalSearchInput = document.getElementById("globalSearchInput");
  const globalSearchClear = document.getElementById("globalSearchClear");
  const globalSearchResults = document.getElementById("globalSearchResults");
  let currentGlobalItems = [];

  function buildGlobalSearchIndex() {
    const items = [
      {
        badge: "Đơn vị",
        title: "AUTO Đức Hiếu — Chăm sóc xe hơi",
        sub: "Rửa xe, dán film cách nhiệt / PPF, đánh bóng, phủ Ceramic · 751 QL18, Hà Tu, Quảng Ninh · Zalo Đức Hữu 0983.678.282",
        meta: "Mở mục",
        keywords: "cham soc xe rua xe film ppf ceramic danh bong duc hieu duc huu 0983678282 751 ql18 ha tu google maps",
        action: () => switchView("duc-hieu"),
      },
      {
        badge: "Đơn vị",
        title: "Phụ tùng Ô tô Hoàng Sơn",
        sub: "Tra mã phụ tùng chính hãng & OEM theo số VIN · 83 QL18, Hạ Long · Zalo Thuyên 0972.219.288",
        meta: "Mở mục",
        keywords: "phu tung hoang son tra ma vin 83 ql18 ha long nguyen thi thuyen 0972219288 google maps",
        action: () => switchView("hoang-son"),
      },
      {
        badge: "Đơn vị",
        title: "Bơm Kim Cao Áp Hoàng Long",
        sub: "Cân chỉnh kim phun điện tử & bơm cao áp Common Rail · 485 Vũ Văn Hiếu · Zalo 0398.533.566",
        meta: "Mở mục",
        keywords: "bom kim cao ap phun dien tu common rail diesel bosch denso delphi hoang long 485 vu van hieu ha tu 0398533566",
        action: () => switchView("hoang-long"),
      },
      {
        badge: "Tổng quan",
        title: "Hợp tác doanh nghiệp (B2B) & Địa chỉ Google Maps 3 xưởng",
        sub: "Danh bạ Zalo, chỉ đường 3 cơ sở tại Hạ Long và hotline đối tác 0972.219.288",
        meta: "Xem danh bạ",
        keywords: "hop tac doanh nghiep b2b gara showroom dia chi chi duong google maps lien he hotline zalo cam ket",
        action: () => switchView("overview", { scrollTargetId: "hop-tac" }),
      },
    ];

    Object.entries(CAR_TYPES).forEach(([carKey, info]) => {
      items.push({
        badge: "Tra giá rửa xe",
        title: `Giá rửa xe ${info.label} (${info.desc})`,
        sub: "AUTO Đức Hiếu · Bọt tuyết, xịt gầm, hút bụi, lau khô",
        meta: formatCurrency(info.washPrice),
        keywords: `gia rua xe ${info.label} ${info.desc} ${info.washPrice}`,
        action: () => {
          selectedCalcService = "wash";
          selectedCalcCar = carKey;
          renderCalculatorServiceChips();
          calcCarGroup?.querySelectorAll(".car-btn").forEach((el) => el.classList.toggle("active", el.dataset.car === carKey));
          renderCalculator();
          switchView("duc-hieu", { scrollTargetId: "tra-gia" });
        },
      });
    });

    Store.getServices().forEach((svc) => {
      const basePrice = Number(svc.prices?.sedan) || 0;
      items.push({
        badge: "Dịch vụ Đức Hiếu",
        title: svc.name,
        sub: `${svc.categoryLabel}${svc.shortDesc ? ` · ${svc.shortDesc}` : ""}`,
        meta: basePrice > 0 ? `Từ ${formatCurrency(basePrice)}` : "Báo giá",
        keywords: `${svc.name} ${svc.categoryLabel} ${svc.shortDesc} ${(svc.items || []).join(" ")}`,
        action: () => {
          selectedCalcService = svc.id;
          renderCalculatorServiceChips();
          renderCalculator();
          switchView("duc-hieu", { scrollTargetId: "tra-gia" });
        },
      });
    });

    Store.getCareProducts().forEach((prod) => {
      items.push({
        badge: CARE_CAT_NAMES[prod.category] || "Đồ chăm sóc xe",
        title: prod.name,
        sub: prod.desc || "Bán trực tiếp tại xưởng AUTO Đức Hiếu",
        meta: formatCurrency(prod.price),
        keywords: `${prod.name} ${prod.desc || ""} ${CARE_CAT_NAMES[prod.category] || ""} do cham soc duc hieu`,
        action: () => {
          activeCareFilter = "all";
          productTabs?.querySelectorAll(".tab-btn").forEach((el) => {
            const isAll = el.dataset.prodFilter === "all";
            el.classList.toggle("active", isAll);
            el.setAttribute("aria-selected", isAll ? "true" : "false");
          });
          renderCareProducts();
          switchView("duc-hieu", { scrollTargetId: "san-pham" });
        },
      });
    });

    Store.getParts().forEach((part) => {
      items.push({
        badge: `Mã ${part.code}`,
        title: part.name,
        sub: `${part.compat || PART_CAT_NAMES[part.category] || "Phụ tùng Hoàng Sơn"} · ${part.status || "Sẵn hàng"}`,
        meta: formatPartPrice(part.price),
        keywords: `${part.code} ${part.name} ${part.compat || ""} ${PART_CAT_NAMES[part.category] || ""} phu tung hoang son`,
        action: () => {
          activePartCat = "all";
          partSearchQuery = part.code;
          if (partsSearchInput) partsSearchInput.value = part.code;
          partsCategoryTabs?.querySelectorAll(".tab-btn").forEach((el) => {
            const isAll = el.dataset.partCat === "all";
            el.classList.toggle("active", isAll);
            el.setAttribute("aria-selected", isAll ? "true" : "false");
          });
          renderHoangSonParts();
          switchView("hoang-son", { scrollTargetId: "phu-tung-hoang-son" });
        },
      });
    });

    const hlSpecialties = [
      { title: "Cân chỉnh & Phục hồi Kim phun điện tử", desc: "Bosch, Denso, Delphi, VDO (Solenoid & Piezo)" },
      { title: "Sửa chữa & Đại tu Bơm cao áp CP1/CP3/CP4/HP3/HP4", desc: "Thay van điều áp SCV/DRV chính hãng" },
      { title: "Thử tải Băng test & Cấp mã IMA / QR", desc: "Xuất mã bù lưu lượng chuẩn ECU" },
      { title: "Vệ sinh siêu âm & Súc hệ thống dầu Common Rail", desc: "Loại bỏ muội than và mạt kim loại thanh Rail" },
      { title: "Bơm cơ, Kim cơ & Hệ thống EUI / HEUI", desc: "Xe tải nặng, xe ben, xe khách, máy công trình" },
    ];
    hlSpecialties.forEach((sp) => {
      items.push({
        badge: "Bơm kim Hoàng Long",
        title: sp.title,
        sub: sp.desc,
        meta: "Xem chi tiết",
        keywords: `${sp.title} ${sp.desc} bom kim hoang long common rail`,
        action: () => switchView("hoang-long", { scrollTargetId: "hl-dich-vu" }),
      });
    });

    Object.entries(DIESEL_SYMPTOMS).forEach(([symKey, info]) => {
      items.push({
        badge: "Chẩn đoán xe dầu",
        title: info.title,
        sub: info.cause,
        meta: "Chẩn đoán",
        keywords: `${info.title} ${info.cause} ${info.action} trieu chung xe dau common rail`,
        action: () => {
          activeSymptom = symKey;
          hlSymptomTabs?.querySelectorAll(".symptom-btn").forEach((el) => el.classList.toggle("active", el.dataset.symptom === symKey));
          renderSymptomResult();
          switchView("hoang-long", { scrollTargetId: "hlSymptomChecker" });
        },
      });
    });

    return items;
  }

  function closeGlobalSearch() {
    if (globalSearchResults) globalSearchResults.hidden = true;
  }

  function renderGlobalSearch(rawQuery) {
    if (!globalSearchResults) return;
    const q = normalizeText(rawQuery).trim();
    if (globalSearchClear) globalSearchClear.hidden = q.length === 0;
    if (!q) {
      closeGlobalSearch();
      return;
    }

    const terms = q.split(/\s+/).filter(Boolean);
    const index = buildGlobalSearchIndex();
    const matches = index
      .filter((entry) => {
        const hay = normalizeText(`${entry.badge} ${entry.title} ${entry.sub} ${entry.meta} ${entry.keywords}`);
        return terms.every((t) => hay.includes(t));
      })
      .slice(0, 10);

    currentGlobalItems = matches;
    if (matches.length === 0) {
      globalSearchResults.innerHTML = `<div class="gs-empty">Không tìm thấy nội dung khớp "${escapeHTML(rawQuery)}". Thử từ khóa khác hoặc gọi Zalo <strong>0972.219.288</strong>.</div>`;
    } else {
      globalSearchResults.innerHTML = matches
        .map(
          (item, i) => `
          <button type="button" class="gs-item" role="option" data-gs-idx="${i}">
            <div class="gs-item-main">
              <div class="gs-item-top">
                <span class="gs-badge">${escapeHTML(item.badge)}</span>
                <span class="gs-title">${escapeHTML(item.title)}</span>
              </div>
              <span class="gs-sub">${escapeHTML(item.sub)}</span>
            </div>
            <span class="gs-meta">${escapeHTML(item.meta)}</span>
          </button>`
        )
        .join("");
    }
    globalSearchResults.hidden = false;
  }

  globalSearchInput?.addEventListener("input", (e) => renderGlobalSearch(e.target.value));
  globalSearchInput?.addEventListener("focus", (e) => {
    if (e.target.value.trim()) renderGlobalSearch(e.target.value);
  });
  globalSearchInput?.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      closeGlobalSearch();
      globalSearchInput.blur();
    } else if (e.key === "Enter" && currentGlobalItems.length > 0 && !globalSearchResults.hidden) {
      e.preventDefault();
      currentGlobalItems[0].action();
      closeGlobalSearch();
    }
  });

  globalSearchClear?.addEventListener("click", () => {
    if (globalSearchInput) {
      globalSearchInput.value = "";
      globalSearchInput.focus();
    }
    closeGlobalSearch();
    if (globalSearchClear) globalSearchClear.hidden = true;
  });

  globalSearchResults?.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-gs-idx]");
    if (!btn) return;
    const item = currentGlobalItems[Number(btn.dataset.gsIdx)];
    if (item) {
      item.action();
      closeGlobalSearch();
    }
  });

  document.addEventListener("click", (e) => {
    if (!e.target.closest(".top-search-wrap")) {
      closeGlobalSearch();
    }
  });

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

  function applyPartDeepLink() {
    const partParam = new URLSearchParams(window.location.search).get("part");
    if (!partParam) return false;
    highlightedPartCode = partParam.trim();
    partSearchQuery = highlightedPartCode;
    activePartCat = "all";
    if (partsSearchInput) partsSearchInput.value = highlightedPartCode;
    partsCategoryTabs?.querySelectorAll(".tab-btn").forEach((el) => {
      const isAll = el.dataset.partCat === "all";
      el.classList.toggle("active", isAll);
      el.setAttribute("aria-selected", isAll ? "true" : "false");
    });
    renderHoangSonParts();
    switchView("hoang-son", { skipHash: true, scrollTargetId: "hoangSonGrid" });
    return true;
  }

  renderAllCatalogs();
  renderSymptomResult();
  if (!applyPartDeepLink()) {
    syncViewFromHash();
  }

  // Live re-render when admin.html updates anything locally or on cloud
  Store.onUpdate(() => renderAllCatalogs());

  // Pull from Supabase Cloud if configured
  Store.syncFromCloud({ includeTransactions: false })
    .then(() => {
      if (highlightedPartCode) renderHoangSonParts();
    })
    .catch(() => {
      // Gracefully stay on local cached/default catalogs if offline
    });
})();
