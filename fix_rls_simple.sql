-- ============================================
-- 简化版RLS策略修复脚本
-- 如果diagnose_and_fix_rls.sql不起作用，使用这个
-- ============================================

-- 步骤1: 确保is_admin函数存在且正确
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
STABLE
AS $$
BEGIN
  -- 使用SECURITY DEFINER可以绕过RLS，直接访问profiles表
  RETURN EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() 
    AND role = 'admin'
  );
END;
$$;

-- 步骤2: 确保profiles表可以被is_admin函数访问
-- 删除所有现有的profiles表RLS策略
DO $$ 
DECLARE
  r RECORD;
BEGIN
  FOR r IN (SELECT policyname FROM pg_policies WHERE tablename = 'profiles') LOOP
    EXECUTE 'DROP POLICY IF EXISTS "' || r.policyname || '" ON public.profiles';
  END LOOP;
END $$;

-- 创建宽松的SELECT策略（允许所有认证用户查看，用于角色检查）
CREATE POLICY "profiles_select_all_authenticated"
ON public.profiles
FOR SELECT
TO authenticated
USING (true);

-- 允许匿名用户也可以查看（某些场景需要）
CREATE POLICY "profiles_select_all_anon"
ON public.profiles
FOR SELECT
TO anon
USING (true);

-- 步骤3: 修复所有产品表的UPDATE策略
-- 使用更简单直接的方式

-- gifts_products表
DROP POLICY IF EXISTS "gifts_products_update" ON public.gifts_products;
CREATE POLICY "gifts_products_update"
ON public.gifts_products
FOR UPDATE
TO authenticated
USING (public.is_admin())
WITH CHECK (public.is_admin());

-- water_products表
DROP POLICY IF EXISTS "water_products_update" ON public.water_products;
CREATE POLICY "water_products_update"
ON public.water_products
FOR UPDATE
TO authenticated
USING (public.is_admin())
WITH CHECK (public.is_admin());

-- beverage_products表
DROP POLICY IF EXISTS "beverage_products_update" ON public.beverage_products;
CREATE POLICY "beverage_products_update"
ON public.beverage_products
FOR UPDATE
TO authenticated
USING (public.is_admin())
WITH CHECK (public.is_admin());

-- office_products表
DROP POLICY IF EXISTS "office_products_update" ON public.office_products;
CREATE POLICY "office_products_update"
ON public.office_products
FOR UPDATE
TO authenticated
USING (public.is_admin())
WITH CHECK (public.is_admin());

-- 步骤4: 验证修复
SELECT 
  '修复验证' as step,
  'is_admin()函数' as item,
  public.is_admin() as result,
  CASE WHEN public.is_admin() THEN '✅ 正常' ELSE '❌ 返回false，检查用户角色' END as status;

-- 步骤5: 检查当前用户角色
SELECT 
  '用户角色检查' as step,
  auth.uid() as user_id,
  p.email as user_email,
  p.role as user_role,
  CASE 
    WHEN p.role = 'admin' THEN '✅ 是管理员'
    ELSE '❌ 不是管理员，需要设置为admin'
  END as status
FROM public.profiles p
WHERE p.id = auth.uid();

-- 步骤6: 如果角色不是admin，执行以下SQL设置
-- 注意：将 'your-email@example.com' 替换为你的实际邮箱
/*
UPDATE public.profiles 
SET role = 'admin' 
WHERE email = 'your-email@example.com'
RETURNING id, email, role;
*/

-- 步骤7: 测试更新权限（需要先有一条记录）
-- 注意：将 1 替换为实际存在的产品ID
/*
-- 测试更新（不改变值）
UPDATE public.gifts_products 
SET updated_at = NOW()
WHERE id = 1
RETURNING id, name, price, updated_at;
*/
