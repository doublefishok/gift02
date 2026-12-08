import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';
import { SUPABASE_URL, SUPABASE_ANON_KEY } from './config.js';

const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

// 哪些标签算「特色」，命中任意一个即收录
const FEATURED_KEYS = ['特色', '推荐', '精选'];
const CART_KEY = 'giftCart';

const TABLES = [
  { table: 'gifts_products', category: '礼品' },
  { table: 'water_products', category: '桶装水' },
  { table: 'beverage_products', category: '酒水' },
  { table: 'office_products', category: '办公用品' },
];

const state = {
  items: [],      // 全部特色产品
  visible: [],    // 搜索过滤后的结果
  cart: [],
  keyword: '',
};

// HTML 转义：所有插入 innerHTML 的用户数据都必须过一遍
function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function fallbackSvg(title) {
  const safe = String(title || 'Gift').slice(0, 20);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="600"><rect width="100%" height="100%" fill="#0f172a"/><rect x="24" y="24" width="752" height="552" rx="28" fill="#1e293b" stroke="#334155"/><text x="400" y="290" text-anchor="middle" font-size="34" font-family="sans-serif" fill="#94a3b8">${safe}</text><text x="400" y="340" text-anchor="middle" font-size="18" font-family="sans-serif" fill="#64748b">Image unavailable</text></svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

function hasFeaturedTag(tags) {
  if (!tags) return false;
  return String(tags)
    .split(/[,，、\s]+/)
    .map(t => t.trim())
    .some(t => FEATURED_KEYS.includes(t));
}

async function loadFeatured() {
  const results = await Promise.all(
    TABLES.map(async ({ table, category }) => {
      const { data, error } = await supabase
        .from(table)
        .select('id,name,description,price,image_url,tags,stock')
        .limit(100);
      if (error) {
        console.error(`加载 ${table} 失败:`, error.message);
        return [];
      }
      return (data || []).map(row => ({ ...row, category, table }));
    })
  );

  state.items = results
    .flat()
    .filter(item => hasFeaturedTag(item.tags));
  state.visible = state.items;
}

function cardHtml(item, index) {
  const name = escapeHtml(item.name || '未命名产品');
  const desc = escapeHtml(item.description || '暂无描述');
  const price = item.price === null || item.price === undefined ? '—' : `¥${escapeHtml(item.price)}`;
  const img = item.image_url && String(item.image_url).startsWith('http')
    ? escapeHtml(item.image_url)
    : fallbackSvg(item.name);
  const out = Number(item.stock) <= 0;

  return `
    <article class="card gift-card">
      <img src="${img}" alt="${name}" loading="lazy" onerror="this.onerror=null;this.src='${fallbackSvg(item.name)}'">
      <div class="badge">${escapeHtml(item.category)}</div>
      <h3>${name}</h3>
      <p class="muted">${desc}</p>
      <div class="price">${price}</div>
      <div class="actions">
        <button class="ghost-btn" data-detail="${index}">查看详情</button>
        <button class="primary-btn" data-add="${index}" ${out ? 'disabled' : ''}>${out ? '暂时缺货' : '加入购物车'}</button>
      </div>
    </article>
  `;
}

function render() {
  const grid = document.getElementById('featured-grid');
  const empty = document.getElementById('featured-empty');
  const loading = document.getElementById('featured-loading');

  loading.classList.add('hidden');

  if (!state.visible.length) {
    grid.innerHTML = '';
    empty.classList.remove('hidden');
    return;
  }

  empty.classList.add('hidden');
  grid.innerHTML = state.visible.map((item, i) => cardHtml(item, i)).join('');
}

function applyFilter() {
  const kw = state.keyword.trim().toLowerCase();
  state.visible = !kw
    ? state.items
    : state.items.filter(item =>
        [item.name, item.description, item.tags, item.category]
          .some(field => String(field || '').toLowerCase().includes(kw))
      );
  render();
}

function loadCart() {
  try {
    return JSON.parse(localStorage.getItem(CART_KEY) || '[]');
  } catch {
    return [];
  }
}

function saveCart() {
  localStorage.setItem(CART_KEY, JSON.stringify(state.cart));
  renderPill();
}

function renderPill() {
  const count = state.cart.reduce((sum, i) => sum + i.qty, 0);
  const pill = document.getElementById('cart-count');
  if (pill) pill.textContent = count;
}

function addToCart(item) {
  const id = `${item.table}:${item.id}`;
  const existing = state.cart.find(i => i.cartKey === id);
  if (existing) {
    existing.qty += 1;
  } else {
    state.cart.push({
      cartKey: id,
      id: item.id,
      name: item.name,
      price: item.price || 0,
      image_url: item.image_url,
      qty: 1,
    });
  }
  saveCart();
  return true;
}

function openDetail(index) {
  const item = state.visible[index];
  if (!item) return;

  const name = escapeHtml(item.name || '未命名产品');
  const desc = escapeHtml(item.description || '暂无描述');
  const tags = escapeHtml(item.tags || '—');
  const price = item.price === null || item.price === undefined ? '—' : `¥${escapeHtml(item.price)}`;
  const img = item.image_url && String(item.image_url).startsWith('http')
    ? escapeHtml(item.image_url)
    : fallbackSvg(item.name);

  document.getElementById('modal-body').innerHTML = `
    <div class="modal-body">
      <img src="${img}" alt="${name}" style="width:100%;max-height:400px;object-fit:cover;border-radius:12px;margin-bottom:16px;" onerror="this.onerror=null;this.src='${fallbackSvg(item.name)}'">
      <div class="badge">${escapeHtml(item.category)}</div>
      <h2>${name}</h2>
      <div class="price">${price}</div>
      <p class="muted" style="line-height:1.7;margin:12px 0;">${desc}</p>
      <p class="muted">标签：${tags}</p>
      <div class="actions" style="margin-top:16px;">
        <button class="primary-btn" id="modal-add">加入购物车</button>
      </div>
    </div>
  `;

  document.getElementById('modal-add').addEventListener('click', () => {
    addToCart(item);
    closeModal();
  });

  const modal = document.getElementById('modal');
  modal.classList.remove('hidden');
  modal.style.display = 'grid';
  modal.style.visibility = 'visible';
}

function openCart() {
  const body = document.getElementById('modal-body');

  if (!state.cart.length) {
    body.innerHTML = '<p class="muted">购物车是空的。</p>';
  } else {
    const total = state.cart.reduce((sum, i) => sum + i.price * i.qty, 0);
    body.innerHTML = `
      <h3>购物车</h3>
      <div class="cart-panel">
        ${state.cart.map(item => `
          <div class="cart-item" style="display:flex;align-items:center;gap:12px;padding:10px 0;border-bottom:1px solid rgba(255,255,255,0.08);">
            <div style="flex:1;">
              <div>${escapeHtml(item.name)}</div>
              <div class="muted">¥${escapeHtml(item.price)} × ${escapeHtml(item.qty)}</div>
            </div>
            <button class="ghost-btn" data-remove="${escapeHtml(item.cartKey)}">移除</button>
          </div>
        `).join('')}
      </div>
      <p style="margin-top:16px;">合计：<strong>¥${total}</strong></p>
      <p class="muted">下单与填写收货信息请回主站完成。</p>
      <div class="actions" style="margin-top:12px;">
        <a class="primary-btn" href="./index.html#contact" style="text-decoration:none;">去主站下单</a>
      </div>
    `;

    body.querySelectorAll('[data-remove]').forEach(btn => {
      btn.addEventListener('click', () => {
        state.cart = state.cart.filter(i => i.cartKey !== btn.dataset.remove);
        saveCart();
        openCart();
      });
    });
  }

  const modal = document.getElementById('modal');
  modal.classList.remove('hidden');
  modal.style.display = 'grid';
  modal.style.visibility = 'visible';
}

function closeModal() {
  const modal = document.getElementById('modal');
  modal.classList.add('hidden');
  modal.style.display = 'none';
  modal.style.visibility = 'hidden';
}

async function init() {
  state.cart = loadCart();
  renderPill();

  document.getElementById('modal-close').addEventListener('click', closeModal);
  document.getElementById('cart-button').addEventListener('click', openCart);

  document.getElementById('modal').addEventListener('click', (e) => {
    if (e.target.id === 'modal') closeModal();
  });

  document.getElementById('featured-search').addEventListener('input', (e) => {
    state.keyword = e.target.value;
    applyFilter();
  });

  // 事件委托：卡片按钮统一在容器上监听，避免逐卡绑定漏绑
  document.getElementById('featured-grid').addEventListener('click', (e) => {
    const detailBtn = e.target.closest('[data-detail]');
    const addBtn = e.target.closest('[data-add]');

    if (detailBtn) {
      openDetail(Number(detailBtn.dataset.detail));
      return;
    }
    if (addBtn) {
      const item = state.visible[Number(addBtn.dataset.add)];
      if (!item) return;
      addToCart(item);
      addBtn.textContent = '已加入';
      setTimeout(() => { addBtn.textContent = '加入购物车'; }, 1200);
    }
  });

  try {
    await loadFeatured();
    render();
  } catch (err) {
    console.error('特色产品加载失败:', err);
    document.getElementById('featured-loading').classList.add('hidden');
    document.getElementById('featured-empty').classList.remove('hidden');
  }
}

document.addEventListener('DOMContentLoaded', init);
