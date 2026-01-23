-- ============================================
-- 创建用户账号：888888@126.com / 123456
-- 请在 GIFT 项目的 Supabase Dashboard SQL Editor 中执行
-- ============================================

-- 方法1：使用 Supabase 的 auth.users 表直接插入（需要正确的密码哈希）
-- 注意：Supabase 使用特定的密码哈希方式，直接插入可能无法登录
-- 建议使用方法2（通过 Dashboard）或方法3（使用 Admin API）

-- 方法2：通过 Supabase Dashboard 创建（推荐）
-- 1. 登录 Supabase Dashboard
-- 2. 选择 GIFT 项目
-- 3. 进入 Authentication → Users
-- 4. 点击 "Create new user"
-- 5. 输入邮箱：888888@126.com
-- 6. 输入密码：123456
-- 7. 点击 "Create user"

-- 方法3：使用 Supabase Admin API（需要 Service Role Key）
-- 可以使用 curl 或 Postman 调用：
-- POST https://zvzkugthxbgeeeqarohd.supabase.co/auth/v1/admin/users
-- Headers:
--   Authorization: Bearer <SERVICE_ROLE_KEY>
--   apikey: <SERVICE_ROLE_KEY>
--   Content-Type: application/json
-- Body:
-- {
--   "email": "888888@126.com",
--   "password": "123456",
--   "email_confirm": true
-- }

-- 如果必须使用 SQL，可以尝试以下方式（不保证能正常登录）：
-- 注意：这需要 Supabase 的内部密码哈希函数，可能无法正常工作

-- 生成 UUID
DO $$
DECLARE
  new_user_id UUID;
BEGIN
  -- 生成新的用户 ID
  new_user_id := gen_random_uuid();
  
  -- 插入到 auth.users（需要正确的密码哈希）
  -- 注意：Supabase 使用特定的密码哈希方式，直接插入可能无法登录
  -- 建议使用 Dashboard 或 Admin API
  
  -- 这里只是示例，实际执行可能失败
  INSERT INTO auth.users (
    instance_id,
    id,
    aud,
    role,
    email,
    encrypted_password,
    email_confirmed_at,
    created_at,
    updated_at,
    confirmed_at,
    recovery_sent_at,
    last_sign_in_at,
    raw_app_meta_data,
    raw_user_meta_data,
    is_super_admin,
    confirmation_token,
    email_change,
    email_change_token_new,
    recovery_token
  ) VALUES (
    '00000000-0000-0000-0000-000000000000',
    new_user_id,
    'authenticated',
    'authenticated',
    '888888@126.com',
    crypt('123456', gen_salt('bf', 10)),  -- 使用 bcrypt 哈希
    now(),
    now(),
    now(),
    now(),
    NULL,
    NULL,
    '{"provider":"email","providers":["email"]}',
    '{}',
    false,
    '',
    '',
    '',
    ''
  ) ON CONFLICT (email) DO NOTHING;
  
  -- 创建对应的 profiles 记录
  INSERT INTO public.profiles (id, role, created_at, updated_at)
  VALUES (new_user_id, 'user', now(), now())
  ON CONFLICT (id) DO NOTHING;
  
  RAISE NOTICE '用户创建完成，ID: %', new_user_id;
END $$;
