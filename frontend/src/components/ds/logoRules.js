export const LOGO_MAX_BYTES = 2 * 1024 * 1024
const LOGO_TYPES = ['image/jpeg', 'image/png']

// Trả về thông báo lỗi, hoặc '' nếu logo hợp lệ.
// Ảnh tàu: JPG, PNG hoặc WebP, tối đa 5 MB (khớp kiểm tra ở máy chủ).
export const PHOTO_MAX_BYTES = 5 * 1024 * 1024
export function photoProblem(file) {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) return 'Chỉ nhận ảnh tàu JPG, PNG hoặc WebP'
  if (file.size > PHOTO_MAX_BYTES) return 'Ảnh tàu lớn hơn 5 MB, chọn ảnh nhỏ hơn'
  return ''
}

export function logoProblem(file) {
  if (!LOGO_TYPES.includes(file.type)) return 'Chỉ nhận logo JPG hoặc PNG'
  if (file.size > LOGO_MAX_BYTES) return 'Logo lớn hơn 2 MB, chọn ảnh nhỏ hơn'
  return ''
}
