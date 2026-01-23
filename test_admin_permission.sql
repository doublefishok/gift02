-- ============================================
-- 测试管理员权限的SQL脚本
-- 在Supabase SQL Editor中执行此脚本
-- ============================================

-- 1. 检查当前认证用户
SELECT 
  '当前用户信息' as test_name,
  auth.uid() as user_id,
  auth.email() as user_email;

-- 2. 检查profiles表中的用户记录
SELECT 
  'Profiles表记录' as test_name,
  id,
  email,
  role,
  created_at
FROM public.profiles
WHERE id = auth.uid();

-- 3. 测试is_admin()函数
SELECT 
  'is_admin()函数测试' as test_name,
  public.is_admin() as is_admin_result;

-- 4. 检查RLS策略
SELECT 
  'RLS策略检查' as test_name,
  tablename,
  policyname,
  cmd,
  qual,
  with_check
FROM pg_policies
WHERE tablename IN ('gifts_products', 'profiles')
ORDER BY tablename, cmd;

-- 5. 尝试直接更新一条测试记录（需要先有一条记录）
-- 注意：将 1 替换为实际存在的产品ID
/*
UPDATE public.gifts_products 
SET price = price  -- 不改变值，只是测试权限
WHERE id = 1
RETURNING id, name, price;
*/

-- 6. 如果更新失败，检查具体的错误
-- 在Supabase Dashboard的Logs中查看详细的错误信息

-- 7. 验证is_admin函数是否能访问profiles表
-- 这个测试需要在函数内部执行
DO $$
DECLARE
  test_result BOOLEAN;
BEGIN
  test_result := public.is_admin();
  RAISE NOTICE 'is_admin()函数测试结果: %', test_result;
END $$;
