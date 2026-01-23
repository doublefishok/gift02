-- ============================================
-- 删除另一个工程中的产品表和数据
-- 请在另一个项目 (esndbbmbevciawhxlflh) 的 Supabase Dashboard 中执行此脚本
-- ============================================

-- 注意：执行此脚本将永久删除以下表及其所有数据：
-- - gifts_products
-- - water_products
-- - beverage_products
-- - office_products

-- 1. 删除触发器（如果存在）
DROP TRIGGER IF EXISTS update_gifts_products_updated_at ON public.gifts_products;
DROP TRIGGER IF EXISTS update_water_products_updated_at ON public.water_products;
DROP TRIGGER IF EXISTS update_beverage_products_updated_at ON public.beverage_products;
DROP TRIGGER IF EXISTS update_office_products_updated_at ON public.office_products;

-- 2. 删除RLS策略（如果存在）
DROP POLICY IF EXISTS "gifts_products_select" ON public.gifts_products;
DROP POLICY IF EXISTS "gifts_products_insert" ON public.gifts_products;
DROP POLICY IF EXISTS "gifts_products_update" ON public.gifts_products;
DROP POLICY IF EXISTS "gifts_products_delete" ON public.gifts_products;

DROP POLICY IF EXISTS "water_products_select" ON public.water_products;
DROP POLICY IF EXISTS "water_products_insert" ON public.water_products;
DROP POLICY IF EXISTS "water_products_update" ON public.water_products;
DROP POLICY IF EXISTS "water_products_delete" ON public.water_products;

DROP POLICY IF EXISTS "beverage_products_select" ON public.beverage_products;
DROP POLICY IF EXISTS "beverage_products_insert" ON public.beverage_products;
DROP POLICY IF EXISTS "beverage_products_update" ON public.beverage_products;
DROP POLICY IF EXISTS "beverage_products_delete" ON public.beverage_products;

DROP POLICY IF EXISTS "office_products_select" ON public.office_products;
DROP POLICY IF EXISTS "office_products_insert" ON public.office_products;
DROP POLICY IF EXISTS "office_products_update" ON public.office_products;
DROP POLICY IF EXISTS "office_products_delete" ON public.office_products;

-- 3. 删除表（CASCADE 会自动删除相关的依赖对象）
DROP TABLE IF EXISTS public.gifts_products CASCADE;
DROP TABLE IF EXISTS public.water_products CASCADE;
DROP TABLE IF EXISTS public.beverage_products CASCADE;
DROP TABLE IF EXISTS public.office_products CASCADE;

-- 4. 如果 update_updated_at_column 函数只被这些表使用，也可以删除（可选）
-- 注意：如果其他表也在使用此函数，请不要执行下面的语句
-- DROP FUNCTION IF EXISTS update_updated_at_column() CASCADE;
