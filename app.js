/* ============================================================
   CATALOG (static reference data — not user data, so it isn't
   stored via window.storage; it just lives in this script)
   ============================================================ */
const PRODUCTS = [
  { id: 1, sku: 'DY-101', name: 'Wireless Mechanical Keyboard', category: 'Electronics',
    price: 79.99, baseStock: 25,
    img: 'https://images.unsplash.com/photo-1587829741301-dc798b83add3?w=600',
    desc: 'Compact 75% mechanical keyboard with hot-swappable switches and Bluetooth + USB-C connectivity. Built for long typing sessions at the desk.' },
  { id: 2, sku: 'DY-102', name: 'Noise Cancelling Headphones', category: 'Electronics',
    price: 149.50, baseStock: 15,
    img: 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=600',
    desc: 'Over-ear wireless headphones with active noise cancellation and a 30-hour battery life, tuned for focus work.' },
  { id: 3, sku: 'DY-103', name: '1080p Webcam', category: 'Electronics',
    price: 39.00, baseStock: 40,
    img: 'https://images.unsplash.com/photo-1587574293340-e0011c4e8ecf?w=600',
    desc: 'Full HD webcam with auto-focus and a built-in ring light — sharp video for calls and streams.' },
  { id: 4, sku: 'DY-104', name: 'Ergonomic Office Chair', category: 'Furniture',
    price: 189.99, baseStock: 10,
    img: 'https://images.unsplash.com/photo-1580480055273-228ff5388ef8?w=600',
    desc: 'Adjustable lumbar support chair with breathable mesh back and padded armrests for all-day sitting.' },
  { id: 5, sku: 'DY-105', name: 'Standing Desk Converter', category: 'Furniture',
    price: 129.00, baseStock: 12,
    img: 'https://images.unsplash.com/photo-1595515106969-1ce29566ff1c?w=600',
    desc: 'Height-adjustable desktop riser that turns any surface into a sit-stand workstation in seconds.' },
  { id: 6, sku: 'DY-106', name: 'Stainless Steel Water Bottle', category: 'Accessories',
    price: 24.99, baseStock: 60,
    img: 'https://images.unsplash.com/photo-1602143407151-7111542de6e8?w=600',
    desc: 'Insulated 750ml bottle that keeps drinks cold for 24 hours or hot for 12 — a desk-side staple.' },
  { id: 7, sku: 'DY-107', name: 'Canvas Backpack', category: 'Accessories',
    price: 54.50, baseStock: 30,
    img: 'https://images.unsplash.com/photo-1553062407-98eeb64c6a62?w=600',
    desc: 'Water-resistant canvas backpack with a padded 15" laptop sleeve and multiple organizer pockets.' },
  { id: 8, sku: 'DY-108', name: 'Smart LED Desk Lamp', category: 'Electronics',
    price: 32.75, baseStock: 22,
    img: 'https://images.unsplash.com/photo-1507473885765-e6ed057f782c?w=600',
    desc: 'Dimmable desk lamp with adjustable color temperature and a built-in USB charging port.' }
];
const MAX_GAUGE = 60; // reference max used to size the stock gauge bar

/* ============================================================
   STORAGE HELPERS
   All app data (users, sessions, stock, carts, orders) is personal
   (shared:false) — it's private to your Claude account and only
   visible in this artifact.
   ============================================================ */
async function sGet(key, fallback) {
  try {
    const res = await window.storage.get(key, false);
    return res ? JSON.parse(res.value) : fallback;
  } catch (e) {
    return fallback;
  }
}
async function sSet(key, value) {
  try {
    await window.storage.set(key, JSON.stringify(value), false);
  } catch (e) {
    console.error('Storage write failed for', key, e);
  }
}
async function sDelete(key) {
  try { await window.storage.delete(key, false); } catch (e) {}
}

async function hashPassword(pw) {
  const enc = new TextEncoder().encode(pw);
  const buf = await crypto.subtle.digest('SHA-256', enc);
  return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, '0')).join('');
}

/* ============================================================
   STATE
   ============================================================ */
let currentUser = null;   // { id, name, email }
let stockMap = {};        // { productId: qty }
let searchTerm = '';
let activeCategory = '';

async function loadStock() {
  const defaults = {};
  PRODUCTS.forEach(p => defaults[p.id] = p.baseStock);
  stockMap = await sGet('stock', defaults);
}
async function saveStock() { await sSet('stock', stockMap); }

async function loadSession() {
  const session = await sGet('session', null);
  if (!session) { currentUser = null; return; }
  const users = await sGet('users', []);
  currentUser = users.find(u => u.id === session.userId) || null;
}

