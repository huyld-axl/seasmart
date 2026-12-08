// Docker compose đọc cloud/.env ở chế độ raw (compose.yaml, `format: raw`) nên giữ nguyên dấu nháy và khoảng trắng / \r
// (tệp sửa trên Windows), còn dotenv trên máy dev thì bỏ. Gỡ ở đây để hai cách chạy nhận cùng một giá trị:
// khoá tra tàu VESSEL_API_ENC_KEY bị bọc nháy làm giải mã nguồn ngoài sai ("Không đọc được dữ liệu từ nguồn ngoài").
function unquote(raw) {
  if (typeof raw !== 'string') return raw
  const value = raw.trim()
  const quoted = value.length >= 2 && (value[0] === '"' || value[0] === '\'') && value.at(-1) === value[0]
  return quoted ? value.slice(1, -1) : value
}

// Sửa thẳng trong env (mặc định process.env) vì nhiều chỗ đọc process.env trực tiếp (routes/services.js).
function normalizeEnv(env = process.env) {
  for (const [name, value] of Object.entries(env)) {
    const clean = unquote(value)
    if (clean !== value) env[name] = clean
  }
  return env
}

module.exports = { unquote, normalizeEnv }
