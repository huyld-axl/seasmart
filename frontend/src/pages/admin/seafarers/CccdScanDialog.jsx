import { useEffect, useState } from 'react'
import { Button, Modal } from 'antd'
import { CheckCircleFilled, CloseOutlined } from '@ant-design/icons'
import { UploadIcon } from '../../../components/ds/TransferIcons'
import { joinCardSides } from './cccdImage'
import './SeafarerProfile.css'

// Quét CCCD: chọn lần lượt ảnh mặt trước rồi mặt sau, ghép thành một ảnh (trước ở trên, sau ở dưới) để AI đọc một lần.
// Mặt sau có ngày cấp, nơi cấp, và nơi cư trú của thẻ căn cước mẫu mới. Tệp PDF thường đã có cả hai mặt nên đọc luôn.
const SIDES = [
  { key: 'front', title: 'Mặt trước', hint: 'Mặt có ảnh chân dung, số CCCD và họ tên.' },
  { key: 'back', title: 'Mặt sau', hint: 'Mặt có ngày cấp, nơi cấp (có thể có mã QR hoặc dòng chữ MRZ).' },
]

function SidePicked({ file, onRemove }) {
  const [url, setUrl] = useState(null)
  useEffect(() => {
    const reader = new FileReader()
    reader.onload = () => setUrl(reader.result)
    reader.readAsDataURL(file)
    return () => reader.abort()
  }, [file])
  return (
    <div className="crew-pick">
      {url ? <img src={url} alt="" /> : null}
      <div className="crew-pick__body">
        <p className="crew-pick__name" title={file.name}>{file.name}</p>
        <p className="crew-pick__meta">{(file.size / 1024 / 1024).toFixed(1)} MB</p>
      </div>
      <Button type="text" size="small" icon={<CloseOutlined />} aria-label="Chọn lại ảnh" onClick={onRemove} />
    </div>
  )
}

// Thân hộp: trạng thái sống trong đây nên mỗi lần mở hộp lại bắt đầu từ mặt trước (Modal huỷ thân khi đóng).
function CccdSteps({ onDone }) {
  const [front, setFront] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const finish = async (frontFile, backFile) => {
    if (!backFile) return onDone(frontFile)
    setBusy(true)
    setError('')
    try {
      onDone(await joinCardSides(frontFile, backFile))
    } catch {
      setError('Không mở được ảnh này. Chọn ảnh JPG hoặc PNG khác.')
      setBusy(false)
    }
  }

  const pick = (side) => (e) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setError('')
    if (side === 'front') {
      // PDF: bản scan thường đã có cả hai mặt (hai trang), đọc luôn không hỏi mặt sau.
      if (file.type === 'application/pdf' || /\.pdf$/i.test(file.name)) return onDone(file)
      setFront(file)
    } else {
      finish(front, file)
    }
  }

  const step = front ? 1 : 0
  return (
    <>
      <p style={{ marginTop: 0, color: 'var(--muted)' }}>Chụp hoặc chọn lần lượt hai mặt thẻ. AI đọc cả hai mặt rồi điền vào form.</p>
      <ol className="cccd-steps">
        {SIDES.map((side, i) => (
          <li key={side.key} className={`cccd-steps__item${i === step ? ' is-current' : ''}`}>
            <p className="cccd-steps__title">
              {i < step ? <CheckCircleFilled className="cccd-steps__done" aria-hidden /> : <span className="cccd-steps__no">{i + 1}</span>}
              {side.title}
            </p>
            {i < step ? (
              <SidePicked file={front} onRemove={() => setFront(null)} />
            ) : i === step ? (
              <label className="ds-drop" style={{ width: '100%' }}>
                <input
                  type="file"
                  accept={side.key === 'front' ? '.jpg,.jpeg,.png,.pdf' : '.jpg,.jpeg,.png'}
                  className="ds-sr-only"
                  disabled={busy}
                  onChange={pick(side.key)}
                />
                <span className="ds-drop__title">Chọn ảnh {side.title.toLowerCase()}</span>
                <span className="ds-drop__hint">{side.hint}{side.key === 'front' ? ' Tệp PDF có sẵn cả hai mặt thì chọn một lần là xong.' : ''}</span>
                <span className="ds-drop__button"><UploadIcon aria-hidden />{busy ? 'Đang ghép ảnh…' : 'Chụp / chọn ảnh'}</span>
              </label>
            ) : null}
          </li>
        ))}
      </ol>
      {error ? <p role="alert" style={{ color: 'var(--error-text)', margin: '8px 0 0' }}>{error}</p> : null}
      {front ? (
        <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 16 }}>
          <Button disabled={busy} onClick={() => finish(front, null)}>Bỏ qua, chỉ đọc mặt trước</Button>
        </div>
      ) : null}
    </>
  )
}

// open: hiện hộp; onCancel: đóng; onDone(file): tệp gửi đi đọc (ảnh ghép hai mặt, một mặt, hoặc PDF).
export default function CccdScanDialog({ open, onCancel, onDone }) {
  return (
    <Modal title="Quét CCCD" open={open} onCancel={onCancel} footer={null} width={480} destroyOnHidden>
      <CccdSteps onDone={onDone} />
    </Modal>
  )
}
