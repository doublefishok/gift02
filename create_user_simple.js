// 创建用户账号：888888@126.com / 123456
// 使用 Node.js 和 Supabase Admin API

// 使用方法：
// 1. 安装依赖：npm install @supabase/supabase-js
// 2. 配置 Service Role Key（见下方）
// 3. 运行：node create_user_simple.js

import { createClient } from '@supabase/supabase-js';

import { SERVICE_ROLE_KEY } from './config.service.js';

const SUPABASE_URL = 'https://zvzkugthxbgeeeqarohd.supabase.co';

// 检查是否已配置 Service Role Key
if (!SERVICE_ROLE_KEY || SERVICE_ROLE_KEY.includes('YOUR_')) {
  console.error('❌ 错误：请先在 config.service.js 中配置 Service Role Key！');
  process.exit(1);
}

// 使用 Service Role Key 创建 Supabase 客户端（具有管理员权限）
const supabase = createClient(SUPABASE_URL, SERVICE_ROLE_KEY, {
  auth: {
    autoRefreshToken: false,
    persistSession: false
  }
});

async function createUser() {
  try {
    console.log('正在创建用户...');
    
    // 使用 Admin API 创建用户
    const { data, error } = await supabase.auth.admin.createUser({
      email: '888888@126.com',
      password: '123456',
      email_confirm: true, // 自动确认邮箱，无需验证
    });

    if (error) {
      console.error('❌ 创建用户失败:', error.message);
      return;
    }

    console.log('✅ 用户创建成功！');
    console.log('用户ID:', data.user.id);
    console.log('邮箱:', data.user.email);
    console.log('创建时间:', data.user.created_at);
    
    // 检查并创建 profiles 记录
    const { error: profileError } = await supabase
      .from('profiles')
      .upsert({
        id: data.user.id,
        role: 'user',
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      }, {
        onConflict: 'id'
      });

    if (profileError) {
      console.warn('⚠️ 创建 profiles 记录时出错:', profileError.message);
    } else {
      console.log('✅ Profiles 记录已创建/更新');
    }

  } catch (err) {
    console.error('❌ 发生错误:', err.message);
  }
}

createUser();
