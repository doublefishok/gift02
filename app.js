import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';
import { SUPABASE_URL, SUPABASE_ANON_KEY } from './config.js';

const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

// 本地管理员邮箱白名单，角色获取异常时兜底展示后台入口
const ADMIN_EMAILS = ['woshiszj123@126.com'];

function fallbackSvgDataUrl(title = 'Gift') {
  const safeTitle = String(title || 'Gift').slice(0, 24);
  const svg = `
  <svg xmlns="http://www.w3.org/2000/svg" width="800" height="600">
    <defs>
      <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#7c4dff" stop-opacity="0.35"/>
        <stop offset="1" stop-color="#2d9cdb" stop-opacity="0.25"/>
      </linearGradient>
    </defs>
    <rect width="100%" height="100%" fill="#0f172a"/>
    <rect x="24" y="24" width="752" height="552" rx="28" fill="url(#g)" stroke="rgba(255,255,255,0.18)"/>
    <g fill="rgba(255,255,255,0.92)">
      <path d="M400 220c-45 0-80 35-80 80s35 80 80 80 80-35 80-80-35-80-80-80zm0 32c27 0 48 21 48 48s-21 48-48 48-48-21-48-48 21-48 48-48z"/>
      <path d="M310 430c0-38 34-70 90-70s90 32 90 70v12H310v-12z" opacity="0.85"/>
      <text x="400" y="170" text-anchor="middle" font-size="34" font-family="Inter,Segoe UI,Arial" font-weight="700">${safeTitle}</text>
      <text x="400" y="520" text-anchor="middle" font-size="18" font-family="Inter,Segoe UI,Arial" opacity="0.8">Image unavailable</text>
    </g>
  </svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

function attachImgFallback(imgEl, title) {
  if (!imgEl) return;
  
  const fallback = () => {
    // 防止重复设置fallback
    if (imgEl.dataset.fallbackApplied) return;
    imgEl.dataset.fallbackApplied = 'true';
    imgEl.src = fallbackSvgDataUrl(title || 'Gift');
    imgEl.style.objectFit = 'cover';
  };
  
  // 绑定错误事件（使用capture确保能捕获）
  imgEl.addEventListener('error', fallback, { once: true, capture: true });
  
  // 检查图片是否已经加载失败
  // 如果图片已经complete但naturalWidth为0，说明加载失败
  if (imgEl.complete) {
    if (imgEl.naturalWidth === 0 || imgEl.naturalHeight === 0) {
      fallback();
    }
  } else {
    // 如果图片还未加载完成，设置超时检查
    const timeout = setTimeout(() => {
      if (imgEl.naturalWidth === 0 || imgEl.naturalHeight === 0) {
        fallback();
      }
    }, 3000); // 3秒后检查
    
    // 图片加载成功后清除超时
    imgEl.addEventListener('load', () => {
      clearTimeout(timeout);
    }, { once: true });
  }
  
  // 添加加载状态样式
  imgEl.style.opacity = '0';
  imgEl.style.transition = 'opacity 0.3s';
  imgEl.addEventListener('load', () => {
    imgEl.style.opacity = '1';
  }, { once: true });
  
  // 如果已经有src但加载失败，立即应用fallback
  if (imgEl.src && imgEl.src !== '') {
    // 检查是否是无效的URL
    try {
      new URL(imgEl.src);
    } catch (e) {
      fallback();
    }
  }
}

const state = {
  gifts: [],
  filtered: [],
  cart: loadCart(),
  user: null,
  role: 'guest', // guest | user | admin
  currentCategory: '', // 当前选择的类别：''(全部), '礼品', '桶装水', '酒水', '办公用品'
  adminData: {
    gifts: [],
    water: [],
    beverage: [],
    office: [],
    orders: [],
  },
  // 缓存和加载状态
  cache: {
    gifts: null,
    water: null,
    beverage: null,
    office: null,
    giftsTimestamp: 0,
    adminGifts: null,
    adminWater: null,
    adminBeverage: null,
    adminOffice: null,
    adminOrders: null,
    adminTimestamp: 0,
  },
  loading: {
    gifts: false,
    admin: false,
  },
  timeouts: {
    gifts: null, // 存储产品加载超时ID
    pageCheck: null // 存储页面检查超时ID
  },
};

const els = {};

document.addEventListener('DOMContentLoaded', async () => {
  // 确保模态框初始状态是隐藏的
  const modal = document.getElementById('modal');
  if (modal) {
    modal.classList.add('hidden');
  }
  
  // 确保全屏后台管理界面初始状态是隐藏的
  const adminPanel = document.getElementById('admin-panel-fullscreen');
  if (adminPanel) {
    adminPanel.style.display = 'none';
  }
  document.body.style.overflow = ''; // 确保body可以滚动
  
  cacheEls();
  bindNavScroll();
  bindFilters();
  bindModal();
  bindAuth();
  bindOrderForm();
  renderCartPill();
  
  // 页面加载保护：如果检测到加载状态异常，自动重置（延迟到20秒后，避免与正常加载冲突）
  state.timeouts.pageCheck = setTimeout(() => {
    if (state.loading.gifts && els.grid && els.grid.innerHTML.includes('加载中')) {
      console.warn('检测到加载状态异常（20秒后仍显示加载中），自动重置');
      // 清除可能存在的超时
      if (state.timeouts.gifts) {
        clearTimeout(state.timeouts.gifts);
        state.timeouts.gifts = null;
      }
      state.loading.gifts = false;
      // 尝试重新加载
      loadGifts(true).catch(err => {
        console.error('重新加载失败:', err);
        if (els.grid) {
          els.grid.innerHTML = '<div class="muted">加载失败，请刷新页面重试<br><button class="primary-btn" style="margin-top: 12px;" onclick="location.reload()">刷新页面</button></div>';
        }
      });
    }
  }, 20000); // 20秒后检查（给正常加载足够时间）
  
  // 并行初始化认证和加载产品，提升加载速度
  const initPromises = [
    initAuth().catch(err => {
    console.error('初始化登录状态失败', err);
    }),
    // 首次加载时强制刷新，确保显示最新数据
    loadGifts(true).catch(err => {
      console.error('初始加载产品失败:', err);
      if (els.grid) {
        els.grid.innerHTML = '<div class="muted">加载失败，请刷新页面重试<br><button class="primary-btn" style="margin-top: 12px;" onclick="location.reload()">刷新页面</button></div>';
      }
    })
  ];
  
  // 等待所有初始化完成
  try {
    await Promise.allSettled(initPromises);
    console.log('✅ 页面初始化完成');
  } catch (err) {
    console.error('加载礼品失败', err);
    // 确保加载状态被重置
    state.loading.gifts = false;
    if (els.grid) {
      els.grid.innerHTML = '<div class="muted">加载失败，请刷新页面重试<br><button class="primary-btn" style="margin-top: 12px;" onclick="location.reload()">刷新页面</button></div>';
    }
  }
});

function cacheEls() {
  els.grid = document.getElementById('gift-grid');
  els.empty = document.getElementById('empty-state');
  els.search = document.getElementById('search-input');
  els.tagFilter = document.getElementById('tag-filter');
  els.modal = document.getElementById('modal');
  els.modalContent = document.querySelector('.modal-content');
  els.modalBody = document.getElementById('modal-body');
  els.modalClose = document.getElementById('modal-close');
  els.cartCount = document.getElementById('cart-count');
  els.cartButton = document.getElementById('cart-button');
  els.userBox = document.getElementById('user-box');
  els.loginToggle = document.getElementById('login-toggle');
  els.orderForm = document.getElementById('order-form');
  els.orderTotal = document.getElementById('order-total');
  els.orderMessage = document.getElementById('order-message');
}

function bindNavScroll() {
  document.querySelectorAll('[data-scroll-to]').forEach(btn => {
    btn.addEventListener('click', () => {
      const target = document.querySelector(btn.dataset.scrollTo);
      if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      // 如果按钮有 data-category 属性，则设置筛选器
      if (btn.dataset.category !== undefined) {
        const category = btn.dataset.category || '';
        state.currentCategory = category;
        if (els.tagFilter) {
          els.tagFilter.value = category;
        }
        loadGifts(true); // 强制刷新，加载对应类别的数据
      }
    });
  });
}

function bindFilters() {
  els.search.addEventListener('input', filterGifts);
  els.tagFilter.addEventListener('change', async (e) => {
    const category = e.target.value || '';
    state.currentCategory = category;
    await loadGifts(true); // 切换类别时重新加载数据
  });
}

function bindModal() {
  els.modalClose.addEventListener('click', closeModal);
  els.modal.addEventListener('click', (e) => {
    if (e.target === els.modal) closeModal();
  });
  els.cartButton.addEventListener('click', openCartModal);
}

function bindAuth() {
  if (!els.loginToggle) {
    console.error('登录按钮未找到，无法绑定点击事件');
    return;
  }
  els.loginToggle.addEventListener('click', () => openAuthModal());
  // 兜底：全局事件委托，防止按钮被重新渲染后未绑定
  document.addEventListener('click', (e) => {
    const target = e.target;
    if (target && target.id === 'login-toggle') {
      openAuthModal();
    }
  });
}

function bindOrderForm() {
  els.orderForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(els.orderForm).entries());
    const cart = state.cart;
    if (!cart.length) {
      showOrderMessage('购物车为空，请先添加产品。', 'error');
      return;
    }
    els.orderMessage.textContent = '提交中...';
    try {
      const total = cart.reduce((sum, item) => sum + item.price * item.qty, 0);
      const payload = {
        contact_name: data.name,
        contact_email: data.email,
        contact_phone: data.phone,
        address: data.address,
        note: data.note || '',
        items: cart,
        total,
        status: 'pending',
        user_id: state.user?.id || null,
      };
      const { error } = await supabase.from('orders').insert(payload);
      if (error) throw error;
      showOrderMessage('订单已提交，客服将尽快联系确认。', 'success');
      state.cart = [];
      saveCart();
      renderCartPill();
      els.orderForm.reset();
      updateOrderTotal();
    } catch (err) {
      showOrderMessage(`提交失败：${err.message}`, 'error');
    }
  });
}

function showOrderMessage(msg, type) {
  els.orderMessage.textContent = msg;
  els.orderMessage.style.color = type === 'error' ? '#f97066' : '#4ade80';
}

async function initAuth() {
  const { data } = await supabase.auth.getSession();
  if (data.session?.user) {
    state.user = data.session.user;
    await fetchAndSetRole(state.user.id);
    renderUserBox();
  }
  supabase.auth.onAuthStateChange(async (event, session) => {
    if (event === 'SIGNED_OUT') {
      state.user = null;
      state.role = 'guest';
      renderUserBox();
      return;
    }
    if (session?.user) {
      state.user = session.user;
      await fetchAndSetRole(session.user.id);
      renderUserBox();
      return;
    }
    renderUserBox();
  });
  // 初始也渲染一次用户栏，确保未登录时按钮可用
  if (!state.user) {
    renderUserBox();
  }
}

async function fetchAndSetRole(userId) {
  if (!userId) {
    state.role = 'guest';
    return;
  }
  
  // 先尝试从 profiles 表获取角色
  try {
    const { data, error } = await supabase
      .from('profiles')
      .select('role')
      .eq('id', userId)
      .single();
    
    if (!error && data) {
      state.role = data.role || 'user';
      console.log('✅ 当前用户角色:', state.role, '用户ID:', userId);
      return;
    }
    
    // 如果查询失败（可能是 RLS 策略问题或记录不存在），尝试创建记录
    if (error) {
      console.warn('获取角色失败，尝试创建默认记录:', error.message);
      
      // 尝试创建默认 profile 记录
      const { data: insertData, error: insertError } = await supabase
        .from('profiles')
        .insert({ id: userId, role: 'user' })
        .select('role')
        .single();
      
      if (!insertError && insertData) {
        state.role = insertData.role || 'user';
        console.log('✅ 创建默认角色成功:', state.role);
        return;
      }
      
      // 如果创建也失败，使用邮箱白名单作为兜底
      console.warn('创建角色记录失败:', insertError?.message || '未知错误');
    }
  } catch (err) {
    console.error('❌ 获取角色异常:', err);
  }
  
  // 兜底：使用邮箱白名单判断是否为管理员
  const userEmail = state.user?.email;
  if (userEmail && ADMIN_EMAILS.includes(userEmail)) {
    state.role = 'admin';
    console.log('✅ 使用邮箱白名单判断为管理员:', userEmail);
  } else {
    state.role = 'user';
    console.log('✅ 使用默认角色: user');
  }
}

async function loadGifts(forceRefresh = false) {
  if (!els.grid) {
    console.error('产品列表容器未找到');
    return;
  }
  
  // 根据当前类别确定要加载的表
  const category = state.currentCategory || els.tagFilter?.value || '';
  let tableName = 'gifts'; // 默认使用旧的gifts表作为兼容
  
  // 根据类别选择对应的表
  if (category === '礼品') {
    tableName = 'gifts_products';
  } else if (category === '桶装水') {
    tableName = 'water_products';
  } else if (category === '酒水') {
    tableName = 'beverage_products';
  } else if (category === '办公用品') {
    tableName = 'office_products';
  } else if (!category) {
    // 如果选择"全部"，需要从所有表加载数据
    await loadAllProducts(forceRefresh);
    return;
  }
  
  // 使用缓存（2分钟内有效，缩短缓存时间以提升体验）
  const cacheKey = category || 'all';
  const cacheAge = Date.now() - (state.cache[`${cacheKey}Timestamp`] || 0);
  const CACHE_DURATION = 2 * 60 * 1000; // 2分钟（从5分钟缩短到2分钟）
  
  // 只有在非强制刷新且有有效缓存时才使用缓存
  if (!forceRefresh && state.cache[cacheKey] && state.cache[cacheKey].length > 0 && cacheAge < CACHE_DURATION) {
    console.log(`📦 使用缓存数据 (${category || '全部'})，缓存年龄: ${Math.round(cacheAge / 1000)}秒`);
    state.gifts = state.cache[cacheKey];
    // 确保UI更新
    try {
      filterGifts();
    } catch (err) {
      console.error('过滤产品失败:', err);
      renderGifts();
    }
    return;
  }
  
  // 如果有缓存但已过期，先显示缓存数据（提升体验），然后后台刷新
  if (!forceRefresh && state.cache[cacheKey] && state.cache[cacheKey].length > 0 && cacheAge >= CACHE_DURATION) {
    console.log(`📦 缓存已过期，先显示缓存数据，然后后台刷新`);
    state.gifts = state.cache[cacheKey];
    filterGifts();
    // 后台刷新，不阻塞UI
    loadGifts(true).catch(err => console.error('后台刷新失败:', err));
    return;
  }
  
  // 防止重复请求
  if (state.loading.gifts) {
    console.log('产品正在加载中，跳过重复请求');
    return;
  }
  state.loading.gifts = true;
  
  // 清除之前的超时（如果有）
  if (state.timeouts.gifts) {
    clearTimeout(state.timeouts.gifts);
  }
  
  // 设置超时保护，防止加载状态一直卡住
  state.timeouts.gifts = setTimeout(() => {
    if (state.loading.gifts) {
      console.warn('产品加载超时（15秒），重置加载状态');
      state.loading.gifts = false;
      state.timeouts.gifts = null;
      if (els.grid) {
        els.grid.innerHTML = '<div class="muted">加载超时，请刷新页面重试<br><button class="primary-btn" style="margin-top: 12px;" onclick="location.reload()">刷新页面</button></div>';
      }
    }
  }, 15000); // 15秒超时
  
  // 显示加载状态（如果还没有数据或强制刷新）
  if (!state.gifts.length || forceRefresh) {
  els.grid.innerHTML = '<div class="muted">加载中...</div>';
  }
  try {
    // 只选择需要的字段，减少数据传输
    const { data, error } = await supabase
      .from(tableName)
      .select('id,name,price,description,tags,image_url,stock,created_at')
      .order('created_at', { ascending: false })
      .limit(100); // 限制数量，提升加载速度
    
    // 清除超时
    if (state.timeouts.gifts) {
      clearTimeout(state.timeouts.gifts);
      state.timeouts.gifts = null;
    }
    
    if (error) {
      console.error(`加载${category || '产品'}失败:`, error);
      els.grid.innerHTML = `<div class="muted">加载失败：${error.message}<br><button class="primary-btn" style="margin-top: 12px;" onclick="location.reload()">刷新页面</button></div>`;
      state.loading.gifts = false;
      return;
    }
    
    state.gifts = data || [];
    // 更新缓存
    state.cache[cacheKey] = state.gifts;
    state.cache[`${cacheKey}Timestamp`] = Date.now();
    
    console.log(`加载${category || '产品'}成功，数量:`, state.gifts.length);
    
    // 确保UI更新
    try {
      filterGifts();
    } catch (err) {
      console.error('过滤产品失败:', err);
      // 如果过滤失败，直接渲染
      state.filtered = state.gifts;
      renderGifts();
    }
  } catch (err) {
    // 清除超时
    if (state.timeouts.gifts) {
      clearTimeout(state.timeouts.gifts);
      state.timeouts.gifts = null;
    }
    console.error('加载产品异常:', err);
    els.grid.innerHTML = `<div class="muted">加载异常：${err.message}<br><button class="primary-btn" style="margin-top: 12px;" onclick="location.reload()">刷新页面</button></div>`;
  } finally {
    state.loading.gifts = false;
  }
}

// 加载所有类别的产品（用于"全部"选项）
async function loadAllProducts(forceRefresh = false) {
  if (!els.grid) {
    console.error('产品列表容器未找到');
    return;
  }
  
  // 使用缓存（5分钟内有效）
  const cacheAge = Date.now() - (state.cache.allTimestamp || 0);
  const CACHE_DURATION = 5 * 60 * 1000; // 5分钟
  if (!forceRefresh && state.cache.all && cacheAge < CACHE_DURATION) {
    state.gifts = state.cache.all;
    // 确保UI更新
    try {
      filterGifts();
    } catch (err) {
      console.error('过滤产品失败:', err);
      renderGifts();
    }
    return;
  }
  
  // 防止重复请求
  if (state.loading.gifts) {
    console.log('产品正在加载中，跳过重复请求');
    return;
  }
  state.loading.gifts = true;
  
  // 清除之前的超时（如果有）
  if (state.timeouts.gifts) {
    clearTimeout(state.timeouts.gifts);
  }
  
  // 设置超时保护，防止加载状态一直卡住
  state.timeouts.gifts = setTimeout(() => {
    if (state.loading.gifts) {
      console.warn('产品加载超时（20秒），重置加载状态');
      state.loading.gifts = false;
      state.timeouts.gifts = null;
      if (els.grid) {
        els.grid.innerHTML = '<div class="muted">加载超时，请刷新页面重试<br><button class="primary-btn" style="margin-top: 12px;" onclick="location.reload()">刷新页面</button></div>';
      }
    }
  }, 20000); // 20秒超时（因为要加载多个表）
  
  els.grid.innerHTML = '<div class="muted">加载中...</div>';
  try {
    // 并行从所有表加载数据，使用 Promise.allSettled 确保部分失败不影响其他
    // 添加超时控制和数量限制，提升加载速度
    const loadTable = (tableName) => {
      return Promise.race([
        supabase
          .from(tableName)
          .select('id,name,price,description,tags,image_url,stock,created_at')
          .order('created_at', { ascending: false })
          .limit(50), // 限制每个表最多50条，提升速度
        new Promise((_, reject) => 
          setTimeout(() => reject(new Error(`加载${tableName}超时`)), 5000)
        )
      ]).catch(err => {
        console.warn(`加载${tableName}失败或超时:`, err.message);
        return { data: null, error: err };
      });
    };
    
    const results = await Promise.allSettled([
      loadTable('gifts_products'),
      loadTable('water_products'),
      loadTable('beverage_products'),
      loadTable('office_products'),
      // 移除旧的gifts表，避免不必要的查询
      // loadTable('gifts'), // 如果不需要兼容旧数据，可以注释掉
    ]);
    
    // 清除超时
    if (state.timeouts.gifts) {
      clearTimeout(state.timeouts.gifts);
      state.timeouts.gifts = null;
    }
    
    // 提取成功的结果数据
    const allProducts = [];
    const tableNames = ['gifts_products', 'water_products', 'beverage_products', 'office_products'];
    results.forEach((result, index) => {
      if (result.status === 'fulfilled' && result.value && !result.value.error && result.value.data) {
        const products = result.value.data || [];
        console.log(`✅ 成功加载 ${tableNames[index]}: ${products.length} 条`);
        allProducts.push(...products);
      } else if (result.status === 'rejected') {
        console.warn(`❌ 加载表 ${tableNames[index]} 失败:`, result.reason);
      } else if (result.value && result.value.error) {
        console.warn(`❌ 加载表 ${tableNames[index]} 错误:`, result.value.error);
      }
    });
    
    // 按创建时间排序
    allProducts.sort((a, b) => {
      const timeA = new Date(a.created_at || 0).getTime();
      const timeB = new Date(b.created_at || 0).getTime();
      return timeB - timeA;
    });
    
    state.gifts = allProducts;
    // 更新缓存
    state.cache.all = state.gifts;
    state.cache.allTimestamp = Date.now();
    
    console.log('加载所有产品成功，数量:', state.gifts.length);
    
    // 确保UI更新
    try {
      filterGifts();
    } catch (err) {
      console.error('过滤产品失败:', err);
      // 如果过滤失败，直接渲染
      state.filtered = state.gifts;
      renderGifts();
    }
  } catch (err) {
    // 清除超时
    if (state.timeouts.gifts) {
      clearTimeout(state.timeouts.gifts);
      state.timeouts.gifts = null;
    }
    console.error('加载所有产品异常:', err);
    els.grid.innerHTML = `<div class="muted">加载异常：${err.message}<br><button class="primary-btn" style="margin-top: 12px;" onclick="location.reload()">刷新页面</button></div>`;
  } finally {
    state.loading.gifts = false;
  }
}

function filterGifts() {
  const search = (els.search.value || '').toLowerCase();
  const tag = els.tagFilter.value;
  state.filtered = state.gifts.filter((g) => {
    const text = `${g.name} ${g.description || ''} ${g.tags || ''}`.toLowerCase();
    const matchSearch = !search || text.includes(search);
    // 支持按类别筛选：如果标签包含该类别关键词，则匹配
    const matchTag = !tag || (g.tags || '').includes(tag);
    return matchSearch && matchTag;
  });
  renderGifts();
}

function renderGifts() {
  if (!els.grid || !els.empty) {
    console.error('礼品容器未找到');
    return;
  }
  els.grid.innerHTML = '';
  if (!state.filtered.length) {
    els.empty.classList.remove('hidden');
    return;
  }
  els.empty.classList.add('hidden');
  
  // 使用文档片段批量插入，提高性能
  const fragment = document.createDocumentFragment();
  
  state.filtered.forEach((gift, index) => {
    const card = document.createElement('div');
    card.className = 'card gift-card';
    
    // 首屏前3张图片使用高优先级加载
    const loadingAttr = index < 3 ? 'eager' : 'lazy';
    const fetchPriority = index < 3 ? 'high' : 'auto';
    
    // 使用更可靠的图片URL，如果picsum.photos失败则使用fallback
    const imageUrl = gift.image_url || '';
    const hasValidImageUrl = imageUrl && imageUrl.startsWith('http');
    
    card.innerHTML = `
      <img src="${hasValidImageUrl ? imageUrl : fallbackSvgDataUrl(gift.name)}" 
           alt="${gift.name}" 
           loading="${loadingAttr}"
           decoding="async"
           fetchpriority="${fetchPriority}"
           style="width: 100%; height: 200px; object-fit: cover; border-radius: 8px 8px 0 0; background: #1e293b;">
      <div class="badge">${gift.tags || '礼品'}</div>
      <h3>${gift.name}</h3>
      <p class="muted">${gift.description || ''}</p>
      <div class="price">¥${gift.price ?? '—'}</div>
      <div class="actions">
        <button class="ghost-btn" data-detail="${gift.id}">查看详情</button>
        <button class="primary-btn" data-add="${gift.id}">加入购物车</button>
      </div>
    `;
    const img = card.querySelector('img');
    // 图片兜底：防止部分图片源被拦截导致破图
    if (hasValidImageUrl) {
      attachImgFallback(img, gift.name);
    }
    card.querySelector('[data-detail]').addEventListener('click', () => openGiftModal(gift));
    card.querySelector('[data-add]').addEventListener('click', () => addToCart(gift));
    fragment.appendChild(card);
  });
  
  els.grid.appendChild(fragment);
  updateOrderTotal();
}

function openGiftModal(gift) {
  const imageUrl = gift.image_url || '';
  const hasValidImageUrl = imageUrl && imageUrl.startsWith('http');
  
  els.modalBody.innerHTML = `
    <div class="modal-body">
      <img id="modal-gift-img" 
           src="${hasValidImageUrl ? imageUrl : fallbackSvgDataUrl(gift.name)}" 
           alt="${gift.name}" 
           loading="eager"
           decoding="async"
           fetchpriority="high"
           style="width: 100%; max-height: 400px; object-fit: cover; border-radius: 12px; margin-bottom: 16px; background: #1e293b;">
      <div class="badge">${gift.tags || '礼品'}</div>
      <h2>${gift.name}</h2>
      <div class="price">¥${gift.price ?? '—'}</div>
      <p class="muted" style="line-height: 1.7; margin: 12px 0;">${gift.description || '精心挑选的礼品，适合多场景赠礼。'}</p>
      <div class="actions" style="margin-top: 16px;">
        <button class="primary-btn" id="modal-add">加入购物车</button>
      </div>
    </div>
  `;
  const modalImg = document.getElementById('modal-gift-img');
  if (hasValidImageUrl) {
    attachImgFallback(modalImg, gift.name);
  }
  document.getElementById('modal-add').addEventListener('click', () => {
    addToCart(gift);
    closeModal();
  });
  els.modal.classList.remove('hidden');
  els.modal.style.display = 'grid';
  els.modal.style.visibility = 'visible';
}

function openCartModal() {
  const items = state.cart;
  if (!items.length) {
    els.modalBody.innerHTML = '<p class="muted">购物车为空，去添加产品吧。</p>';
  } else {
    const total = items.reduce((sum, item) => sum + item.price * item.qty, 0);
    els.modalBody.innerHTML = `
      <h3>购物车</h3>
      <div class="cart-panel">
        ${items.map(item => {
          const itemImageUrl = item.image_url || '';
          const hasValidItemImageUrl = itemImageUrl && itemImageUrl.startsWith('http');
          return `
          <div class="cart-item">
            <img src="${hasValidItemImageUrl ? itemImageUrl : fallbackSvgDataUrl(item.name)}" 
                 alt="${item.name}"
                 style="width: 80px; height: 80px; object-fit: cover; border-radius: 8px; background: #1e293b;">
            <div class="info">
              <div>${item.name}</div>
              <div class="muted">¥${item.price} · 数量 ${item.qty}</div>
            </div>
            <div class="qty">
              <button class="ghost-btn" data-dec="${item.id}">-</button>
              <span>${item.qty}</span>
              <button class="ghost-btn" data-inc="${item.id}">+</button>
            </div>
            <button class="close" data-remove="${item.id}">×</button>
          </div>`;
        }).join('')}
        <div class="order-summary">
          <div>合计：<strong>¥${total}</strong></div>
          <button class="primary-btn" data-scroll-to="#contact">去下单</button>
        </div>
      </div>
    `;
    els.modalBody.querySelectorAll('[data-inc]').forEach(btn => btn.addEventListener('click', () => updateQty(btn.dataset.inc, 1)));
    els.modalBody.querySelectorAll('[data-dec]').forEach(btn => btn.addEventListener('click', () => updateQty(btn.dataset.dec, -1)));
    els.modalBody.querySelectorAll('[data-remove]').forEach(btn => btn.addEventListener('click', () => removeFromCart(btn.dataset.remove)));
    els.modalBody.querySelectorAll('[data-scroll-to]').forEach(btn => btn.addEventListener('click', () => {
      closeModal();
      document.querySelector(btn.dataset.scrollTo)?.scrollIntoView({ behavior: 'smooth' });
    }));
  }
  els.modal.classList.remove('hidden');
}

function closeModal() {
  if (els.modal) {
    els.modal.classList.add('hidden');
    els.modal.style.display = 'none';
    els.modal.style.visibility = 'hidden';
    // 移除登录/注册模态框的特殊样式
    if (els.modalContent) {
      els.modalContent.classList.remove('auth-modal');
    }
    if (els.modalBody) {
      els.modalBody.innerHTML = '';
    }
  }
}

function addToCart(gift) {
  const existing = state.cart.find(i => i.id === gift.id);
  if (existing) {
    existing.qty += 1;
  } else {
    state.cart.push({ id: gift.id, name: gift.name, price: gift.price || 0, image_url: gift.image_url, qty: 1 });
  }
  saveCart();
  renderCartPill();
  updateOrderTotal();
  showToast('已加入购物车');
}

function updateQty(id, delta) {
  const item = state.cart.find(i => String(i.id) === String(id));
  if (!item) return;
  item.qty = Math.max(1, item.qty + delta);
  saveCart();
  openCartModal();
  renderCartPill();
  updateOrderTotal();
}

function removeFromCart(id) {
  state.cart = state.cart.filter(i => String(i.id) !== String(id));
  saveCart();
  openCartModal();
  renderCartPill();
  updateOrderTotal();
}

function renderCartPill() {
  const count = state.cart.reduce((sum, i) => sum + i.qty, 0);
  els.cartCount.textContent = count;
}

function updateOrderTotal() {
  const total = state.cart.reduce((sum, item) => sum + item.price * item.qty, 0);
  els.orderTotal.textContent = `¥${total}`;
}

function loadCart() {
  try {
    return JSON.parse(localStorage.getItem('giftCart') || '[]');
  } catch (e) {
    return [];
  }
}

function saveCart() {
  localStorage.setItem('giftCart', JSON.stringify(state.cart));
}

function openAuthModal(mode = 'login') {
  const isLogin = mode === 'login';
  // 为登录/注册模态框添加特定类名
  els.modalContent.classList.add('auth-modal');
  els.modalBody.innerHTML = `
    <div class="modal-body">
      <h3>${isLogin ? '登录' : '注册'}</h3>
      <form id="auth-form" class="form">
        <div class="field">
          <label>邮箱</label>
          <input name="email" type="email" class="input" required placeholder="you@example.com" autocomplete="email" />
        </div>
        <div class="field">
          <label>密码</label>
          <input name="password" type="password" class="input" required minlength="6" placeholder="至少 6 位" autocomplete="${isLogin ? 'current-password' : 'new-password'}" />
        </div>
        ${!isLogin ? `
        <div class="field">
          <label>确认密码</label>
          <input name="confirmPassword" type="password" class="input" required minlength="6" placeholder="请再次输入密码" autocomplete="new-password" />
        </div>
        ` : ''}
        <button type="submit" class="primary-btn full">${isLogin ? '登录' : '注册'}</button>
        <div id="auth-message" class="helper"></div>
        <div class="auth-switch">
          ${isLogin 
            ? '<span class="muted">还没有账号？</span> <button type="button" class="link-btn" data-switch="signup">立即注册</button>'
            : '<span class="muted">已有账号？</span> <button type="button" class="link-btn" data-switch="login">立即登录</button>'
          }
        </div>
      </form>
    </div>
  `;
  const form = document.getElementById('auth-form');
  const msg = document.getElementById('auth-message');
  
  // 切换登录/注册模式
  els.modalBody.querySelectorAll('[data-switch]').forEach(btn => {
    btn.addEventListener('click', () => {
      const newMode = btn.dataset.switch;
      openAuthModal(newMode);
    });
  });
  
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = form.email.value.trim();
    const password = form.password.value;
    const confirmPassword = form.confirmPassword?.value || '';
    
    if (!email || !password) {
      showAuthMessage('请填写完整信息', 'error');
      return;
    }
    
    if (password.length < 6) {
      showAuthMessage('密码至少需要 6 位', 'error');
      return;
    }
    
    // 注册时需要验证两次密码是否一致
    if (!isLogin) {
      if (!confirmPassword) {
        showAuthMessage('请确认密码', 'error');
        return;
      }
      if (password !== confirmPassword) {
        showAuthMessage('两次输入的密码不一致，请重新输入', 'error');
        return;
      }
    }
    
    msg.textContent = isLogin ? '登录中...' : '注册中...';
    msg.style.color = '#94a3b8';
    
    try {
      if (isLogin) {
        const { data, error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        state.user = data.user;
        await fetchAndSetRole(data.user.id);
        showAuthMessage('登录成功！', 'success');
        setTimeout(() => {
          closeModal();
          renderUserBox();
        }, 1000);
      } else {
        const { data, error } = await supabase.auth.signUp({ 
          email, 
          password,
          options: {
            emailRedirectTo: window.location.origin
          }
        });
        if (error) throw error;
        showAuthMessage('注册成功！请查收邮箱验证链接（如未收到，请检查垃圾邮件）', 'success');
        setTimeout(() => {
          openAuthModal('login');
        }, 2000);
      }
    } catch (err) {
      let errorMsg = err.message;
      if (errorMsg.includes('Invalid login credentials')) {
        errorMsg = '邮箱或密码错误';
      } else if (errorMsg.includes('User already registered')) {
        errorMsg = '该邮箱已注册，请直接登录';
      } else if (errorMsg.includes('Password')) {
        errorMsg = '密码格式不正确';
      }
      showAuthMessage(`操作失败：${errorMsg}`, 'error');
    }
  });
  
  function showAuthMessage(text, type) {
    msg.textContent = text;
    msg.style.color = type === 'error' ? '#f97066' : '#4ade80';
    msg.className = `helper ${type === 'error' ? 'error' : 'success'}`;
  }
  
  els.modal.classList.remove('hidden');
  els.modal.style.display = 'grid';
  els.modal.style.visibility = 'visible';
  
  // 聚焦到邮箱输入框
  setTimeout(() => form.email.focus(), 100);
}

function renderUserBox() {
  if (!els.userBox) {
    console.error('用户栏元素未找到');
    return;
  }
  if (!state.user) {
    els.userBox.innerHTML = '<button id="login-toggle" class="primary-btn">登录 / 注册</button>';
    els.loginToggle = document.getElementById('login-toggle');
    if (els.loginToggle) {
      bindAuth();
    } else {
      console.error('登录按钮未找到');
    }
    return;
  }
  const email = state.user.email || '已登录';
  const isAdmin = state.role === 'admin' || ADMIN_EMAILS.includes((email || '').toLowerCase());
  console.log('渲染用户栏 - 邮箱:', email, '角色:', state.role, '是否管理员:', isAdmin);
  els.userBox.innerHTML = `
    <span class="user-email">${email}</span>
    ${isAdmin ? '<button class="ghost-btn" id="admin-btn">后台管理</button>' : ''}
    <button class="ghost-btn" id="logout-btn">退出</button>
  `;
  if (isAdmin) {
    const adminBtn = document.getElementById('admin-btn');
    if (adminBtn) {
      adminBtn.addEventListener('click', openAdminPanel);
    }
  }
  const logoutBtn = document.getElementById('logout-btn');
  if (logoutBtn) {
    logoutBtn.addEventListener('click', async () => {
      try {
        console.log('开始退出登录...');
        const { error } = await supabase.auth.signOut();
        if (error) {
          console.error('退出登录失败:', error);
          alert(`退出失败：${error.message}`);
          return;
        }
        console.log('退出登录成功');
        
        // 清除用户状态
        state.user = null;
        state.role = 'guest';
        state.cart = [];
        localStorage.removeItem('cart');
        
        // 关闭后台管理面板（如果打开）
        const adminContainer = document.getElementById('admin-panel-fullscreen');
        if (adminContainer) {
          adminContainer.remove();
          document.body.style.overflow = '';
        }
        
        // 重新渲染用户栏
        renderUserBox();
        
        // 刷新礼品列表（如果需要）
        await loadGifts();
        
        console.log('退出登录完成，已清除所有状态');
      } catch (err) {
        console.error('退出登录异常:', err);
        alert(`退出失败：${err.message || '未知错误'}`);
      }
    });
  }
}

function openAdminPanel() {
  // 创建全屏后台管理容器
  let adminContainer = document.getElementById('admin-panel-fullscreen');
  if (!adminContainer) {
    adminContainer = document.createElement('div');
    adminContainer.id = 'admin-panel-fullscreen';
    adminContainer.className = 'admin-panel-fullscreen';
    document.body.appendChild(adminContainer);
  }

  adminContainer.innerHTML = `
    <div class="admin-panel-content">
      <div class="admin-header">
        <div>
          <h3>后台管理</h3>
          <p class="muted">当前账号：${state.user?.email || ''}</p>
        </div>
        <button class="ghost-btn" id="admin-close-fullscreen">✕ 关闭</button>
      </div>

      <div class="admin-tabs">
        <button class="ghost-btn active" data-tab="gifts">礼品管理</button>
        <button class="ghost-btn" data-tab="water">桶装水管理</button>
        <button class="ghost-btn" data-tab="beverage">酒水管理</button>
        <button class="ghost-btn" data-tab="office">办公用品管理</button>
        <button class="ghost-btn" data-tab="orders">订单管理</button>
        <button class="ghost-btn" id="admin-refresh">刷新数据</button>
        <button class="ghost-btn" id="admin-test-permission" style="background: #f59e0b; color: white;">🔍 测试权限</button>
      </div>

      <div id="admin-content" class="admin-content">
        <div class="muted">加载中...</div>
      </div>
    </div>
  `;

  adminContainer.style.display = 'block';
  document.body.style.overflow = 'hidden'; // 禁止背景滚动

  document.getElementById('admin-close-fullscreen').addEventListener('click', () => {
    adminContainer.style.display = 'none';
    document.body.style.overflow = '';
    // 关闭后台时强制刷新前台礼品列表，确保价格/图片等同步展示
    loadGifts();
  });

  document.getElementById('admin-refresh').addEventListener('click', async () => {
    await loadAdminData(true);
    renderAdminSections('gifts');
  });
  
  // 添加权限测试按钮
  document.getElementById('admin-test-permission').addEventListener('click', async () => {
    console.log('🔍 开始权限测试...');
    const results = [];
    
    // 测试1: 检查用户信息
    results.push('=== 测试1: 用户信息 ===');
    results.push(`用户ID: ${state.user?.id || '未登录'}`);
    results.push(`用户邮箱: ${state.user?.email || '未登录'}`);
    results.push(`前端角色: ${state.role}`);
    
    // 测试2: 查询profiles表
    results.push('\n=== 测试2: Profiles表访问 ===');
    try {
      const { data: profileData, error: profileError } = await supabase
        .from('profiles')
        .select('id, role')
        .eq('id', state.user?.id)
        .single();
      
      if (profileError) {
        results.push(`❌ 查询失败: ${profileError.message}`);
        results.push(`错误代码: ${profileError.code}`);
      } else {
        results.push(`✅ 查询成功`);
        results.push(`  角色: ${profileData?.role || '未设置'}`);
        if (profileData?.role !== 'admin') {
          results.push(`⚠️ 警告：角色不是'admin'！`);
          results.push(`解决方案：UPDATE public.profiles SET role = 'admin' WHERE id = '${state.user?.id}';`);
        }
      }
    } catch (err) {
      results.push(`❌ 异常: ${err.message}`);
    }
    
    // 测试3: 测试is_admin函数
    results.push('\n=== 测试3: is_admin()函数 ===');
    try {
      const { data: isAdminResult, error: isAdminError } = await supabase.rpc('is_admin');
      if (isAdminError) {
        results.push(`❌ RPC调用失败: ${isAdminError.message}`);
        results.push(`错误代码: ${isAdminError.code}`);
        results.push(`提示：函数可能不存在，执行 fix_rls_simple.sql 脚本`);
      } else {
        results.push(`✅ is_admin()返回: ${isAdminResult}`);
        if (!isAdminResult) {
          results.push(`⚠️ 警告：is_admin()返回false，用户不是管理员！`);
        }
      }
    } catch (err) {
      results.push(`❌ 异常: ${err.message}`);
    }
    
    // 测试4: 测试更新权限（尝试更新一条记录）
    results.push('\n=== 测试4: 更新权限测试 ===');
    try {
      // 先获取一条记录
      const { data: testRecord, error: testError } = await supabase
        .from('gifts_products')
        .select('id, name, price')
        .limit(1)
        .single();
      
      if (testError || !testRecord) {
        results.push(`⚠️ 无法获取测试记录: ${testError?.message || '没有记录'}`);
      } else {
        results.push(`找到测试记录: ID=${testRecord.id}, 名称=${testRecord.name}, 价格=${testRecord.price}`);
        
        // 尝试更新（不改变值）
        const { data: updateTest, error: updateTestError } = await supabase
          .from('gifts_products')
          .update({ updated_at: new Date().toISOString() })
          .eq('id', testRecord.id)
          .select();
        
        if (updateTestError) {
          results.push(`❌ 更新测试失败: ${updateTestError.message}`);
          results.push(`错误代码: ${updateTestError.code}`);
          if (updateTestError.code === '42501' || updateTestError.message?.includes('permission')) {
            results.push(`⚠️ 这是权限错误，说明RLS策略阻止了更新`);
          }
        } else {
          results.push(`✅ 更新测试成功！权限正常`);
        }
      }
    } catch (err) {
      results.push(`❌ 异常: ${err.message}`);
    }
    
    // 显示结果
    const resultText = results.join('\n');
    console.log(resultText);
    alert(`权限测试结果：\n\n${resultText}\n\n详细日志请查看浏览器控制台（F12）`);
  });

  (async () => {
    await loadAdminData(true);
    setupAdminTabs();
    renderAdminSections('gifts');
  })();
}

function setupAdminTabs() {
  const adminContainer = document.getElementById('admin-panel-fullscreen');
  if (!adminContainer) return;
  const tabs = adminContainer.querySelectorAll('[data-tab]');
  tabs.forEach((btn) => {
    btn.addEventListener('click', () => {
      tabs.forEach(t => t.classList.remove('active'));
      btn.classList.add('active');
      const tab = btn.getAttribute('data-tab');
      renderAdminSections(tab);
    });
  });
}

async function loadAdminData(forceRefresh = false) {
  // 防止重复请求
  if (state.loading.admin) {
    return;
  }
  
  // 使用缓存（2分钟内有效）
  const cacheAge = Date.now() - state.cache.adminTimestamp;
  const CACHE_DURATION = 2 * 60 * 1000; // 2分钟
  if (!forceRefresh && state.cache.adminGifts && state.cache.adminOrders && cacheAge < CACHE_DURATION) {
    state.adminData.gifts = state.cache.adminGifts;
    state.adminData.water = state.cache.adminWater || [];
    state.adminData.beverage = state.cache.adminBeverage || [];
    state.adminData.office = state.cache.adminOffice || [];
    state.adminData.orders = state.cache.adminOrders;
    return;
  }
  
  state.loading.admin = true;
  
  try {
    // 并行加载所有产品表和订单，提高速度
    const [giftsResult, waterResult, beverageResult, officeResult, ordersResult] = await Promise.all([
      supabase
        .from('gifts_products')
        .select('id,name,price,description,tags,image_url,stock,created_at')
        .order('created_at', { ascending: false }),
      supabase
        .from('water_products')
        .select('id,name,price,description,tags,image_url,stock,created_at')
        .order('created_at', { ascending: false }),
      supabase
        .from('beverage_products')
        .select('id,name,price,description,tags,image_url,stock,created_at')
        .order('created_at', { ascending: false }),
      supabase
        .from('office_products')
        .select('id,name,price,description,tags,image_url,stock,created_at')
        .order('created_at', { ascending: false }),
      supabase
        .from('orders')
        .select('id,user_email,gift_items,total_amount,status,created_at')
        .order('created_at', { ascending: false })
    ]);
    
    if (giftsResult.error) {
      console.error('加载礼品失败', giftsResult.error);
    } else {
      state.adminData.gifts = giftsResult.data || [];
      state.cache.adminGifts = state.adminData.gifts;
    }

    if (waterResult.error) {
      console.error('加载桶装水失败', waterResult.error);
    } else {
      state.adminData.water = waterResult.data || [];
      state.cache.adminWater = state.adminData.water;
    }

    if (beverageResult.error) {
      console.error('加载酒水失败', beverageResult.error);
    } else {
      state.adminData.beverage = beverageResult.data || [];
      state.cache.adminBeverage = state.adminData.beverage;
    }

    if (officeResult.error) {
      console.error('加载办公用品失败', officeResult.error);
    } else {
      state.adminData.office = officeResult.data || [];
      state.cache.adminOffice = state.adminData.office;
    }

    if (ordersResult.error) {
      console.error('加载订单失败', ordersResult.error);
    } else {
      state.adminData.orders = ordersResult.data || [];
      state.cache.adminOrders = state.adminData.orders;
    }
    
    // 更新缓存时间戳
    state.cache.adminTimestamp = Date.now();
    console.log('✅ 后台数据加载完成:', {
      gifts: state.adminData.gifts.length,
      water: state.adminData.water?.length || 0,
      beverage: state.adminData.beverage?.length || 0,
      office: state.adminData.office?.length || 0,
      orders: state.adminData.orders.length
    });
  } catch (err) {
    console.error('加载后台数据异常:', err);
  } finally {
    state.loading.admin = false;
  }
}

function renderAdminSections(activeTab) {
  const adminContainer = document.getElementById('admin-panel-fullscreen');
  if (!adminContainer) return;
  const content = adminContainer.querySelector('#admin-content');
  if (!content) return;

  // 根据不同的tab渲染不同的表单和表格
  const getTableName = (tab) => {
    switch(tab) {
      case 'gifts': return 'gifts_products';
      case 'water': return 'water_products';
      case 'beverage': return 'beverage_products';
      case 'office': return 'office_products';
      default: return 'gifts_products';
    }
  };

  const getTableTitle = (tab) => {
    switch(tab) {
      case 'gifts': return '礼品';
      case 'water': return '桶装水';
      case 'beverage': return '酒水';
      case 'office': return '办公用品';
      default: return '产品';
    }
  };

  const getTableData = (tab) => {
    switch(tab) {
      case 'gifts': return state.adminData.gifts || [];
      case 'water': return state.adminData.water || [];
      case 'beverage': return state.adminData.beverage || [];
      case 'office': return state.adminData.office || [];
      default: return [];
    }
  };

  if (activeTab === 'orders') {
    content.innerHTML = `
      <div class="admin-section">
        <h4>订单管理</h4>
        <div class="admin-table" id="admin-order-list">
          ${renderOrderTable(state.adminData.orders)}
        </div>
      </div>
    `;
    bindOrderActions();
  } else {
    const title = getTableTitle(activeTab);
    const tableName = getTableName(activeTab);
    const tableData = getTableData(activeTab);
    
    console.log('📊 renderAdminSections - 渲染产品列表:');
    console.log('  - Tab:', activeTab);
    console.log('  - 表名:', tableName);
    console.log('  - 数据数量:', tableData.length);
    console.log('  - 数据内容:', tableData);
    console.log('  - state.adminData:', {
      gifts: state.adminData.gifts?.length || 0,
      water: state.adminData.water?.length || 0,
      beverage: state.adminData.beverage?.length || 0,
      office: state.adminData.office?.length || 0
    });
    
    content.innerHTML = `
      <div class="admin-section">
        <h4>新增${title}</h4>
        <form id="admin-add-product" class="admin-form" data-table="${tableName}">
          <div class="admin-grid">
            <input class="input" name="name" placeholder="名称" required />
            <input class="input" name="price" type="number" step="0.01" placeholder="价格" required />
            <input class="input" name="tags" placeholder="标签（逗号分隔）" />
            <input class="input" name="stock" type="number" placeholder="库存" />
            <input class="input" name="image_url" placeholder="图片地址" />
          </div>
          <textarea class="input" name="description" rows="2" placeholder="描述"></textarea>
          <div class="actions">
            <button type="submit" class="primary-btn">添加${title}</button>
            <span id="admin-product-msg" class="muted helper"></span>
          </div>
        </form>

        <h4 style="margin-top:16px;">${title}列表</h4>
        <div class="admin-table" id="admin-product-list" data-table="${tableName}">
          ${renderGiftTable(tableData)}
        </div>
      </div>
    `;
    bindProductForm(activeTab);
    bindProductRowActions(activeTab);
  }
}

function bindProductForm(activeTab) {
  const adminContainer = document.getElementById('admin-panel-fullscreen');
  if (!adminContainer) {
    console.warn('bindProductForm: adminContainer not found');
    return;
  }
  
  const form = adminContainer.querySelector('#admin-add-product');
  if (!form) {
    console.warn('bindProductForm: #admin-add-product form not found');
    return;
  }
  
  const tableName = form.getAttribute('data-table') || 'gifts_products';
  const msgEl = adminContainer.querySelector('#admin-product-msg');
  
  // 获取标题的辅助函数
  const getTitle = (tab) => {
    switch(tab) {
      case 'gifts': return '礼品';
      case 'water': return '桶装水';
      case 'beverage': return '酒水';
      case 'office': return '办公用品';
      default: return '产品';
    }
  };
  
  // 移除旧的事件监听器（如果存在）
  if (form._submitHandler) {
    form.removeEventListener('submit', form._submitHandler);
  }
  
  const submitHandler = async (e) => {
    e.preventDefault();
    console.log('📝 提交添加产品表单');
    
    const formData = new FormData(form);
    const data = {
      name: formData.get('name') || '',
      price: parseFloat(formData.get('price') || '0'),
      tags: formData.get('tags') || '',
      stock: parseInt(formData.get('stock') || '0', 10),
      image_url: formData.get('image_url') || '',
      description: formData.get('description') || ''
    };
    
    if (!data.name) {
      if (msgEl) msgEl.textContent = '请输入产品名称';
      return;
    }
    
    if (isNaN(data.price) || data.price <= 0) {
      if (msgEl) msgEl.textContent = '请输入有效的价格';
      return;
    }
    
    try {
      if (msgEl) {
        msgEl.textContent = '添加中...';
        msgEl.style.color = '';
      }
      const submitBtn = form.querySelector('button[type="submit"]');
      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = '添加中...';
      }
      
      console.log('准备添加产品:', data);
      const { data: newProduct, error } = await supabase
        .from(tableName)
        .insert(data)
        .select()
        .single();
      
      if (error) {
        console.error('添加产品失败:', error);
        throw error;
      }
      
      console.log('✅ 产品添加成功:', newProduct);
      
      if (msgEl) {
        msgEl.textContent = '添加成功！';
        msgEl.style.color = '#4ade80';
      }
      form.reset();
      
      // 刷新数据
      await loadAdminData(true);
      renderAdminSections(activeTab);
      await loadGifts(true);
      
      // 清除成功消息
      setTimeout(() => {
        if (msgEl) {
          msgEl.textContent = '';
          msgEl.style.color = '';
        }
      }, 2000);
      
    } catch (err) {
      console.error('添加产品异常:', err);
      if (msgEl) {
        msgEl.textContent = `添加失败：${err.message || '未知错误'}`;
        msgEl.style.color = '#f97066';
      }
      alert(`添加失败：${err.message || '未知错误'}`);
    } finally {
      const submitBtn = form.querySelector('button[type="submit"]');
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.textContent = `添加${getTitle(activeTab)}`;
      }
    }
  };
  
  form._submitHandler = submitHandler;
  form.addEventListener('submit', submitHandler);
  console.log('✅ bindProductForm: 表单事件已绑定，表名:', tableName);
}

function renderGiftTable(gifts = []) {
  console.log('🎨 renderGiftTable - 渲染表格:');
  console.log('  - 接收到的数据数量:', gifts.length);
  console.log('  - 数据:', gifts);
  
  if (!gifts || !gifts.length) {
    console.warn('⚠️ renderGiftTable: 没有数据，显示"暂无礼品"');
    return '<p class="muted">暂无礼品</p>';
  }
  return `
    <div class="table-grid table-gifts">
      <div class="table-head">名称</div>
      <div class="table-head">价格</div>
      <div class="table-head">库存</div>
      <div class="table-head">标签</div>
      <div class="table-head">图片</div>
      <div class="table-head">操作</div>
      ${gifts
        .map(
          (g) => `
            <input class="input" data-field="name" data-id="${g.id}" value="${g.name || ''}" />
            <input class="input" data-field="price" data-id="${g.id}" type="number" step="0.01" value="${g.price ?? 0}" />
            <input class="input" data-field="stock" data-id="${g.id}" type="number" step="1" value="${g.stock ?? 0}" />
            <input class="input" data-field="tags" data-id="${g.id}" value="${g.tags || ''}" />
            <input class="input" data-field="image_url" data-id="${g.id}" value="${g.image_url || ''}" />
            <div class="table-actions">
              <button type="button" class="ghost-btn" data-save="${g.id}">保存</button>
              <button type="button" class="ghost-btn" data-delete="${g.id}">删除</button>
            </div>
          `
        )
        .join('')}
    </div>
  `;
}

function renderOrderTable(orders = []) {
  if (!orders.length) {
    return '<p class="muted">暂无订单</p>';
  }
  return `
    <div class="table-grid table-orders">
      <div class="table-head">ID</div>
      <div class="table-head">联系人 / 邮箱 / 电话</div>
      <div class="table-head">地址</div>
      <div class="table-head">金额</div>
      <div class="table-head">状态</div>
      <div class="table-head">操作</div>
      ${orders
        .map(
          (o) => `
            <div class="muted">${o.id}</div>
            <div>
              <div>${o.contact_name || ''}</div>
              <div class="muted">${o.contact_email || ''}</div>
              <div class="muted">${o.contact_phone || ''}</div>
            </div>
            <div class="muted">${o.address || ''}</div>
            <div>¥${o.total || 0}</div>
            <div>
              <select class="input" data-order-status="${o.id}">
                ${['pending','confirmed','shipped','completed','cancelled']
                  .map((s) => `<option value="${s}" ${s === o.status ? 'selected' : ''}>${s}</option>`)
                  .join('')}
              </select>
            </div>
            <div class="table-actions">
              <button class="ghost-btn" data-update-order="${o.id}">更新</button>
            </div>
          `
        )
        .join('')}
    </div>
  `;
}


function bindProductRowActions(activeTab) {
  const adminContainer = document.getElementById('admin-panel-fullscreen');
  if (!adminContainer) {
    console.warn('bindProductRowActions: adminContainer not found');
    return;
  }
  const list = adminContainer.querySelector('#admin-product-list');
  if (!list) {
    console.warn('bindProductRowActions: #admin-product-list not found');
    return;
  }
  
  const tableName = list.getAttribute('data-table') || 'gifts_products';
  console.log('bindProductRowActions: 绑定事件，表名:', tableName);
  console.log('bindProductRowActions: 找到的保存按钮数量:', list.querySelectorAll('[data-save]').length);
  
  // 使用事件委托，在父容器上监听点击事件（更可靠，即使DOM重新渲染也能工作）
  let saveButtons = list.querySelectorAll('[data-save]');
  let deleteButtons = list.querySelectorAll('[data-delete]');
  console.log('找到保存按钮数量:', saveButtons.length);
  console.log('找到删除按钮数量:', deleteButtons.length);
  
  // 先添加一个全局点击监听器用于调试
  const debugClickHandler = (e) => {
    console.log('🔍 点击事件捕获:', {
      target: e.target,
      targetTag: e.target.tagName,
      targetClass: e.target.className,
      targetId: e.target.id,
      targetDataSave: e.target.getAttribute('data-save'),
      targetDataDelete: e.target.getAttribute('data-delete'),
      currentTarget: e.currentTarget,
      closestSave: e.target.closest('[data-save]'),
      closestDelete: e.target.closest('[data-delete]')
    });
  };
  
  // 移除旧的事件监听器（如果存在）
  if (list._saveClickHandler) {
    list.removeEventListener('click', list._saveClickHandler);
    console.log('已移除旧的保存事件监听器');
  }
  if (list._deleteClickHandler) {
    list.removeEventListener('click', list._deleteClickHandler);
    console.log('已移除旧的删除事件监听器');
  }
  if (list._debugClickHandler) {
    list.removeEventListener('click', list._debugClickHandler);
  }
  
  // 添加调试监听器
  list._debugClickHandler = debugClickHandler;
  list.addEventListener('click', debugClickHandler, true); // 使用捕获阶段
  
  // 创建保存按钮的点击处理函数
  const saveClickHandler = async (e) => {
    // 检查是否点击的是保存按钮或按钮内的元素
    const btn = e.target.closest('[data-save]');
    if (!btn) {
      console.log('点击的不是保存按钮，跳过');
      return;
    }
    
    e.preventDefault();
    e.stopPropagation();
    
    console.log('🖱️ 保存按钮被点击（事件委托）');
    console.log('按钮元素:', btn);
    console.log('按钮data-save属性:', btn.getAttribute('data-save'));
    
      const idRaw = btn.getAttribute('data-save');
      const id = Number(idRaw);
      if (!Number.isFinite(id)) {
        alert('保存失败：无效的礼品ID');
        return;
      }
    
    console.log('📝 开始保存，ID:', id);
      const fields = list.querySelectorAll(`[data-id="${id}"]`);
      if (!fields || fields.length === 0) {
        alert('保存失败：未找到要保存的字段');
        return;
      }
      const payload = {};
      let hasError = false;
      
      for (const input of fields) {
        const field = input.getAttribute('data-field');
        if (!field) continue;
        let val = input.value.trim();
        const originalVal = val;
        if (field === 'price') {
          val = parseFloat(val || '0');
          if (isNaN(val)) {
            alert('价格格式不正确，请输入数字');
            hasError = true;
            break;
          }
          console.log(`字段 ${field}: "${originalVal}" -> ${val} (数字)`);
        } else if (field === 'stock') {
          val = parseInt(val || '0', 10);
          if (isNaN(val)) {
            alert('库存格式不正确，请输入整数');
            hasError = true;
            break;
          }
          console.log(`字段 ${field}: "${originalVal}" -> ${val} (整数)`);
        } else {
          console.log(`字段 ${field}: "${originalVal}" -> "${val}"`);
        }
        payload[field] = val;
      }
      
      if (hasError) {
        return;
      }
      
      console.log('📦 最终payload:', JSON.stringify(payload, null, 2));
      
      if (Object.keys(payload).length === 0) {
        alert('保存失败：没有要更新的数据');
        return;
      }
      
      try {
        btn.disabled = true;
        btn.textContent = '保存中...';
        console.log('=== 开始保存礼品 ===');
        console.log('礼品ID:', id);
        console.log('当前用户:', state.user?.email);
        console.log('用户角色:', state.role);
        console.log('准备更新的数据:', payload);
        
        // 先查询更新前的数据，用于对比
        const { data: beforeData } = await supabase
          .from(tableName)
          .select('*')
          .eq('id', id)
          .single();
        console.log('更新前的数据:', beforeData);
        console.log('准备更新的数据:', payload);
        
        // 直接执行更新操作，不要求返回数据（避免RLS策略问题）
        // 添加调试信息：检查当前用户和角色
        console.log('🔐 当前用户ID:', state.user?.id);
        console.log('🔐 当前用户邮箱:', state.user?.email);
        console.log('🔐 当前用户角色:', state.role);
        console.log('🔐 是否为管理员:', state.role === 'admin');
        
        // 执行更新操作，使用.select()返回更新后的数据
        console.log('🚀 执行更新操作...');
        console.log('表名:', tableName);
        console.log('ID:', id);
        console.log('更新数据:', payload);
        
        // 先测试is_admin函数（通过RPC调用）
        console.log('🔍 测试is_admin()函数...');
        try {
          const { data: isAdminResult, error: isAdminError } = await supabase.rpc('is_admin');
          if (isAdminError) {
            console.warn('⚠️ 无法调用is_admin()函数:', isAdminError);
            console.warn('这可能意味着函数不存在或无法访问');
          } else {
            console.log('✅ is_admin()函数返回:', isAdminResult);
            if (!isAdminResult) {
              console.error('❌ is_admin()返回false，用户不是管理员！');
            }
          }
        } catch (rpcErr) {
          console.warn('⚠️ RPC调用失败（函数可能不存在）:', rpcErr);
        }
        
        // 测试能否读取profiles表
        console.log('🔍 测试profiles表访问...');
        try {
          const { data: profileTest, error: profileTestError } = await supabase
            .from('profiles')
            .select('id, role')
            .eq('id', state.user?.id)
            .single();
          
          if (profileTestError) {
            console.error('❌ 无法访问profiles表:', profileTestError);
          } else {
            console.log('✅ profiles表访问成功:', profileTest);
            console.log('   角色:', profileTest?.role);
          }
        } catch (profileErr) {
          console.error('❌ profiles表访问异常:', profileErr);
        }
        
        const { data: updatedData, error: updateError } = await supabase
          .from(tableName)
          .update(payload)
          .eq('id', id)
          .select();
          
        console.log('📥 更新操作响应:');
        console.log('  - 错误:', updateError);
        console.log('  - 返回数据:', updatedData);
        console.log('  - 返回数据长度:', updatedData?.length);
          
        if (updateError) {
          console.error('❌ 保存礼品失败 - 错误详情:', updateError);
          console.error('错误代码:', updateError.code);
          console.error('错误消息:', updateError.message);
          console.error('错误详情:', updateError.details);
          console.error('错误提示:', updateError.hint);
          
          // 诊断：检查用户角色和权限
          console.error('🔍 诊断信息:');
          console.error('  - 用户ID:', state.user?.id);
          console.error('  - 用户邮箱:', state.user?.email);
          console.error('  - 前端角色:', state.role);
          
          // 尝试查询数据库中的实际角色
          try {
            const { data: profileData, error: profileError } = await supabase
              .from('profiles')
              .select('id, role')
              .eq('id', state.user?.id)
              .single();
            
            if (profileError) {
              console.error('  - 查询profiles表失败:', profileError);
            } else {
              console.error('  - 数据库中的角色:', profileData?.role);
              
              // 如果数据库中的角色不是admin，提示用户
              if (profileData?.role !== 'admin') {
                console.error('  - ⚠️ 问题：用户角色不是admin！');
                console.error('  - 解决方案：在Supabase中执行以下SQL:');
                console.error(`     UPDATE public.profiles SET role = 'admin' WHERE id = '${state.user?.id}';`);
              }
            }
          } catch (diagErr) {
            console.error('  - 诊断查询失败:', diagErr);
          }
          
          // 如果是权限错误，提示用户
          if (updateError.code === '42501' || updateError.message?.includes('permission') || updateError.message?.includes('policy')) {
            const errorMsg = `保存失败：权限不足。
            
当前用户: ${state.user?.email}
前端角色: ${state.role}

可能的原因：
1. 用户角色不是 'admin'
2. RLS策略配置不正确
3. is_admin()函数无法正常工作

解决方案：
1. 在Supabase SQL Editor中执行 diagnose_and_fix_rls.sql 脚本
2. 确保你的用户角色设置为 'admin'：
   UPDATE public.profiles SET role = 'admin' WHERE id = '${state.user?.id}';

错误详情：${updateError.message}`;
            throw new Error(errorMsg);
          }
          
          throw new Error(`保存失败：${updateError.message || updateError.code || '未知错误'}`);
        }
        
        // 检查是否真的更新了数据
        if (!updatedData || updatedData.length === 0) {
          console.error('❌ 警告：更新操作没有返回数据，说明没有行被更新！');
          console.error('这可能是因为RLS策略阻止了更新操作');
          console.error('当前用户ID:', state.user?.id);
          console.error('当前用户邮箱:', state.user?.email);
          console.error('前端角色:', state.role);
          
          // 尝试查询当前用户的角色和测试is_admin函数
          try {
            const { data: profileData, error: profileError } = await supabase
              .from('profiles')
              .select('id, role')
              .eq('id', state.user?.id)
              .single();
            
            if (profileError) {
              console.error('查询profiles表失败:', profileError);
            } else {
              console.error('数据库中的用户角色:', profileData?.role);
              
              if (profileData?.role !== 'admin') {
                console.error('⚠️ 问题确认：用户角色不是admin！');
                console.error('解决方案：在Supabase SQL Editor中执行:');
                console.error(`UPDATE public.profiles SET role = 'admin' WHERE id = '${state.user?.id}';`);
              }
            }
            
            // 尝试直接测试is_admin函数（通过查询）
            const { data: testAdmin, error: testError } = await supabase.rpc('is_admin');
            if (!testError) {
              console.error('is_admin()函数测试结果:', testAdmin);
            } else {
              console.error('无法测试is_admin函数:', testError);
            }
          } catch (diagErr) {
            console.error('诊断过程出错:', diagErr);
          }
          
          const errorMsg = `更新失败：没有行被更新。

当前用户: ${state.user?.email}
前端角色: ${state.role}

可能的原因：
1. RLS策略阻止了更新操作
2. 用户角色不是 'admin'
3. is_admin()函数无法正常工作

解决方案：
1. 在Supabase SQL Editor中执行 diagnose_and_fix_rls.sql 脚本
2. 确保你的用户角色设置为 'admin'：
   UPDATE public.profiles SET role = 'admin' WHERE id = '${state.user?.id}';`;
          
          throw new Error(errorMsg);
        }
        
        console.log('✅ 更新操作执行成功，返回了', updatedData.length, '条记录');
        console.log('更新后的数据:', updatedData);
        
        // 验证价格是否真的更新了
        const updatedRecord = updatedData[0];
        console.log('📊 更新后的记录:', updatedRecord);
        
        if (payload.price !== undefined) {
          const expectedPrice = parseFloat(payload.price);
          // 处理NUMERIC类型可能返回字符串的情况
          const actualPrice = typeof updatedRecord.price === 'string' 
            ? parseFloat(updatedRecord.price) 
            : parseFloat(updatedRecord.price);
          
          console.log('💰 价格验证:');
          console.log('  - 期望价格:', expectedPrice, '(类型:', typeof expectedPrice, ')');
          console.log('  - 实际价格:', actualPrice, '(类型:', typeof actualPrice, ')');
          console.log('  - 原始值:', updatedRecord.price, '(类型:', typeof updatedRecord.price, ')');
          console.log('  - 价格差值:', Math.abs(actualPrice - expectedPrice));
          
          if (isNaN(actualPrice)) {
            console.error('❌ 实际价格不是有效数字！');
            console.error('  - 原始值:', updatedRecord.price);
            throw new Error(`更新失败：返回的价格值无效。原始值: ${updatedRecord.price}`);
          }
          
          if (Math.abs(actualPrice - expectedPrice) > 0.01) {
            console.error('❌ 价格未正确更新！');
            console.error('  - 期望:', expectedPrice);
            console.error('  - 实际:', actualPrice);
            console.error('  - 差值:', Math.abs(actualPrice - expectedPrice));
            
            // 再次查询数据库确认
            console.log('🔄 重新查询数据库确认价格...');
            const { data: verifyData, error: verifyError } = await supabase
              .from(tableName)
              .select('id, name, price')
              .eq('id', id)
              .single();
            
            if (!verifyError && verifyData) {
              const verifyPrice = typeof verifyData.price === 'string' 
                ? parseFloat(verifyData.price) 
                : parseFloat(verifyData.price);
              console.log('  - 数据库中的价格:', verifyPrice);
              
              if (Math.abs(verifyPrice - expectedPrice) > 0.01) {
                throw new Error(`更新失败：价格未正确更新。期望: ¥${expectedPrice}，数据库中的值: ¥${verifyPrice}。可能被RLS策略阻止或触发器问题。`);
              } else {
                console.log('✅ 数据库中的价格是正确的，可能是显示问题');
              }
            }
          } else {
            console.log('✅ 价格更新成功！');
          }
        }
        
        // 立即更新state中的数据，确保界面显示最新值
        const dataKey = activeTab === 'gifts' ? 'gifts' : 
                       activeTab === 'water' ? 'water' : 
                       activeTab === 'beverage' ? 'beverage' : 
                       activeTab === 'office' ? 'office' : 'gifts';
        
        if (state.adminData[dataKey]) {
          const index = state.adminData[dataKey].findIndex(item => item.id === id);
          if (index !== -1) {
            // 更新state中的数据
            state.adminData[dataKey][index] = { ...state.adminData[dataKey][index], ...updatedRecord };
            console.log('✅ 已更新state中的数据:', state.adminData[dataKey][index]);
          }
        }
        
        // 刷新后台数据以更新界面显示
        console.log('🔄 开始刷新数据...');
        await loadAdminData(true);
        console.log('✅ 后台数据已刷新');
        
        // 重新渲染后台表格（使用最新数据）
        renderAdminSections(activeTab);
        console.log('✅ 后台表格已重新渲染');
        
        // 重要：重新渲染后需要重新绑定事件！
        // 使用setTimeout确保DOM更新完成后再绑定
        setTimeout(() => {
          bindProductRowActions(activeTab);
          console.log('✅ 事件已重新绑定');
        }, 100);
        
        // 刷新前台礼品列表（确保显示最新数据）
        await loadGifts(true);
        console.log('✅ 前台数据已刷新');
        
        const oldPrice = beforeData?.price || '?';
        const newPrice = updatedRecord?.price || payload.price || '?';
        showToast(`✅ 已保存：价格 ¥${oldPrice} → ¥${newPrice}`);
      } catch (err) {
        console.error('保存失败 - 完整错误:', err);
        const errorMsg = err.message || err.toString() || '未知错误';
        alert(`保存失败：${errorMsg}`);
      } finally {
        btn.disabled = false;
        btn.textContent = '保存';
      }
  };
  
  // 保存事件处理函数引用，以便后续移除
  list._saveClickHandler = saveClickHandler;
  list.addEventListener('click', saveClickHandler);
  console.log('✅ 保存事件监听器已绑定到容器');
  
  // 创建删除按钮的点击处理函数
  const deleteClickHandler = async (e) => {
    // 检查是否点击的是删除按钮或按钮内的元素
    const btn = e.target.closest('[data-delete]');
    if (!btn) {
      console.log('点击的不是删除按钮，跳过');
      return;
    }
    
    e.preventDefault();
    e.stopPropagation();
    
    console.log('🗑️ 删除按钮被点击');
    const id = Number(btn.getAttribute('data-delete'));
    if (!Number.isFinite(id)) {
      alert('删除失败：无效的礼品ID');
      return;
    }
    if (!confirm('确定删除该产品？')) return;
    
    try {
      btn.disabled = true;
      btn.textContent = '删除中...';
      const { error } = await supabase.from(tableName).delete().eq('id', id);
      if (error) throw error;
      await loadAdminData(true);
      renderAdminSections(activeTab);
      await loadGifts(true);
      showToast('已删除');
    } catch (err) {
      alert(`删除失败：${err.message}`);
    } finally {
      btn.disabled = false;
      btn.textContent = '删除';
    }
  };
  
  // 移除旧的删除事件监听器（如果存在）
  if (list._deleteClickHandler) {
    list.removeEventListener('click', list._deleteClickHandler);
  }
  
  // 保存事件处理函数引用，以便后续移除
  list._deleteClickHandler = deleteClickHandler;
  list.addEventListener('click', deleteClickHandler);
  console.log('✅ 删除事件监听器已绑定到容器');
  
  // 同时直接绑定到每个按钮作为备选方案（双重保险）
  console.log('🔧 同时直接绑定事件到每个按钮（备选方案）...');
  // 重新获取按钮列表（因为可能被替换了）
  saveButtons = list.querySelectorAll('[data-save]');
  deleteButtons = list.querySelectorAll('[data-delete]');
  
  saveButtons.forEach((btn, index) => {
    // 移除可能存在的旧事件
    const newBtn = btn.cloneNode(true);
    if (btn.parentNode) {
      btn.parentNode.replaceChild(newBtn, btn);
    }
    
    newBtn.addEventListener('click', async (e) => {
      e.preventDefault();
      e.stopPropagation();
      console.log(`🖱️ 保存按钮被点击（直接绑定）- 按钮 ${index + 1}`);
      
      // 直接执行保存逻辑，不依赖事件委托
      const idRaw = newBtn.getAttribute('data-save');
      const id = Number(idRaw);
      if (!Number.isFinite(id)) {
        alert('保存失败：无效的礼品ID');
        return;
      }
      
      console.log('📝 开始保存，ID:', id);
      const fields = list.querySelectorAll(`[data-id="${id}"]`);
      if (!fields || fields.length === 0) {
        alert('保存失败：未找到要保存的字段');
        return;
      }
      
      const payload = {};
      let hasError = false;
      
      for (const input of fields) {
        const field = input.getAttribute('data-field');
        if (!field) continue;
        let val = input.value.trim();
        const originalVal = val;
        if (field === 'price') {
          val = parseFloat(val || '0');
          if (isNaN(val)) {
            alert('价格格式不正确，请输入数字');
            hasError = true;
            break;
          }
          console.log(`字段 ${field}: "${originalVal}" -> ${val} (数字)`);
        } else if (field === 'stock') {
          val = parseInt(val || '0', 10);
          if (isNaN(val)) {
            alert('库存格式不正确，请输入整数');
            hasError = true;
            break;
          }
          console.log(`字段 ${field}: "${originalVal}" -> ${val} (整数)`);
        } else {
          console.log(`字段 ${field}: "${originalVal}" -> "${val}"`);
        }
        payload[field] = val;
      }
      
      if (hasError) {
        return;
      }
      
      console.log('📦 最终payload:', JSON.stringify(payload, null, 2));
      
      if (Object.keys(payload).length === 0) {
        alert('保存失败：没有要更新的数据');
        return;
      }
      
      try {
        newBtn.disabled = true;
        newBtn.textContent = '保存中...';
        console.log('=== 开始保存产品 ===');
        console.log('产品ID:', id);
        console.log('表名:', tableName);
        console.log('准备更新的数据:', payload);
        
        // 先查询更新前的数据
        const { data: beforeData } = await supabase
          .from(tableName)
          .select('*')
          .eq('id', id)
          .single();
        console.log('更新前的数据:', beforeData);
        
        // 执行更新操作
        const { data: updatedData, error: updateError } = await supabase
          .from(tableName)
          .update(payload)
          .eq('id', id)
          .select();
          
        if (updateError) {
          console.error('❌ 保存失败:', updateError);
          throw updateError;
        }
        
        if (!updatedData || updatedData.length === 0) {
          throw new Error('更新失败：没有行被更新');
        }
        
        const updatedRecord = updatedData[0];
        console.log('✅ 更新成功:', updatedRecord);
        
        // 刷新数据
        await loadAdminData(true);
        renderAdminSections(activeTab);
        await loadGifts(true);
        
        const oldPrice = beforeData?.price || '?';
        const newPrice = updatedRecord?.price || payload.price || '?';
        showToast(`✅ 已保存：价格 ¥${oldPrice} → ¥${newPrice}`);
      } catch (err) {
        console.error('保存失败:', err);
        alert(`保存失败：${err.message || '未知错误'}`);
      } finally {
        newBtn.disabled = false;
        newBtn.textContent = '保存';
      }
    });
    console.log(`  ✅ 按钮 ${index + 1} (ID=${newBtn.getAttribute('data-save')}) 已直接绑定`);
  });
  
  deleteButtons.forEach((btn, index) => {
    // 移除可能存在的旧事件
    const newBtn = btn.cloneNode(true);
    if (btn.parentNode) {
      btn.parentNode.replaceChild(newBtn, btn);
    }
    
    newBtn.addEventListener('click', async (e) => {
      e.preventDefault();
      e.stopPropagation();
      console.log(`🗑️ 删除按钮被点击（直接绑定）- 按钮 ${index + 1}`);
      
      // 直接执行删除逻辑
      const id = Number(newBtn.getAttribute('data-delete'));
      if (!Number.isFinite(id)) {
        alert('删除失败：无效的礼品ID');
        return;
      }
      if (!confirm('确定删除该产品？')) return;
      
      try {
        newBtn.disabled = true;
        newBtn.textContent = '删除中...';
        const { error } = await supabase.from(tableName).delete().eq('id', id);
        if (error) throw error;
        await loadAdminData(true);
        renderAdminSections(activeTab);
        await loadGifts(true);
        showToast('已删除');
      } catch (err) {
        alert(`删除失败：${err.message}`);
      } finally {
        newBtn.disabled = false;
        newBtn.textContent = '删除';
      }
    });
    console.log(`  ✅ 删除按钮 ${index + 1} (ID=${newBtn.getAttribute('data-delete')}) 已直接绑定`);
  });
  
  console.log('✅ bindProductRowActions: 事件绑定完成（事件委托 + 直接绑定双重保险）');
  console.log('  - 保存按钮数量:', saveButtons.length);
  console.log('  - 删除按钮数量:', deleteButtons.length);
  
  // 调试：输出所有按钮信息
  if (saveButtons.length === 0) {
    console.warn('⚠️ 警告：没有找到任何保存按钮！');
    console.warn('容器内容:', list.innerHTML.substring(0, 500));
  } else {
    console.log('✅ 成功找到', saveButtons.length, '个保存按钮');
    saveButtons.forEach((btn, i) => {
      console.log(`  按钮 ${i + 1}: ID=${btn.getAttribute('data-save')}, 文本=${btn.textContent}`);
    });
  }
}

function bindOrderActions() {
  const adminContainer = document.getElementById('admin-panel-fullscreen');
  if (!adminContainer) return;
  const list = adminContainer.querySelector('#admin-order-list');
  if (!list) return;
  list.querySelectorAll('[data-update-order]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const id = btn.getAttribute('data-update-order');
      const select = list.querySelector(`[data-order-status="${id}"]`);
      const status = select?.value || 'pending';
      try {
        const { error } = await supabase.from('orders').update({ status }).eq('id', id);
        if (error) throw error;
        await loadAdminData(true);
        renderAdminSections('orders');
      } catch (err) {
        alert(`更新失败：${err.message}`);
      }
    });
  });
}

function showToast(text) {
  const toast = document.createElement('div');
  toast.textContent = text;
  toast.style.position = 'fixed';
  toast.style.bottom = '18px';
  toast.style.right = '18px';
  toast.style.padding = '10px 14px';
  toast.style.background = 'rgba(0,0,0,0.8)';
  toast.style.borderRadius = '10px';
  toast.style.color = '#fff';
  toast.style.zIndex = '60';
  document.body.appendChild(toast);
  setTimeout(() => toast.remove(), 1600);
}
