-- 修复 profiles 表的 RLS 策略
-- 请在 Supabase SQL Editor 中执行此脚本

-- 1. 删除所有现有的 profiles 表 RLS 策略
DROP POLICY IF EXISTS "用户可以看到自己的profile" ON public.profiles;
DROP POLICY IF EXISTS "用户可以插入自己的profile" ON public.profiles;
DROP POLICY IF EXISTS "用户可以更新自己的profile" ON public.profiles;
DROP POLICY IF EXISTS "管理员可以查看所有profiles" ON public.profiles;
DROP POLICY IF EXISTS "管理员可以管理所有profiles" ON public.profiles;
DROP POLICY IF EXISTS "Public profiles are viewable by everyone" ON public.profiles;
DROP POLICY IF EXISTS "Users can insert their own profile" ON public.profiles;
DROP POLICY IF EXISTS "Users can update own profile" ON public.profiles;

-- 2. 确保 is_admin() 函数存在（如果不存在则创建）
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
STABLE
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE profiles.id = auth.uid()
    AND profiles.role = 'admin'
  );
$$;

-- 3. 创建 SELECT 策略：允许用户查看自己的 profile，以及所有用户查看所有 profiles（用于角色检查）
CREATE POLICY "用户可以查看profiles"
ON public.profiles
FOR SELECT
TO authenticated
USING (true);

-- 允许匿名用户也可以查看（用于某些场景）
CREATE POLICY "匿名用户可以查看profiles"
ON public.profiles
FOR SELECT
TO anon
USING (true);

-- 4. 创建 INSERT 策略：允许用户创建自己的 profile
CREATE POLICY "用户可以插入自己的profile"
ON public.profiles
FOR INSERT
TO authenticated
WITH CHECK (auth.uid() = id);

-- 5. 创建 UPDATE 策略：允许用户更新自己的 profile，管理员可以更新所有
CREATE POLICY "用户可以更新自己的profile"
ON public.profiles
FOR UPDATE
TO authenticated
USING (auth.uid() = id OR public.is_admin())
WITH CHECK (auth.uid() = id OR public.is_admin());

-- 6. 验证策略已创建
SELECT 
  policyname,
  cmd,
  roles,
  qual,
  with_check
FROM pg_policies 
WHERE tablename = 'profiles'
ORDER BY cmd, policyname;