async function getCart() {
  if (!currentUser) return [];
  return await sGet('cart:' + currentUser.id, []);
}
async function saveCart(items) {
  if (!currentUser) return;
  await sSet('cart:' + currentUser.id, items);
}
async function getOrders() {
  if (!currentUser) return [];
  return await sGet('orders:' + currentUser.id, []);
}

function fmt(n) { return '$' + Number(n).toFixed(2); }
function gaugeClass(stock) {
  if (stock <= 5) return 'crit';
  if (stock <= 15) return 'low';
  return 'ok';
}

/* ============================================================
   HEADER
   ============================================================ */
async function renderHeader() {
  const nav = document.getElementById('main-nav');
  const cart = await getCart();
  const count = cart.reduce((s, i) => s + i.quantity, 0);

  nav.innerHTML = `
    <a href="#/">Shop</a>
    <a href="#/cart">Cart${count ? `<span class="cart-count">${count}</span>` : ''}</a>
    ${currentUser ? `
      <a href="#/orders">Orders</a>
      <span class="user-chip">${currentUser.name.split(' ')[0]}</span>
      <button id="logout-btn">Logout</button>
    ` : `
      <a href="#/login">Login</a>
      <a href="#/register">Register</a>
    `}
  `;
  const lb = document.getElementById('logout-btn');
  if (lb) lb.addEventListener('click', async () => {
    await sDelete('session');
    currentUser = null;
    location.hash = '#/';
    renderHeader();
    routeApp();
  });

  const searchWrap = document.getElementById('search-wrap');
  const onShop = (location.hash === '' || location.hash === '#/' || location.hash === '#');
  searchWrap.style.visibility = onShop ? 'visible' : 'hidden';
}

/* ============================================================
   VIEWS
   ============================================================ */
function productCard(p) {
  const stock = stockMap[p.id] ?? p.baseStock;
  const pct = Math.min(100, Math.round((stock / MAX_GAUGE) * 100));
  return `
    <a class="p-card marked" href="#/product/${p.id}">
      <img src="${p.img}" alt="${p.name}" />
      <div class="p-body">
        <div class="p-sku mono">${p.sku} · ${p.category}</div>
        <div class="p-name">${p.name}</div>
        <div class="gauge-wrap">
          <div class="gauge-track"><div class="gauge-fill ${gaugeClass(stock)}" style="width:${pct}%"></div></div>
          <span class="mono">${stock}</span>
        </div>
        <div class="p-price">${fmt(p.price)}</div>
      </div>
    </a>`;
}

function renderShop() {
  const categories = ['All', ...Array.from(new Set(PRODUCTS.map(p => p.category)))];
  let list = PRODUCTS;
  if (activeCategory) list = list.filter(p => p.category === activeCategory);
  if (searchTerm) {
    const t = searchTerm.toLowerCase();
    list = list.filter(p => p.name.toLowerCase().includes(t) || p.desc.toLowerCase().includes(t));
  }

  document.getElementById('app').innerHTML = `
    <div class="eyebrow">Catalog · ${PRODUCTS.length} items</div>
    <h1 class="page-title">Desk &amp; workspace gear</h1>
    <p class="page-sub">Everything to fit out a proper home-office setup.</p>
    <div class="chip-row" id="chip-row">
      ${categories.map(c => `<button class="chip ${((c === 'All' && !activeCategory) || c === activeCategory) ? 'active' : ''}" data-cat="${c === 'All' ? '' : c}">${c}</button>`).join('')}
    </div>
    <div class="grid">
      ${list.length ? list.map(productCard).join('') : '<p class="empty-state" style="grid-column:1/-1;">No products match your search.</p>'}
    </div>
  `;
  document.querySelectorAll('#chip-row .chip').forEach(btn => {
    btn.addEventListener('click', () => { activeCategory = btn.dataset.cat; renderShop(); });
  });
}

