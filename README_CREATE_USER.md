# 创建用户账号指南

## 方法1：通过 Supabase Dashboard（推荐，最简单）

1. 登录 [Supabase Dashboard](https://supabase.com/dashboard)
2. 选择 **GIFT 项目**（`zvzkugthxbgeeeqarohd`）
3. 左侧菜单点击 **Authentication** → **Users**
4. 点击右上角 **"Create new user"** 按钮
5. 填写信息：
   - **Email**: `888888@126.com`
   - **Password**: `123456`
   - **Auto Confirm User**: ✅ 勾选（自动确认邮箱）
6. 点击 **"Create user"**

完成！用户会自动创建，并且会自动创建对应的 `profiles` 记录。

---

## 方法2：使用 PowerShell 脚本（需要 Service Role Key）

### 步骤1：获取 Service Role Key

1. 登录 [Supabase Dashboard](https://supabase.com/dashboard)
2. 选择 **GIFT 项目**（`zvzkugthxbgeeeqarohd`）
3. 左侧菜单点击 **Settings** → **API**
4. 找到 **"service_role"** 部分
5. 点击 **"Reveal"** 或 **"Show"** 按钮显示密钥
6. 复制整个密钥（格式类似：`eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...`）

⚠️ **重要提示**：
- Service Role Key 以 `secret` 开头（在 Dashboard 中显示）
- 不要与 `anon` key 混淆
- Service Role Key 具有完全访问权限，请妥善保管

### 步骤2：配置脚本

1. 打开 `create_user.ps1` 文件
2. 找到这一行：
   ```powershell
   $serviceRoleKey = "YOUR_SERVICE_ROLE_KEY_HERE"
   ```
3. 将 `YOUR_SERVICE_ROLE_KEY_HERE` 替换为您复制的 Service Role Key

### 步骤3：执行脚本

在 PowerShell 中执行：

```powershell
cd "f:\my ai\lipin0121"
powershell -ExecutionPolicy Bypass -File create_user.ps1
```

---

## Service Role Key 位置说明

在 Supabase Dashboard 中：

**Settings → API** 页面会显示两个密钥：

1. **anon/public key**（匿名密钥）
   - 用于前端应用
   - 格式：`eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...`
   - 角色：`"role": "anon"`

2. **service_role key**（服务角色密钥）⭐ **使用这个**
   - 用于后端管理操作
   - 格式：`eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...`
   - 角色：`"role": "service_role"`
   - 在 Dashboard 中标记为 **"secret"**

**请使用 service_role key，不要使用 anon key！**

---

## 验证用户是否创建成功

创建完成后，可以通过以下方式验证：

1. **在 Dashboard 中查看**：
   - Authentication → Users
   - 应该能看到 `888888@126.com` 用户

2. **在网站中测试登录**：
   - 打开网站
   - 点击登录按钮
   - 使用 `888888@126.com` / `123456` 登录

---

## 常见问题

### Q: 为什么需要 Service Role Key？
A: Service Role Key 具有管理员权限，可以绕过 Row Level Security (RLS) 策略，用于创建用户等管理操作。

### Q: Service Role Key 安全吗？
A: Service Role Key 具有完全访问权限，请：
- ✅ 只在服务器端使用
- ✅ 不要提交到 Git 仓库
- ✅ 不要在前端代码中使用
- ✅ 妥善保管，不要泄露

### Q: 可以直接用 SQL 创建用户吗？
A: 理论上可以，但 Supabase 的密码哈希机制复杂，直接 SQL 插入可能无法正常登录。推荐使用 Dashboard 或 Admin API。
