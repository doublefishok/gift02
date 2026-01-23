-- 修复 gifts 表的 RLS 策略，确保管理员可以更新数据
-- 请在 Supabase SQL Editor 中执行此脚本

-- 1. 检查当前 RLS 策略
SELECT 
  schemaname,
  tablename,
  policyname,
  permissive,
  roles,
  cmd,
  qual,
  with_check
FROM pg_policies 
WHERE tablename = 'gifts';

-- 2. 删除可能存在的旧策略（如果存在）
DROP POLICY IF EXISTS "管理员可以更新礼品" ON public.gifts;
DROP POLICY IF EXISTS "管理员可以管理礼品" ON public.gifts;
DROP POLICY IF EXISTS "authenticated users can update gifts" ON public.gifts;

-- 3. 创建新的更新策略：允许管理员（role='admin'）更新所有礼品
CREATE POLICY "管理员可以更新礼品"
ON public.gifts
FOR UPDATE
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.profiles
    WHERE profiles.id = auth.uid()
    AND profiles.role = 'admin'
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.profiles
    WHERE profiles.id = auth.uid()
    AND profiles.role = 'admin'
  )
);

-- 4. 创建删除策略：允许管理员删除礼品
CREATE POLICY "管理员可以删除礼品"
ON public.gifts
FOR DELETE
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.profiles
    WHERE profiles.id = auth.uid()
    AND profiles.role = 'admin'
  )
);

-- 5. 创建插入策略：允许管理员添加礼品
CREATE POLICY "管理员可以添加礼品"
ON public.gifts
FOR INSERT
TO authenticated
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.profiles
    WHERE profiles.id = auth.uid()
    AND profiles.role = 'admin'
  )
);

-- 6. 验证策略已创建
SELECT 
  policyname,
  cmd,
  roles
FROM pg_policies 
WHERE tablename = 'gifts'
ORDER BY cmd;
