// Danh mục loại tàu, quốc gia và cảng, dùng để đổi chữ của nguồn ngoài thành id của Catoro.
async function loadRefs(db) {
  const [types] = await db.query('SELECT id, code, name_en, name_vi FROM vessel_type')
  const [countries] = await db.query('SELECT id, code, name_en, name_vi FROM country')
  const [ports] = await db.query('SELECT id, name, country_id FROM port')
  return { types, countries, ports }
}

module.exports = { loadRefs }