function renderProduct(id) {
  const p = PRODUCTS.find(p => p.id === id);
  const app = document.getElementById('app');
  if (!p) { app.innerHTML = '<p class="empty-state">Product not found.</p>'; return; }
  const stock = stockMap[p.id] ?? p.baseStock;
  const pct = Math.min(100, Math.round((stock / MAX_GAUGE) * 100));

  app.innerHTML = `
    <div class="detail">
      <img src="${p.img}" alt="${p.name}" />
      <div>
        <div class="eyebrow">${p.sku} · ${p.category}</div>
        <h1 class="page-title">${p.name}</h1>
        <div class="p-price-big">${fmt(p.price)}</div>
        <p class="desc">${p.desc}</p>
        <div class="gauge-wrap" style="max-width:220px;margin-bottom:10px;">
          <div class="gauge-track"><div class="gauge-fill ${gaugeClass(stock)}" style="width:${pct}%"></div></div>
          <span class="mono">${stock} in stock</span>
        </div>
        <div id="msg-box" class="msg error"></div>
        <div id="success-box" class="msg success"></div>
        <div class="qty-row">
          <label class="mono" for="qty">QTY</label>
          <input type="number" id="qty" value="1" min="1" max="${Math.max(stock,1)}" />
        </div>
        <button class="btn amber block" id="add-btn" ${stock === 0 ? 'disabled' : ''}>${stock === 0 ? 'Out of stock' : 'Add to cart'}</button>
      </div>
    </div>
  `;

  document.getElementById('add-btn').addEventListener('click', async () => {
    const msgBox = document.getElementById('msg-box');
    const okBox = document.getElementById('success-box');
    msgBox.style.display = 'none'; okBox.style.display = 'none';

    if (!currentUser) { location.hash = `#/login?next=/product/${id}`; return; }

    const qty = parseInt(document.getElementById('qty').value, 10) || 1;
    const freshStock = stockMap[p.id] ?? p.baseStock;
    if (qty > freshStock) { msgBox.textContent = 'Not enough stock available.'; msgBox.style.display = 'block'; return; }

    const cart = await getCart();
    const existing = cart.find(i => i.productId === p.id);
    if (existing) existing.quantity += qty; else cart.push({ productId: p.id, quantity: qty });
    await saveCart(cart);

    okBox.textContent = 'Added to cart.'; okBox.style.display = 'block';
    renderHeader();
  });
}

async function renderCart() {
  const app = document.getElementById('app');
  if (!currentUser) {
    app.innerHTML = `<div class="empty-state">Please <a href="#/login?next=/cart">log in</a> to view your cart.</div>`;
    return;
  }
  const cart = await getCart();
  if (cart.length === 0) {
    app.innerHTML = `<h1 class="page-title" style="margin-bottom:20px;">Your cart</h1><div class="empty-state">Your cart is empty. <a href="#/">Start shopping</a>.</div>`;
    return;
  }

  const items = cart.map(ci => {
    const p = PRODUCTS.find(p => p.id === ci.productId);
    return { ...ci, product: p };
  }).filter(i => i.product);

  const total = items.reduce((s, i) => s + i.product.price * i.quantity, 0);

  app.innerHTML = `
    <h1 class="page-title" style="margin-bottom:20px;">Your cart</h1>
    <div class="marked">
      ${items.map(i => `
        <div class="cart-item" data-id="${i.productId}">
          <img src="${i.product.img}" alt="${i.product.name}" />
          <div>
            <div class="name">${i.product.name}</div>
            <div class="unit mono">${fmt(i.product.price)} each</div>
          </div>
          <input type="number" class="qty-input" value="${i.quantity}" min="1" max="${stockMap[i.productId] ?? i.product.baseStock}" data-id="${i.productId}" />
          <div class="mono">${fmt(i.product.price * i.quantity)}</div>
          <button class="remove-btn" data-id="${i.productId}">Remove</button>
        </div>
      `).join('')}
    </div>
    <div class="cart-summary marked">
      <div class="row total"><span>Total</span><span>${fmt(total)}</span></div>
      <button class="btn amber block" id="checkout-btn" style="margin-top:14px;">Proceed to checkout</button>
    </div>
  `;

  document.querySelectorAll('.qty-input').forEach(inp => {
    inp.addEventListener('change', async () => {
      const pid = parseInt(inp.dataset.id, 10);
      const qty = Math.max(1, parseInt(inp.value, 10) || 1);
      const cart = await getCart();
      const item = cart.find(i => i.productId === pid);
      if (item) item.quantity = qty;
      await saveCart(cart);
      renderCart();
      renderHeader();
    });
  });
  document.querySelectorAll('.remove-btn').forEach(btn => {
    btn.addEventListener('click', async () => {
      const pid = parseInt(btn.dataset.id, 10);
      let cart = await getCart();
      cart = cart.filter(i => i.productId !== pid);
      await saveCart(cart);
      renderCart();
      renderHeader();
    });
  });
  document.getElementById('checkout-btn').addEventListener('click', () => location.hash = '#/checkout');
}

