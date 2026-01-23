# Personal Access Token (PAT) 说明文档

## 什么是 Personal Access Token？

Personal Access Token (PAT) 是 Supabase 提供的一种**个人访问令牌**，用于在**不需要登录 Dashboard** 的情况下，通过 API 或工具（如 MCP）访问和管理您的 Supabase 项目。

---

## 主要用途

### 1. **MCP (Model Context Protocol) 服务器认证** ⭐ 主要用途

**这是您之前使用 PAT 的场景**：

- 允许 AI 助手（Cursor、Claude、VS Code 等）通过 MCP 协议连接到您的 Supabase 项目
- 使 AI 能够：
  - ✅ 查看数据库表结构
  - ✅ 执行 SQL 查询
  - ✅ 创建/修改表和数据
  - ✅ 管理 RLS 策略
  - ✅ 生成 TypeScript 类型
  - ✅ 查看项目配置

**格式**：`sbp_...`（以 `sbp_` 开头）

---

### 2. **API 访问**

- 通过 REST API 访问 Supabase 管理功能
- 自动化脚本和 CI/CD 流程
- 第三方工具集成

---

### 3. **跨项目访问**

- 一个 PAT 可以访问您账户下的**多个项目**
- 创建 PAT 时可以选择授予哪些项目的访问权限
- 适合管理多个 Supabase 项目的场景

---

## Personal Access Token vs Service Role Key

| 特性 | Personal Access Token (PAT) | Service Role Key |
|------|---------------------------|------------------|
| **格式** | `sbp_...` | `eyJhbGc...` (JWT) |
| **作用范围** | 账户级别（可访问多个项目） | 单个项目级别 |
| **主要用途** | MCP 连接、跨项目管理 | 项目内的管理操作 |
| **权限** | 账户级别的管理权限 | 项目内的完全访问权限 |
| **获取位置** | Account Settings → Access Tokens | Project Settings → API |
| **适用场景** | AI 工具连接、自动化管理 | 后端服务、服务器端操作 |

---

## 使用场景对比

### 使用 Personal Access Token 的场景：

1. ✅ **MCP 服务器连接**（您当前的使用场景）
   - 让 Cursor AI 助手访问 Supabase 数据库
   - 通过自然语言操作数据库

2. ✅ **多项目管理**
   - 需要同时管理多个 Supabase 项目
   - 自动化部署脚本

3. ✅ **第三方工具集成**
   - 需要访问多个项目的工具

### 使用 Service Role Key 的场景：

1. ✅ **后端服务器操作**
   - 创建用户账号（如您刚才的需求）
   - 绕过 RLS 策略的管理操作
   - 服务器端的 API 调用

2. ✅ **单项目管理**
   - 只需要操作一个项目
   - 项目内的完全控制

3. ✅ **Admin API 调用**
   - 使用 Supabase Admin API
   - 需要绕过安全策略的操作

---

## 如何获取 Personal Access Token

### 步骤：

1. 登录 [Supabase Dashboard](https://supabase.com/dashboard)
2. 点击右上角**头像** → **Account Settings**
3. 左侧菜单选择 **Access Tokens**
4. 点击 **"Create new token"**
5. 填写信息：
   - **Name**：给 token 起个名字（如 "MCP Token"）
   - **Projects**：选择要授权的项目（可以选择多个）
6. 点击 **"Generate token"**
7. **立即复制** token（格式：`sbp_...`），因为之后无法再查看

---

## 安全注意事项

### ⚠️ Personal Access Token 的安全提示：

1. **权限范围大**
   - PAT 可以访问您账户下的所有授权项目
   - 具有账户级别的管理权限

2. **妥善保管**
   - ✅ 不要提交到 Git 仓库
   - ✅ 不要在前端代码中使用
   - ✅ 不要分享给他人
   - ✅ 定期轮换（删除旧 token，创建新 token）

3. **最小权限原则**
   - 创建 PAT 时，只选择必要的项目
   - 不要授予不需要的项目权限

4. **泄露处理**
   - 如果怀疑泄露，立即删除该 token
   - 创建新的 token 替换

---

## 在 MCP 配置中使用

在您的 `mcp.json` 配置文件中：

```json
{
  "mcpServers": {
    "supabase": {
      "url": "https://mcp.supabase.com/mcp?project_ref=zvzkugthxbgeeeqarohd",
      "headers": {
        "Authorization": "Bearer sbp_你的PAT内容"
      }
    }
  }
}
```

**注意**：
- 使用 `Bearer` 前缀
- 格式：`Bearer sbp_...`
- 不是 `Bearer eyJhbGc...`（那是 Service Role Key）

---

## 总结

| 问题 | 答案 |
|------|------|
| **PAT 主要用于什么？** | MCP 服务器认证，让 AI 工具访问 Supabase |
| **格式是什么？** | `sbp_...`（以 `sbp_` 开头） |
| **在哪里获取？** | Account Settings → Access Tokens |
| **和 Service Role Key 的区别？** | PAT 是账户级别，可访问多个项目；Service Role Key 是项目级别 |
| **安全吗？** | 需要妥善保管，不要泄露 |

---

## 常见问题

### Q: 为什么 MCP 必须用 PAT，不能用 Service Role Key？
A: MCP 服务器需要账户级别的权限来识别和管理项目，而 Service Role Key 只绑定单个项目。PAT 允许跨项目访问，更适合 MCP 的使用场景。

### Q: 可以创建多个 PAT 吗？
A: 可以。建议为不同的用途创建不同的 PAT，便于管理和撤销。

### Q: PAT 会过期吗？
A: 不会自动过期，但您可以手动删除或创建新的 token。

### Q: 如果忘记 PAT 了怎么办？
A: 无法恢复，只能删除旧的并创建新的 token。
