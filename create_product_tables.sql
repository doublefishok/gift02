-- ============================================
-- GIFT工程 - 产品表创建脚本
-- 请在您的GIFT项目 (zvzkugthxbgeeeqarohd) 中执行此脚本
-- ============================================

-- 1. 创建礼品表
CREATE TABLE IF NOT EXISTS public.gifts_products (
  id BIGSERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT,
  price NUMERIC(10, 2),
  image_url TEXT,
  tags TEXT,
  stock INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. 创建桶装水表
CREATE TABLE IF NOT EXISTS public.water_products (
  id BIGSERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT,
  price NUMERIC(10, 2),
  image_url TEXT,
  tags TEXT,
  stock INTEGER DEFAULT 0,
  capacity TEXT, -- 容量，如 18.9L
  brand TEXT, -- 品牌
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 3. 创建酒水表
CREATE TABLE IF NOT EXISTS public.beverage_products (
  id BIGSERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT,
  price NUMERIC(10, 2),
  image_url TEXT,
  tags TEXT,
  stock INTEGER DEFAULT 0,
  category TEXT, -- 类别：白酒、红酒、啤酒等
  brand TEXT, -- 品牌
  alcohol_content TEXT, -- 酒精度
  volume TEXT, -- 容量
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 4. 创建办公用品表
CREATE TABLE IF NOT EXISTS public.office_products (
  id BIGSERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT,
  price NUMERIC(10, 2),
  image_url TEXT,
  tags TEXT,
  stock INTEGER DEFAULT 0,
  category TEXT, -- 类别：文具、纸张、设备等
  brand TEXT, -- 品牌
  specifications TEXT, -- 规格说明
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 5. 创建更新时间触发器函数（如果不存在）
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- 6. 为每个表创建更新时间触发器
DROP TRIGGER IF EXISTS update_gifts_products_updated_at ON public.gifts_products;
CREATE TRIGGER update_gifts_products_updated_at BEFORE UPDATE ON public.gifts_products
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS update_water_products_updated_at ON public.water_products;
CREATE TRIGGER update_water_products_updated_at BEFORE UPDATE ON public.water_products
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS update_beverage_products_updated_at ON public.beverage_products;
CREATE TRIGGER update_beverage_products_updated_at BEFORE UPDATE ON public.beverage_products
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS update_office_products_updated_at ON public.office_products;
CREATE TRIGGER update_office_products_updated_at BEFORE UPDATE ON public.office_products
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- 7. 启用RLS
ALTER TABLE public.gifts_products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.water_products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.beverage_products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.office_products ENABLE ROW LEVEL SECURITY;

-- 8. 检查并创建is_admin函数（如果不存在）
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND role = 'admin'
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 9. 礼品表RLS策略：所有人可读，管理员可写
DROP POLICY IF EXISTS "gifts_products_select" ON public.gifts_products;
CREATE POLICY "gifts_products_select" ON public.gifts_products
  FOR SELECT USING (true);

DROP POLICY IF EXISTS "gifts_products_insert" ON public.gifts_products;
CREATE POLICY "gifts_products_insert" ON public.gifts_products
  FOR INSERT WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "gifts_products_update" ON public.gifts_products;
CREATE POLICY "gifts_products_update" ON public.gifts_products
  FOR UPDATE USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "gifts_products_delete" ON public.gifts_products;
CREATE POLICY "gifts_products_delete" ON public.gifts_products
  FOR DELETE USING (public.is_admin());

-- 10. 桶装水表RLS策略
DROP POLICY IF EXISTS "water_products_select" ON public.water_products;
CREATE POLICY "water_products_select" ON public.water_products
  FOR SELECT USING (true);

DROP POLICY IF EXISTS "water_products_insert" ON public.water_products;
CREATE POLICY "water_products_insert" ON public.water_products
  FOR INSERT WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "water_products_update" ON public.water_products;
CREATE POLICY "water_products_update" ON public.water_products
  FOR UPDATE USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "water_products_delete" ON public.water_products;
CREATE POLICY "water_products_delete" ON public.water_products
  FOR DELETE USING (public.is_admin());

-- 11. 酒水表RLS策略
DROP POLICY IF EXISTS "beverage_products_select" ON public.beverage_products;
CREATE POLICY "beverage_products_select" ON public.beverage_products
  FOR SELECT USING (true);

DROP POLICY IF EXISTS "beverage_products_insert" ON public.beverage_products;
CREATE POLICY "beverage_products_insert" ON public.beverage_products
  FOR INSERT WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "beverage_products_update" ON public.beverage_products;
CREATE POLICY "beverage_products_update" ON public.beverage_products
  FOR UPDATE USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "beverage_products_delete" ON public.beverage_products;
CREATE POLICY "beverage_products_delete" ON public.beverage_products
  FOR DELETE USING (public.is_admin());

-- 12. 办公用品表RLS策略
DROP POLICY IF EXISTS "office_products_select" ON public.office_products;
CREATE POLICY "office_products_select" ON public.office_products
  FOR SELECT USING (true);

DROP POLICY IF EXISTS "office_products_insert" ON public.office_products;
CREATE POLICY "office_products_insert" ON public.office_products
  FOR INSERT WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "office_products_update" ON public.office_products;
CREATE POLICY "office_products_update" ON public.office_products
  FOR UPDATE USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "office_products_delete" ON public.office_products;
CREATE POLICY "office_products_delete" ON public.office_products
  FOR DELETE USING (public.is_admin());
