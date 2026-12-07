import { useRef, useState } from 'react'
import { Button } from 'antd'
import { DeleteOutlined } from '@ant-design/icons'
import { UploadIcon } from './TransferIcons'
import './ds.css'

// Ô ảnh (logo công ty, ảnh tàu): kéo thả hoặc bấm "Chọn …". `src` là ảnh đang hiện (đã có, vừa chọn hoặc ảnh nguồn ngoài sẽ lưu).
// Chỉ báo lên trang qua onPick / onRemove; việc tải lên làm khi lưu form.
// noun: chữ trong nhãn nút ("logo", "ảnh tàu"); wide: khung ngang cho ảnh chụp (ảnh tàu); caption: dòng nguồn ảnh; extra: nút thêm.
export default function LogoField({ src, error, onPick, onRemove, noun = 'logo', hint = 'JPG hoặc PNG, tối đa 2 MB. Nên dùng ảnh vuông hoặc nền trong.', accept = 'image/jpeg,image/png', wide = false, caption = null, extra = null }) {
  const inputRef = useRef(null)
  const [dragging, setDragging] = useState(false)
  const pick = (file) => file && onPick(file)
  const Noun = noun.charAt(0).toUpperCase() + noun.slice(1)
  return (
    <div
      className={`ds-logo${wide ? ' ds-logo--wide' : ''}${dragging ? ' is-dragging' : ''}`}
      onDragOver={(e) => {
        e.preventDefault()
        setDragging(true)
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => {
        e.preventDefault()
        setDragging(false)
        pick(e.dataTransfer.files?.[0])
      }}
    >
      <span className="ds-logo__frame">{src ? <img src={src} alt={Noun} referrerPolicy="no-referrer" /> : <span aria-hidden>{Noun}</span>}</span>
      <div className="ds-logo__text">
        <b>{src ? `Đã có ${noun}` : `Kéo ${noun} vào đây`}</b>
        {caption ? <span>{caption}</span> : null}
        <span>{hint}</span>
        {error ? <span className="ds-logo__error" role="alert">{error}</span> : null}
      </div>
      <div className="ds-logo__actions">
        {extra}
        {src ? <Button icon={<DeleteOutlined />} onClick={onRemove}>Gỡ {noun}</Button> : null}
        <Button icon={<UploadIcon />} onClick={() => inputRef.current?.click()}>{src ? `Đổi ${noun}` : `Chọn ${noun}`}</Button>
      </div>
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        className="ds-sr-only"
        onChange={(e) => {
          pick(e.target.files?.[0])
          e.target.value = ''
        }}
      />
    </div>
  )
}
