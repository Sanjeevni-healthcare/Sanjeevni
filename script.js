// Sanjeevani single-page presentation interactions, demo shopping, plan management,
// panic-alert history, and online consultation booking.

document.addEventListener('DOMContentLoaded', () => {
  // ---------------- Intro logo animation ----------------
  const splash = document.getElementById('introSplash');
  const splashLogo = document.getElementById('introLogo');

  function playIntroLogo() {
    if (!splash || !splashLogo) return;

    // Keep the logo large and centered first.
    requestAnimationFrame(() => {
      setTimeout(() => {
        const target = document.querySelector('.brand img');
        if (!target) {
          splash.classList.add('is-fading');
          setTimeout(() => splash.remove(), 250);
          return;
        }

        if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
          splashLogo.style.transform = 'none';
          splash.classList.add('is-fading');
          setTimeout(() => splash.remove(), 250);
          return;
        }

        const from = splashLogo.getBoundingClientRect();
        const to = target.getBoundingClientRect();
        const fromCx = from.left + from.width / 2;
        const fromCy = from.top + from.height / 2;
        const toCx = to.left + to.width / 2;
        const toCy = to.top + to.height / 2;
        const dx = toCx - fromCx;
        const dy = toCy - fromCy;
        const scale = to.width / from.width;

        splashLogo.style.transform = `translate3d(${dx}px, ${dy}px, 0) scale(${scale})`;
        splash.classList.add('is-moving');

        // Fade the white intro away only after the logo has reached its real header position.
        setTimeout(() => {
          splash.classList.add('is-fading');
          setTimeout(() => splash.remove(), 600);
        }, 1180);
      }, 850);
    });
  }

  playIntroLogo();

  const header = document.querySelector('.topbar');
  const links = [...document.querySelectorAll('nav a[data-page]')];
  const pages = [...document.querySelectorAll('.page[data-page]')];

  // Each browser gets its own persistent Sanjeevani user profile.
  // This prevents panic counts, plans and bookings from being shared between users.
  let userId = null;
  try { userId = localStorage.getItem('sanjeevaniUserId'); } catch {}
  if (!userId) {
    userId = (window.crypto && crypto.randomUUID)
      ? crypto.randomUUID()
      : `user-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
    try { localStorage.setItem('sanjeevaniUserId', userId); } catch {}
  }

  const userKey = key => `sanjeevani:${userId}:${key}`;
  const storage = {
    get(key, fallback) {
      try { return JSON.parse(localStorage.getItem(userKey(key))) ?? fallback; } catch { return fallback; }
    },
    set(key, value) {
      try { localStorage.setItem(userKey(key), JSON.stringify(value)); } catch {}
    }
  };

  const state = {
    userId,
    panicCount: storage.get('panicCount', 0),
    panicHistory: storage.get('panicHistory', []),
    plan: storage.get('plan', null),
    consultationBookings: storage.get('consultations', []),
  };

  const plans = {
    'Basic Plan': { level: 1, price: 199, unit: 'month' },
    'Society Plan': { level: 2, price: 199, unit: 'person' },
    'Family Plan': { level: 3, price: 299, unit: 'member' },
    'Premium Plan': { level: 4, price: 599, unit: 'month' },
  };

  const doctors = [
    { name: 'Dr. Ananya Sharma', specialty: 'General Physician', fee: 299, slots: ['10:00 AM', '12:00 PM', '03:00 PM', '06:00 PM'] },
    { name: 'Dr. Rahul Mehta', specialty: 'Emergency Care Specialist', fee: 399, slots: ['09:00 AM', '11:00 AM', '02:00 PM', '05:00 PM'] },
    { name: 'Dr. Priya Nair', specialty: 'Family Physician', fee: 349, slots: ['10:30 AM', '01:00 PM', '04:00 PM', '07:00 PM'] },
  ];

  const money = value => `₹${Number(value).toLocaleString('en-IN')}`;

  function setActivePage(pageId, pushHash = true) {
    const page = pages.find(p => p.dataset.page === pageId) || pages.find(p => p.dataset.page === 'overview');
    if (!page) return;
    const id = page.dataset.page;
    pages.forEach(p => p.classList.toggle('active', p === page));
    links.forEach(link => link.classList.toggle('active', link.dataset.page === id));
    if (pushHash) history.replaceState(null, '', `#${id}`);
    window.scrollTo({ top: 0, behavior: 'smooth' });
    revealVisibleContent(page);
    if (id === 'account') renderAccountPage();
    if (id === 'consult') renderConsultDoctors();
  }

  function revealVisibleContent(page) {
    const items = page.querySelectorAll('.section-head, .cards article, .wide-card, .revenue-grid > div, .plans article, .included, .spec-table, .staffing, .device, .comparison, .metrics-grid article, .financial-grid > div, .costs, .advantages li, .projection div, .vision-list div, .panic-card, .account-card, .consult-doctor-card');
    items.forEach((item, index) => {
      item.classList.remove('js-reveal', 'is-visible');
      item.style.transitionDelay = `${Math.min(index % 5, 4) * 60}ms`;
      requestAnimationFrame(() => item.classList.add('js-reveal', 'is-visible'));
    });
  }

  setActivePage(location.hash.replace('#', '') || 'overview', false);
  links.forEach(link => link.addEventListener('click', e => {
    e.preventDefault();
    setActivePage(link.dataset.page);
  }));
  window.addEventListener('hashchange', () => setActivePage(location.hash.replace('#', '') || 'overview', false));

  const updateHeader = () => header?.classList.toggle('scrolled', window.scrollY > 12);
  updateHeader();
  window.addEventListener('scroll', updateHeader, { passive: true });

  // ---------------- Panic button ----------------
  const panicModal = document.getElementById('panicModal');
  const panicMessage = document.getElementById('panicMessage');
  const panicCountEls = [...document.querySelectorAll('[data-panic-count]')];
  const panicHistoryEl = document.getElementById('panicHistory');

  function updatePanicUI() {
    panicCountEls.forEach(el => el.textContent = state.panicCount);
    if (!panicHistoryEl) return;
    if (!state.panicHistory.length) {
      panicHistoryEl.innerHTML = '<p class="muted">No panic alerts have been sent yet.</p>';
      return;
    }
    panicHistoryEl.innerHTML = state.panicHistory.slice().reverse().map((entry, i) => `
      <div class="history-row">
        <span class="history-dot">!</span>
        <div><strong>Emergency alert ${state.panicHistory.length - i}</strong><small>${entry}</small></div>
      </div>
    `).join('');
  }

  function sendPanicAlert() {
    state.panicCount += 1;
    const stamp = new Date().toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' });
    state.panicHistory.push(stamp);
    storage.set('panicCount', state.panicCount);
    storage.set('panicHistory', state.panicHistory);
    updatePanicUI();
    panicMessage.textContent = `Notified! Sanjeevani recorded emergency alert #${state.panicCount}.`;
    panicModal.classList.add('open');
  }

  document.querySelectorAll('.panic-trigger').forEach(btn => btn.addEventListener('click', sendPanicAlert));
  document.getElementById('closePanic')?.addEventListener('click', () => panicModal.classList.remove('open'));
  panicModal?.addEventListener('click', e => { if (e.target === panicModal) panicModal.classList.remove('open'); });
  updatePanicUI();

  // ---------------- Plan / account ----------------
  function renderAccountPage() {
    const currentEl = document.getElementById('currentPlanCard');
    const upgradeEl = document.getElementById('upgradeOptions');
    if (!currentEl || !upgradeEl) return;

    if (!state.plan) {
      currentEl.innerHTML = `
        <div class="plan-icon">○</div><div><p class="eyebrow">CURRENT PLAN</p><h2>No active plan</h2><p class="muted">Buy a Sanjeevani plan from the Business Model page.</p></div>`;
      upgradeEl.innerHTML = '<p class="muted">Buy a plan first. Once active, your plan can only move upward to a higher tier.</p>';
      return;
    }

    const current = plans[state.plan.name];
    currentEl.innerHTML = `
      <div class="plan-icon">✓</div>
      <div class="current-plan-main"><p class="eyebrow">ACTIVE PLAN</p><h2>${state.plan.name}</h2><strong>${money(state.plan.price)} / ${state.plan.unit}</strong><p class="muted">Purchased ${state.plan.purchasedAt}</p></div>
      <div class="plan-lock"><span>Level ${current.level}</span><small>Downgrade locked</small></div>
    `;

    const higherPlans = Object.entries(plans)
      .filter(([, info]) => info.level > current.level)
      .sort((a, b) => a[1].level - b[1].level);

    if (!higherPlans.length) {
      upgradeEl.innerHTML = '<div class="max-plan">Premium Plan is the highest available level. No further upgrade is available.</div>';
      return;
    }

    upgradeEl.innerHTML = higherPlans.map(([name, info]) => `
      <article class="upgrade-card">
        <div><p class="eyebrow">LEVEL ${info.level}</p><h3>${name}</h3><strong>${money(info.price)} / ${info.unit}</strong></div>
        <button class="upgrade-btn" data-upgrade="${name}">Upgrade</button>
      </article>
    `).join('');

    upgradeEl.querySelectorAll('[data-upgrade]').forEach(btn => btn.addEventListener('click', () => upgradePlan(btn.dataset.upgrade)));
  }

  function buyPlan(name) {
    const chosen = plans[name];
    if (!chosen) return;
    if (state.plan && chosen.level < plans[state.plan.name].level) {
      alert('Downgrades are not available. You can only upgrade your current plan.');
      return;
    }
    state.plan = { name, price: chosen.price, unit: chosen.unit, purchasedAt: new Date().toLocaleDateString('en-IN') };
    storage.set('plan', state.plan);
    renderAccountPage();
    openAccountNotice(`${name} is now your active plan.`);
  }

  function upgradePlan(name) {
    if (!state.plan) return buyPlan(name);
    const target = plans[name];
    const current = plans[state.plan.name];
    if (!target || target.level <= current.level) {
      alert('Only a higher plan can be selected.');
      return;
    }
    state.plan = { name, price: target.price, unit: target.unit, purchasedAt: new Date().toLocaleDateString('en-IN') };
    storage.set('plan', state.plan);
    renderAccountPage();
    openAccountNotice(`Plan upgraded to ${name}.`);
  }

  function openAccountNotice(message) {
    const el = document.getElementById('accountNotice');
    if (!el) return;
    el.textContent = message;
    el.classList.add('show');
    setTimeout(() => el.classList.remove('show'), 2600);
  }

  document.querySelectorAll('.buy-plan-btn').forEach(button => button.addEventListener('click', () => buyPlan(button.dataset.plan)));

  // ---------------- Online consultation ----------------
  function renderConsultDoctors() {
    const box = document.getElementById('consultDoctorGrid');
    if (!box) return;
    box.innerHTML = doctors.map((doctor, index) => `
      <article class="consult-doctor-card">
        <div class="doctor-avatar">${doctor.name.split(' ').slice(-1)[0].charAt(0)}</div>
        <div class="doctor-info-block">
          <p class="eyebrow">AVAILABLE ONLINE</p>
          <h3>${doctor.name}</h3>
          <p class="muted">${doctor.specialty}</p>
          <strong>${money(doctor.fee)} / consultation</strong>
          <div class="slot-row">${doctor.slots.map(slot => `<button class="slot-btn" data-doctor="${index}" data-slot="${slot}">${slot}</button>`).join('')}</div>
        </div>
      </article>
    `).join('');

    box.querySelectorAll('.slot-btn').forEach(btn => btn.addEventListener('click', () => bookConsultation(Number(btn.dataset.doctor), btn.dataset.slot)));
  }

  function bookConsultation(index, slot) {
    const doctor = doctors[index];
    const booking = { doctor: doctor.name, specialty: doctor.specialty, fee: doctor.fee, slot, bookedAt: new Date().toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }) };
    state.consultationBookings.push(booking);
    storage.set('consultations', state.consultationBookings);
    const list = document.getElementById('bookingHistory');
    if (list) renderBookingHistory();
    openAccountNotice(`Online consultation booked with ${doctor.name} at ${slot}.`);
  }

  function renderBookingHistory() {
    const list = document.getElementById('bookingHistory');
    if (!list) return;
    if (!state.consultationBookings.length) {
      list.innerHTML = '<p class="muted">No online consultations booked yet.</p>';
      return;
    }
    list.innerHTML = state.consultationBookings.slice().reverse().map(item => `
      <div class="history-row consult-history"><span class="history-dot">✓</span><div><strong>${item.doctor}</strong><small>${item.specialty} • ${item.slot} • ${money(item.fee)}</small><small>Booked ${item.bookedAt}</small></div></div>
    `).join('');
  }
  renderBookingHistory();

  // ---------------- Cart ----------------
  const cart = [];
  const panel = document.getElementById('cartPanel');
  const overlay = document.getElementById('cartOverlay');
  const itemsEl = document.getElementById('cartItems');
  const totalEl = document.getElementById('cartTotal');
  const countEl = document.getElementById('cartCount');
  const openBtn = document.getElementById('openCart');
  const closeBtn = document.getElementById('closeCart');
  const checkoutBtn = document.getElementById('checkoutBtn');

  const openCart = () => { panel.classList.add('open'); overlay.classList.add('open'); };
  const closeCart = () => { panel.classList.remove('open'); overlay.classList.remove('open'); };

  function renderCart() {
    if (!cart.length) itemsEl.innerHTML = '<div class="empty-cart">Your cart is empty.</div>';
    else itemsEl.innerHTML = cart.map((item, index) => `
      <div class="cart-item"><div><h3>${item.name}</h3><small>${money(item.price)} / ${item.unit}</small><div class="qty-controls"><button data-action="minus" data-index="${index}">−</button><strong>${item.qty}</strong><button data-action="plus" data-index="${index}">+</button></div></div><div class="cart-price">${money(item.price * item.qty)}</div></div>
    `).join('');
    const total = cart.reduce((sum, item) => sum + item.price * item.qty, 0);
    const count = cart.reduce((sum, item) => sum + item.qty, 0);
    totalEl.textContent = money(total);
    countEl.textContent = count;
    checkoutBtn.disabled = !cart.length;
    checkoutBtn.style.opacity = cart.length ? '1' : '.5';
  }

  document.querySelectorAll('.buy-device-btn').forEach(button => button.addEventListener('click', () => addToCart(button)));
  function addToCart(button) {
    const name = button.dataset.buy;
    const price = Number(button.dataset.price);
    const unit = button.dataset.unit;
    const existing = cart.find(item => item.name === name);
    if (existing) existing.qty += 1; else cart.push({ name, price, unit, qty: 1 });
    renderCart();
    openCart();
  }
  itemsEl.addEventListener('click', e => {
    const btn = e.target.closest('button[data-action]');
    if (!btn) return;
    const index = Number(btn.dataset.index);
    const item = cart[index];
    if (!item) return;
    item.qty += btn.dataset.action === 'plus' ? 1 : -1;
    if (item.qty <= 0) cart.splice(index, 1);
    renderCart();
  });
  openBtn.addEventListener('click', openCart);
  closeBtn.addEventListener('click', closeCart);
  overlay.addEventListener('click', closeCart);
  checkoutBtn.addEventListener('click', () => {
    if (!cart.length) return;
    alert('Your order has been placed.');
    cart.length = 0;
    renderCart();
    closeCart();
  });
  renderCart();
});
