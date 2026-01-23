-- ============================================
-- 诊断和修复 Supabase RLS 策略问题
-- 请在 Supabase SQL Editor 中执行此脚本
-- ============================================

-- 1. 检查当前用户和角色
SELECT 
  '当前认证用户' as check_type,
  auth.uid() as user_id,
  auth.email() as user_email;

-- 2. 检查 profiles 表是否存在以及数据
SELECT 
  'Profiles表数据' as check_type,
  id,
  email,
  role,
  created_at
FROM public.profiles
ORDER BY created_at DESC
LIMIT 10;

-- 3. 检查 is_admin() 函数是否存在
SELECT 
  'is_admin函数' as check_type,
  proname as function_name,
  prosrc as function_source
FROM pg_proc
WHERE proname = 'is_admin';

-- 4. 测试 is_admin() 函数
SELECT 
  'is_admin测试' as check_type,
  public.is_admin() as is_admin_result;

-- 5. 检查 gifts_products 表的 RLS 策略
SELECT 
  'gifts_products RLS策略' as check_type,
  schemaname,
  tablename,
  policyname,
  permissive,
  roles,
  cmd,
  qual,
  with_check
FROM pg_policies 
WHERE tablename = 'gifts_products'
ORDER BY cmd;

-- 6. 检查其他产品表的 RLS 策略
SELECT 
  '其他产品表RLS策略' as check_type,
  tablename,
  policyname,
  cmd
FROM pg_policies 
WHERE tablename IN ('water_products', 'beverage_products', 'office_products')
ORDER BY tablename, cmd;

-- 7. 检查 profiles 表的 RLS 策略（重要！is_admin函数需要能访问profiles表）
SELECT 
  'profiles RLS策略' as check_type,
  schemaname,
  tablename,
  policyname,
  permissive,
  roles,
  cmd,
  qual,
  with_check
FROM pg_policies 
WHERE tablename = 'profiles'
ORDER BY cmd;

-- ============================================
-- 修复步骤
-- ============================================

-- 步骤1: 确保 profiles 表可以被 is_admin() 函数访问
-- 删除可能阻止访问的 RLS 策略
DROP POLICY IF EXISTS "用户可以看到自己的profile" ON public.profiles;
DROP POLICY IF EXISTS "用户可以插入自己的profile" ON public.profiles;
DROP POLICY IF EXISTS "用户可以更新自己的profile" ON public.profiles;
DROP POLICY IF EXISTS "管理员可以查看所有profiles" ON public.profiles;
DROP POLICY IF EXISTS "管理员可以管理所有profiles" ON public.profiles;
DROP POLICY IF EXISTS "Public profiles are viewable by everyone" ON public.profiles;
DROP POLICY IF EXISTS "Users can insert their own profile" ON public.profiles;
DROP POLICY IF EXISTS "Users can update own profile" ON public.profiles;

-- 步骤2: 重新创建 is_admin() 函数，确保使用 SECURITY DEFINER
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
STABLE
AS $$
BEGIN
  -- 使用 SECURITY DEFINER 可以绕过 RLS，直接访问 profiles 表
  RETURN EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() 
    AND role = 'admin'
  );
END;
$$;

-- 步骤3: 为 profiles 表创建宽松的 SELECT 策略（允许 is_admin 函数工作）
-- 允许认证用户查看所有 profiles（用于角色检查）
CREATE POLICY IF NOT EXISTS "认证用户可以查看profiles"
ON public.profiles
FOR SELECT
TO authenticated
USING (true);

-- 允许匿名用户也可以查看（某些场景需要）
CREATE POLICY IF NOT EXISTS "匿名用户可以查看profiles"
ON public.profiles
FOR SELECT
TO anon
USING (true);

-- 步骤4: 确保所有产品表的 UPDATE 策略正确
-- 修复 gifts_products 表的 UPDATE 策略
DROP POLICY IF EXISTS "gifts_products_update" ON public.gifts_products;
CREATE POLICY "gifts_products_update"
ON public.gifts_products
FOR UPDATE
TO authenticated
USING (public.is_admin())
WITH CHECK (public.is_admin());

-- 修复 water_products 表的 UPDATE 策略
DROP POLICY IF EXISTS "water_products_update" ON public.water_products;
CREATE POLICY "water_products_update"
ON public.water_products
FOR UPDATE
TO authenticated
USING (public.is_admin())
WITH CHECK (public.is_admin());

-- 修复 beverage_products 表的 UPDATE 策略
DROP POLICY IF EXISTS "beverage_products_update" ON public.beverage_products;
CREATE POLICY "beverage_products_update"
ON public.beverage_products
FOR UPDATE
TO authenticated
USING (public.is_admin())
WITH CHECK (public.is_admin());

-- 修复 office_products 表的 UPDATE 策略
DROP POLICY IF EXISTS "office_products_update" ON public.office_products;
CREATE POLICY "office_products_update"
ON public.office_products
FOR UPDATE
TO authenticated
USING (public.is_admin())
WITH CHECK (public.is_admin());

-- 步骤5: 验证修复结果
SELECT 
  '修复验证' as check_type,
  'is_admin()函数测试' as test_name,
  public.is_admin() as result;

-- 步骤6: 检查当前用户的角色
SELECT 
  '当前用户角色检查' as check_type,
  auth.uid() as user_id,
  p.role as user_role,
  p.email as user_email,
  CASE 
    WHEN p.role = 'admin' THEN '✅ 是管理员'
    ELSE '❌ 不是管理员，需要设置为admin'
  END as status
FROM public.profiles p
WHERE p.id = auth.uid();

-- ============================================
-- 如果用户角色不是 admin，执行以下SQL设置
-- ============================================
-- 注意：将 'your-email@example.com' 替换为你的实际邮箱
-- UPDATE public.profiles 
-- SET role = 'admin' 
-- WHERE email = 'your-email@example.com';
