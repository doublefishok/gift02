# 创建用户账号：888888@126.com / 123456
# 使用 Supabase Admin API
#
# 使用前请先配置 Service Role Key：
# 1. 登录 Supabase Dashboard: https://supabase.com/dashboard
# 2. 选择 GIFT 项目 (zvzkugthxbgeeeqarohd)
# 3. 进入 Settings → API
# 4. 找到 "service_role" key（secret 开头）
# 5. 复制并替换下面的 $serviceRoleKey 值

$supabaseUrl = "https://zvzkugthxbgeeeqarohd.supabase.co"

# 从 config.service.js 读取 Service Role Key
# 注意：这里直接使用配置的 key
$serviceRoleKey = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Inp2emt1Z3RoeGJnZWVlcWFyb2hkIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc2ODk3MjM1MiwiZXhwIjoyMDg0NTQ4MzUyfQ.5FiJPMMao_FFudLaswPmLkxqDKxMZgOXJdUtEOBz30EE"

$headers = @{
    "apikey" = $serviceRoleKey
    "Authorization" = "Bearer $serviceRoleKey"
    "Content-Type" = "application/json"
}

$body = @{
    email = "888888@126.com"
    password = "123456"
    email_confirm = $true
} | ConvertTo-Json

try {
    $response = Invoke-RestMethod -Uri "$supabaseUrl/auth/v1/admin/users" -Method Post -Headers $headers -Body $body
    Write-Host "用户创建成功！" -ForegroundColor Green
    Write-Host "用户ID: $($response.id)" -ForegroundColor Green
    Write-Host "邮箱: $($response.email)" -ForegroundColor Green
} catch {
    Write-Host "创建用户失败: $($_.Exception.Message)" -ForegroundColor Red
    Write-Host "响应: $($_.Exception.Response)" -ForegroundColor Red
}
