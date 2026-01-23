#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
创建用户账号：888888@126.com / 123456
使用 Supabase Admin API
"""

import requests
import json

# Supabase 配置
SUPABASE_URL = "https://zvzkugthxbgeeeqarohd.supabase.co"
SERVICE_ROLE_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Inp2emt1Z3RoeGJnZWVlcWFyb2hkIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc2ODk3MjM1MiwiZXhwIjoyMDg0NTQ4MzUyfQ.5FiJPMMao_FFudLaswPmLkxqDKxMZgOXJdUtEOBz30EE"

def create_user():
    """创建用户账号"""
    url = f"{SUPABASE_URL}/auth/v1/admin/users"
    
    headers = {
        "apikey": SERVICE_ROLE_KEY,
        "Authorization": f"Bearer {SERVICE_ROLE_KEY}",
        "Content-Type": "application/json"
    }
    
    data = {
        "email": "888888@126.com",
        "password": "123456",
        "email_confirm": True  # 自动确认邮箱，无需验证
    }
    
    try:
        print("正在创建用户...")
        response = requests.post(url, headers=headers, json=data)
        
        if response.status_code == 200:
            user_data = response.json()
            print("✅ 用户创建成功！")
            print(f"用户ID: {user_data.get('id')}")
            print(f"邮箱: {user_data.get('email')}")
            print(f"创建时间: {user_data.get('created_at')}")
            return True
        else:
            print(f"❌ 创建用户失败: {response.status_code}")
            print(f"错误信息: {response.text}")
            return False
            
    except Exception as e:
        print(f"❌ 发生错误: {str(e)}")
        return False

if __name__ == "__main__":
    create_user()
