// Ghép ảnh hai mặt CCCD thành một ảnh JPEG: mặt trước ở trên, mặt sau ở dưới, cùng chiều rộng.
// Một ảnh thì máy chủ đọc một lần và lưu được một tệp vào tab Giấy tờ.

const MAX_WIDTH = 1600
const GAP = 24

// Kích thước ảnh ghép: [{ width, height }] hai mặt → { width, gap, sides: [{ y, width, height }], height }.
export function cardLayout(sizes, maxWidth = MAX_WIDTH) {
  const width = Math.min(maxWidth, Math.max(...sizes.map((s) => s.width)))
  let y = 0
  const sides = sizes.map((s, i) => {
    const height = Math.round((s.height * width) / s.width)
    const box = { y: y + (i ? GAP : 0), width, height }
    y = box.y + height
    return box
  })
  return { width, height: y, sides }
}

function loadImage(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const img = new Image()
    // Trình duyệt tự xoay theo EXIF khi vẽ lên canvas (ảnh chụp điện thoại).
    img.onload = () => {
      URL.revokeObjectURL(url)
      resolve(img)
    }
    img.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error('Không mở được ảnh'))
    }
    img.src = url
  })
}

export async function joinCardSides(front, back) {
  const images = await Promise.all([loadImage(front), loadImage(back)])
  const layout = cardLayout(images.map((img) => ({ width: img.naturalWidth, height: img.naturalHeight })))
  const canvas = document.createElement('canvas')
  canvas.width = layout.width
  canvas.height = layout.height
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  images.forEach((img, i) => ctx.drawImage(img, 0, layout.sides[i].y, layout.width, layout.sides[i].height))
  const blob = await new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Không ghép được ảnh'))), 'image/jpeg', 0.9))
  const base = String(front.name || 'cccd').replace(/\.[^.]+$/, '')
  return new File([blob], `${base}-hai-mat.jpg`, { type: 'image/jpeg' })
}
