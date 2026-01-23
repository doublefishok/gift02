# 礼品甄选站点

静态单页版礼品展示与下单站，集成 Supabase 作为后端，包含登录/注册、礼品目录、购物车与下单表单。

## 快速开始
1) 安装依赖（仅需本地预览，可用任意静态服务器）  
```
npm install -g serve
serve .
```
或直接在浏览器打开 `index.html`。

2) 配置 Supabase  
复制 `config.example.js` 为 `config.js`，填入项目 `URL` 与 `anon key`：
```js
export const SUPABASE_URL = 'https://<your-ref>.supabase.co';
export const SUPABASE_ANON_KEY = '<your-anon-key>';
```

3) 数据库结构建议
- `gifts` 表（公开读取）
  - `id` bigint/bigserial 主键
  - `name` text
  - `description` text
  - `price` numeric
  - `image_url` text
  - `tags` text
  - `stock` int (可选)
  - `created_at` timestamptz default now()
  - RLS: 启用；策略允许 `anon`/`authenticated` 进行 `select`

- `orders` 表（需要写入）
  - `id` bigint 主键默认
  - `user_id` uuid (references auth.users)
  - `contact_name` text
  - `contact_email` text
  - `contact_phone` text
  - `address` text
  - `note` text
  - `items` jsonb
  - `total` numeric
  - `status` text default 'pending'
  - `created_at` timestamptz default now()
  - RLS: 启用；策略允许 `anon`/`authenticated` 插入；仅本人或服务端可读取（可按需添加）。

4) 存储示例
```sql
insert into gifts (name, description, price, image_url, tags)
values ('暖意冬日礼盒', '热饮+香薰+手作饼干，冬日限定。', 268, 'https://images.unsplash.com/photo-1517685352821-92cf88aee5a5', '节日,居家');
```

## 功能点
- 礼品列表展示，搜索+标签过滤，详情弹窗
- 购物车（本地存储），下单表单提交到 `orders`
- 登录/注册（Supabase Email/Password），退出登录
- 响应式暗色 UI

## 部署
本项目为纯静态资源，可直接上传到任意静态托管（如 Vercel / Netlify / OSS / S3）。确保 `config.js` 已配置且未泄露服务端密钥。
