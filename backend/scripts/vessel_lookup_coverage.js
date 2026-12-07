// Quét mọi bản tra IMO đã lưu (bảng vessel_lookup) và báo trường nào của nguồn có dữ liệu mà Catoro chưa đọc.
// Chỉ đọc, không sửa dữ liệu. Chạy trong thư mục backend (cùng .env với backend đang chạy):
//   node scripts/vessel_lookup_coverage.js            báo cáo dạng chữ
//   node scripts/vessel_lookup_coverage.js --json     báo cáo dạng JSON (để lưu hoặc gửi đi)
// Phân nhóm trường lấy từ src/services/vessel_lookup/coverage.js.
const db = require('../src/config/db')
const { fieldsOf, hasData } = require('../src/services/vessel_lookup/coverage')

const STATUS_LABEL = {
  unknown: 'Chưa biết (trường mới, Catoro chưa đọc)',
  pending: 'Đã biết tên, chưa đọc (chờ xem dạng dữ liệu)',
  mapped: 'Đã vào cột của tàu',
  shown: 'Hiện ở thẻ Thông tin nguồn ngoài',
  ignored: 'Cố ý bỏ',
}
const sample = (value) => {
  const out = typeof value === 'string' ? value : JSON.stringify(value)
  return out.length > 300 ? `${out.slice(0, 300)}…` : out
}

async function main() {
  const asJson = process.argv.includes('--json')
  const [rows] = await db.query(`SELECT imo_number, provider, raw, to_char(fetched_at, 'YYYY-MM-DD') AS fetched
    FROM vessel_lookup WHERE status = 'FOUND' AND raw IS NOT NULL ORDER BY fetched_at`)
  const fields = new Map()
  const sources = {}
  const registerKeys = new Map()
  for (const row of rows) {
    const raw = row.raw || {}
    for (const field of fieldsOf(raw)) {
      const entry = fields.get(field.path) || { path: field.path, status: field.status, seen: 0, filled: 0, samples: [] }
      entry.seen += 1
      if (field.filled) {
        entry.filled += 1
        if (entry.samples.length < 3) entry.samples.push({ imo: row.imo_number, value: sample(field.value) })
      }
      fields.set(field.path, entry)
    }
    // Nguồn con nào trả được dữ liệu ở lần tra này.
    for (const [name, ok] of Object.entries(raw.metadata?._sources || {})) {
      const key = `${name}=${ok}`
      sources[key] = (sources[key] || 0) + 1
    }
    // Tên các dòng hồ sơ đăng kiểm theo tổ chức đăng kiểm (mỗi tổ chức ghi một kiểu).
    const register = raw.metadata?.shipinfo?.reg_parsed
    if (hasData(register)) {
      const society = raw.class_society || 'Không rõ'
      const keys = registerKeys.get(society) || new Set()
      Object.keys(register).forEach((key) => keys.add(key.split('::')[0]))
      registerKeys.set(society, keys)
    }
  }

  const list = [...fields.values()].sort((a, b) => a.path.localeCompare(b.path))
  const report = {
    lookups: rows.length,
    from: rows[0]?.fetched || null,
    to: rows[rows.length - 1]?.fetched || null,
    attention: list.filter((field) => field.filled && ['unknown', 'pending'].includes(field.status)),
    neverFilled: list.filter((field) => !field.filled).map((field) => `${field.path} (${field.status})`),
    sources,
    registerSections: Object.fromEntries([...registerKeys].map(([society, keys]) => [society, [...keys].sort()])),
    fields: list.map((field) => ({ path: field.path, status: field.status, seen: field.seen, filled: field.filled })),
  }

  if (asJson) {
    process.stdout.write(`${JSON.stringify(report, null, 2)}\n`)
    return
  }
  const out = []
  out.push(`Đã quét ${report.lookups} lần tra có kết quả (${report.from || '—'} đến ${report.to || '—'}).`, '')
  out.push('== CẦN XEM: trường có dữ liệu mà Catoro chưa đọc ==')
  if (!report.attention.length) out.push('Không có. Mọi trường có dữ liệu đều đã được đọc.')
  for (const field of report.attention) {
    out.push(`- ${field.path}: có dữ liệu ở ${field.filled}/${field.seen} lần tra. ${STATUS_LABEL[field.status]}`)
    for (const item of field.samples) out.push(`    IMO ${item.imo}: ${item.value}`)
  }
  out.push('', '== Nguồn con trả được dữ liệu (số lần tra) ==')
  for (const [key, count] of Object.entries(sources).sort()) out.push(`- ${key}: ${count}`)
  out.push('', '== Các mục của hồ sơ đăng kiểm theo tổ chức đăng kiểm ==')
  if (!registerKeys.size) out.push('Chưa lần tra nào có hồ sơ đăng kiểm.')
  for (const [society, sections] of Object.entries(report.registerSections)) out.push(`- ${society}: ${sections.join(' | ')}`)
  out.push('', '== Trường chưa từng có dữ liệu ==', report.neverFilled.join(', ') || 'Không có.')
  out.push('', '== Tất cả trường: có dữ liệu / số lần xuất hiện ==')
  for (const field of list) out.push(`- ${field.path}: ${field.filled}/${field.seen} · ${STATUS_LABEL[field.status]}`)
  process.stdout.write(`${out.join('\n')}\n`)
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    process.stderr.write(`Không quét được: ${error.message}\n`)
    process.exit(1)
  })
