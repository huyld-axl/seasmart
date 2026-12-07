import { useState } from 'react'

// Ảnh của nguồn (xem thẳng từ link, chưa lưu vào Catoro). `note`: ghi thêm sau nguồn. `action`: nút lưu làm ảnh tàu.
export default function SourcePhoto({ photo, name, note = null, action = null }) {
  const [broken, setBroken] = useState(false)
  if (!photo) return <p className="sf-ro__empty">Chưa có ảnh</p>
  return (
    <figure className="fl-photo">
      {broken ? <p className="fl-note">Không xem được ảnh từ VesselFinder (máy đang không có mạng hoặc ảnh đã bị gỡ).</p> : <img src={photo.url} alt={`Ảnh tàu ${name}`} loading="lazy" referrerPolicy="no-referrer" onError={() => setBroken(true)} />}
      <figcaption>
        Nguồn: VesselFinder{photo.author ? ` · ${photo.author}` : ''}{note ? ` (${note})` : ''}
        {action}
      </figcaption>
    </figure>
  )
}
