import { useState } from 'react'

// Ảnh của nguồn (xem thẳng từ link). `action`: nút "Dùng làm ảnh tàu" (chỉ ở trang chi tiết).
export default function SourcePhoto({ photo, name, action = null }) {
  const [broken, setBroken] = useState(false)
  if (!photo) return <p className="sf-ro__empty">Chưa có ảnh</p>
  return (
    <figure className="fl-photo">
      {broken ? <p className="fl-note">Không xem được ảnh từ VesselFinder (máy đang không có mạng hoặc ảnh đã bị gỡ).</p> : <img src={photo.url} alt={`Ảnh tàu ${name}`} loading="lazy" referrerPolicy="no-referrer" onError={() => setBroken(true)} />}
      <figcaption>
        Ảnh: VesselFinder{photo.author ? ` · ${photo.author}` : ''}
        {action}
      </figcaption>
    </figure>
  )
}
