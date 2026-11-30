// Lỗi đầu tiên của một dòng tàu sở hữu trong form Đối tác, null khi hợp lệ.
export function ownershipProblem(v) {
  if (!v.id) return 'Chọn tàu.'
  if (v.locked && !v.vessel_name?.trim()) return 'Nhập tên tàu.'
  if (!v.started_at) return 'Chọn ngày bắt đầu sở hữu.'
  if (v.is_current === false && (!v.ended_at || v.ended_at.slice(0, 10) < v.started_at.slice(0, 10))) return 'Ngày kết thúc phải từ ngày bắt đầu trở đi.'
  return null
}