async function renderCheckout() {
  const app = document.getElementById('app');
  if (!currentUser) { location.hash = '#/login?next=/checkout'; return; }
  const cart = await getCart();
  if (cart.length === 0) {
    app.innerHTML = `<div class="empty-state">Your cart is empty. <a href="#/">Go shopping</a>.</div>`;
    return;
  }
  const items = cart.map(ci => ({ ...ci, product: PRODUCTS.find(p => p.id === ci.productId) })).filter(i => i.product);
  const total = items.reduce((s, i) => s + i.product.price * i.quantity, 0);

  app.innerHTML = `
    <h1 class="page-title" style="margin-bottom:20px;">Checkout</h1>
    <div class="checkout-grid">
      <div class="form-card marked" style="margin:0;">
        <h1>Shipping details</h1>
        <div id="msg-box" class="msg error"></div>
        <form id="checkout-form">
          <div class="field"><label>Full name</label><input id="shipName" value="${currentUser.name}" required /></div>
          <div class="field"><label>Street address</label><input id="shipAddr" required /></div>
          <div class="field"><label>City</label><input id="shipCity" required /></div>
          <div class="field"><label>ZIP / postal code</label><input id="shipZip" required /></div>
          <button type="submit" class="btn amber block">Place order</button>
        </form>
      </div>
      <div class="cart-summary marked" style="margin:0;">
        ${items.map(i => `<div class="order-line"><span>${i.product.name} ×${i.quantity}</span><span>${fmt(i.product.price * i.quantity)}</span></div>`).join('')}
        <div class="row total" style="margin-top:10px;"><span>Total</span><span>${fmt(total)}</span></div>
      </div>
    </div>
  `;

  document.getElementById('checkout-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const msgBox = document.getElementById('msg-box');
    msgBox.style.display = 'none';

    for (const i of items) {
      const fresh = stockMap[i.productId] ?? i.product.baseStock;
      if (i.quantity > fresh) {
        msgBox.textContent = `Not enough stock for "${i.product.name}".`;
        msgBox.style.display = 'block';
        return;
      }
    }

    const order = {
      id: Date.now(),
      items: items.map(i => ({ productId: i.productId, name: i.product.name, price: i.product.price, quantity: i.quantity })),
      total,
      status: 'processing',
      shipName: document.getElementById('shipName').value,
      shipAddr: document.getElementById('shipAddr').value,
      shipCity: document.getElementById('shipCity').value,
      shipZip: document.getElementById('shipZip').value,
      createdAt: new Date().toISOString()
    };

    items.forEach(i => { stockMap[i.productId] = Math.max(0, (stockMap[i.productId] ?? i.product.baseStock) - i.quantity); });
    await saveStock();

    const orders = await getOrders();
    orders.unshift(order);
    await sSet('orders:' + currentUser.id, orders);
    await saveCart([]);

    location.hash = `#/orders?placed=${order.id}`;
  });
}

async function renderOrders(placedId) {
  const app = document.getElementById('app');
  if (!currentUser) {
    app.innerHTML = `<div class="empty-state">Please <a href="#/login?next=/orders">log in</a> to view your orders.</div>`;
    return;
  }
  const orders = await getOrders();
  const banner = placedId ? `<div class="msg success" style="display:block;">Order #${placedId} placed successfully. Thank you!</div>` : '';

  if (orders.length === 0) {
    app.innerHTML = `<h1 class="page-title" style="margin-bottom:20px;">My orders</h1>${banner}<div class="empty-state">You haven't placed any orders yet.</div>`;
    return;
  }

  app.innerHTML = `
    <h1 class="page-title" style="margin-bottom:20px;">My orders</h1>
    ${banner}
    ${orders.map(o => `
      <div class="order-card marked">
        <div class="order-head">
          <strong class="mono">ORDER #${o.id}</strong>
          <span class="status-pill">${o.status}</span>
          <span class="mono" style="color:var(--slate);font-size:0.78rem;">${new Date(o.createdAt).toLocaleString()}</span>
        </div>
        <div class="ship-note">Shipping to ${o.shipName}, ${o.shipAddr}, ${o.shipCity} ${o.shipZip}</div>
        ${o.items.map(i => `<div class="order-line"><span>${i.name} ×${i.quantity}</span><span>${fmt(i.price * i.quantity)}</span></div>`).join('')}
        <div class="order-line" style="font-weight:700;color:var(--ink);border-top:1px solid var(--line);margin-top:8px;padding-top:8px;">
          <span>Total</span><span>${fmt(o.total)}</span>
        </div>
      </div>
    `).join('')}
  `;
}

