# 修复后台价格更新问题指南

## 问题分析

无法保存价格数据通常是由以下原因之一导致的：

1. **用户角色不是 'admin'** - 最常见的原因
2. **RLS策略配置不正确** - Supabase的行级安全策略阻止了更新
3. **is_admin()函数无法正常工作** - 函数可能无法访问profiles表
4. **profiles表RLS策略阻止访问** - is_admin函数需要能读取profiles表

## 诊断步骤

### 步骤1: 在浏览器控制台查看错误信息

1. 打开浏览器开发者工具（F12）
2. 进入后台，尝试保存价格
3. 查看控制台输出的错误信息
4. 特别注意：
   - 用户ID和邮箱
   - 前端角色（state.role）
   - 数据库中的实际角色
   - 错误代码和消息

### 步骤2: 在Supabase中执行诊断脚本

1. 登录 Supabase Dashboard
2. 进入 SQL Editor
3. 执行 `diagnose_and_fix_rls.sql` 脚本
4. 查看诊断结果，特别关注：
   - 当前用户ID和邮箱
   - profiles表中的角色
   - is_admin()函数的测试结果
   - RLS策略的配置

## 修复方案

### 方案1: 设置用户角色为admin（最常见）

如果诊断显示用户角色不是'admin'，执行以下SQL：

```sql
-- 方法1: 通过用户ID设置
UPDATE public.profiles 
SET role = 'admin' 
WHERE id = '你的用户ID';

-- 方法2: 通过邮箱设置（推荐）
UPDATE public.profiles 
SET role = 'admin' 
WHERE email = '你的邮箱@example.com';

-- 验证设置是否成功
SELECT id, email, role 
FROM public.profiles 
WHERE email = '你的邮箱@example.com';
```

### 方案2: 修复RLS策略

执行 `diagnose_and_fix_rls.sql` 脚本，它会自动：
1. 修复 is_admin() 函数
2. 修复 profiles 表的 RLS 策略
3. 修复所有产品表的 UPDATE 策略

### 方案3: 手动修复（如果自动修复失败）

#### 3.1 修复 is_admin() 函数

```sql
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
STABLE
AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() 
    AND role = 'admin'
  );
END;
$$;
```

#### 3.2 修复 profiles 表的 RLS 策略

```sql
-- 删除旧的策略
DROP POLICY IF EXISTS "用户可以看到自己的profile" ON public.profiles;
DROP POLICY IF EXISTS "Public profiles are viewable by everyone" ON public.profiles;

-- 创建新的策略（允许认证用户查看所有profiles，用于角色检查）
CREATE POLICY IF NOT EXISTS "认证用户可以查看profiles"
ON public.profiles
FOR SELECT
TO authenticated
USING (true);
```

#### 3.3 修复产品表的 UPDATE 策略

```sql
-- 修复 gifts_products 表
DROP POLICY IF EXISTS "gifts_products_update" ON public.gifts_products;
CREATE POLICY "gifts_products_update"
ON public.gifts_products
FOR UPDATE
TO authenticated
USING (public.is_admin())
WITH CHECK (public.is_admin());

-- 修复其他产品表（water_products, beverage_products, office_products）
-- 使用相同的模式
```

## 验证修复

修复后，执行以下验证：

1. **验证用户角色**：
```sql
SELECT id, email, role 
FROM public.profiles 
WHERE email = '你的邮箱@example.com';
-- 应该显示 role = 'admin'
```

2. **测试 is_admin() 函数**：
```sql
SELECT public.is_admin();
-- 应该返回 true（如果当前用户是admin）
```

3. **测试更新操作**：
- 在后台尝试保存价格
- 查看浏览器控制台，应该看到成功消息
- 检查数据库，价格应该已更新

## 常见问题

### Q1: 执行SQL后仍然无法保存？

**A:** 检查以下几点：
1. 确保你已经重新登录（刷新认证token）
2. 检查浏览器控制台的错误信息
3. 确认 profiles 表中的 role 字段确实是 'admin'（注意大小写）
4. 确认 RLS 策略已正确创建（执行诊断脚本查看）

### Q2: 如何确认当前登录的用户？

**A:** 在浏览器控制台执行：
```javascript
// 查看当前用户信息
console.log('用户ID:', state.user?.id);
console.log('用户邮箱:', state.user?.email);
console.log('用户角色:', state.role);
```

### Q3: is_admin() 函数返回 false？

**A:** 可能的原因：
1. profiles 表中没有当前用户的记录
2. 用户的 role 字段不是 'admin'
3. profiles 表的 RLS 策略阻止了访问

解决方案：
1. 创建或更新用户记录：
```sql
INSERT INTO public.profiles (id, email, role)
VALUES (auth.uid(), auth.email(), 'admin')
ON CONFLICT (id) 
DO UPDATE SET role = 'admin';
```

2. 检查并修复 profiles 表的 RLS 策略（见方案2）

## 联系支持

如果以上方案都无法解决问题，请提供：
1. 浏览器控制台的完整错误信息
2. 诊断脚本的执行结果
3. 你的用户邮箱和ID