function renderRegister(next) {
  document.getElementById('app').innerHTML = `
    <div class="form-card marked">
      <h1>Create an account</h1>
      <div id="msg-box" class="msg error"></div>
      <form id="register-form">
        <div class="field"><label>Full name</label><input id="regName" required /></div>
        <div class="field"><label>Email</label><input id="regEmail" type="email" required /></div>
        <div class="field"><label>Password (min 6 characters)</label><input id="regPassword" type="password" minlength="6" required /></div>
        <button type="submit" class="btn amber block">Create account</button>
      </form>
      <div class="form-footer">Already have an account? <a href="#/login${next ? '?next=' + next : ''}">Log in</a></div>
    </div>
  `;
  document.getElementById('register-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const msgBox = document.getElementById('msg-box');
    msgBox.style.display = 'none';

    const name = document.getElementById('regName').value.trim();
    const email = document.getElementById('regEmail').value.trim().toLowerCase();
    const password = document.getElementById('regPassword').value;

    const users = await sGet('users', []);
    if (users.some(u => u.email === email)) {
      msgBox.textContent = 'An account with that email already exists.';
      msgBox.style.display = 'block';
      return;
    }

    const passwordHash = await hashPassword(password);
    const user = { id: Date.now(), name, email, passwordHash };
    users.push(user);
    await sSet('users', users);
    await sSet('session', { userId: user.id });
    currentUser = user;
    renderHeader();
    location.hash = next ? '#' + next : '#/';
  });
}

function renderLogin(next) {
  document.getElementById('app').innerHTML = `
    <div class="form-card marked">
      <h1>Welcome back</h1>
      <div id="msg-box" class="msg error"></div>
      <form id="login-form">
        <div class="field"><label>Email</label><input id="logEmail" type="email" required /></div>
        <div class="field"><label>Password</label><input id="logPassword" type="password" required /></div>
        <button type="submit" class="btn amber block">Log in</button>
      </form>
      <div class="form-footer">Don't have an account? <a href="#/register${next ? '?next=' + next : ''}">Register</a></div>
    </div>
  `;
  document.getElementById('login-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const msgBox = document.getElementById('msg-box');
    msgBox.style.display = 'none';

    const email = document.getElementById('logEmail').value.trim().toLowerCase();
    const password = document.getElementById('logPassword').value;
    const passwordHash = await hashPassword(password);

    const users = await sGet('users', []);
    const user = users.find(u => u.email === email && u.passwordHash === passwordHash);
    if (!user) {
      msgBox.textContent = 'Invalid email or password.';
      msgBox.style.display = 'block';
      return;
    }

    await sSet('session', { userId: user.id });
    currentUser = user;
    renderHeader();
    location.hash = next ? '#' + next : '#/';
  });
}

/* ============================================================
   ROUTER
   ============================================================ */
function parseHash() {
  const raw = location.hash.slice(1) || '/';
  const [pathPart, queryPart] = raw.split('?');
  const query = new URLSearchParams(queryPart || '');
  return { path: pathPart, query };
}

async function routeApp() {
  const { path, query } = parseHash();

  if (path === '/' || path === '') { renderShop(); return; }
  if (path.startsWith('/product/')) { renderProduct(parseInt(path.split('/')[2], 10)); return; }
  if (path === '/cart') { await renderCart(); return; }
  if (path === '/checkout') { await renderCheckout(); return; }
  if (path === '/orders') { await renderOrders(query.get('placed')); return; }
  if (path === '/login') { renderLogin(query.get('next')); return; }
  if (path === '/register') { renderRegister(query.get('next')); return; }

  document.getElementById('app').innerHTML = '<p class="empty-state">Page not found.</p>';
}

/* ============================================================
   INIT
   ============================================================ */
async function init() {
  await loadStock();
  await loadSession();
  await renderHeader();
  await routeApp();

  document.getElementById('search-input').addEventListener('input', (e) => {
    searchTerm = e.target.value;
    if (location.hash === '' || location.hash === '#/') renderShop();
  });

  document.getElementById('reset-btn').addEventListener('click', async () => {
    if (!confirm('Reset all demo data (accounts, carts, orders, stock)? This cannot be undone.')) return;
    const users = await sGet('users', []);
    await sDelete('users');
    await sDelete('session');
    await sDelete('stock');
    for (const u of users) {
      await sDelete('cart:' + u.id);
      await sDelete('orders:' + u.id);
    }
    location.hash = '#/';
    location.reload();
  });

  window.addEventListener('hashchange', async () => {
    await renderHeader();
    routeApp();
  });
}

init();
