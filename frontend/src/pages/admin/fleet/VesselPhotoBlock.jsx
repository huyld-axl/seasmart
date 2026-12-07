import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { App, Button } from 'antd'
import { vesselApi, vesselPhotoApi } from '../../../api/fleetApi'
import useToast from '../../../components/ds/useToast'
import { useCan } from '../../../hooks/usePermission'
import SourcePhoto from './SourcePhoto'
import { photoSourceLabel } from './fleetView'

// Nút lưu ảnh của nguồn làm ảnh tàu: máy chủ tải ảnh về kho tệp của Catoro.
function UsePhotoButton({ vessel }) {
  const toast = useToast()
  const { modal } = App.useApp()
  const queryClient = useQueryClient()
  const [saving, setSaving] = useState(false)
  async function save() {
    setSaving(true)
    try {
      await vesselPhotoApi.fromSource(vessel.id)
      await queryClient.invalidateQueries({ queryKey: ['fleet', 'vessels'] })
      toast.success(`Đã lưu ảnh tàu ${vessel.vessel_name}`)
    } catch (error) {
      toast.error('Không lưu được ảnh tàu', { description: error?.response?.data?.error || error?.response?.data?.message || 'Thử lại sau ít phút.' })
    } finally {
      setSaving(false)
    }
  }
  const use = () => (vessel.has_photo
    ? modal.confirm({ title: 'Thay ảnh tàu hiện có?', content: 'Ảnh đang dùng sẽ được thay bằng ảnh của VesselFinder. Ảnh cũ được giữ trong thùng rác 180 ngày rồi mới xoá hẳn.', okText: 'Thay ảnh', cancelText: 'Huỷ', onOk: save })
    : save())
  return <Button size="small" loading={saving} onClick={use} className="fl-photo__use">{vessel.has_photo ? 'Thay bằng ảnh VesselFinder' : 'Lưu làm ảnh tàu'}</Button>
}

// Khối Ảnh tàu của trang chi tiết. Ảnh là trường của tàu, ghi rõ nguồn.
// Tàu chưa có ảnh mà lần tra IMO gần nhất có ảnh: xem trước ảnh đó, lưu được bằng một nút.
export default function VesselPhotoBlock({ vessel, photo }) {
  const can = useCan()
  const source = useQuery({ queryKey: ['fleet', 'vessels', 'source', String(vessel.id)], queryFn: () => vesselApi.source(vessel.id), enabled: !!vessel.imo_number })
  const sourcePhoto = source.data?.found ? source.data.photo : null
  const canSave = can('vessel.update') && sourcePhoto
  if (vessel.has_photo) {
    return (
      <figure className="fl-photo">
        {photo ? <img src={photo} alt={`Ảnh tàu ${vessel.vessel_name}`} /> : <p className="fl-note">Đang tải ảnh…</p>}
        <figcaption>
          {photoSourceLabel(vessel.photo_source)}
          {canSave && vessel.photo_source !== 'vesselfinder' ? <UsePhotoButton vessel={vessel} /> : null}
        </figcaption>
      </figure>
    )
  }
  if (!sourcePhoto) return <p className="sf-ro__empty">Chưa có ảnh</p>
  return <SourcePhoto photo={sourcePhoto} name={vessel.vessel_name} note="chưa lưu vào tàu" action={canSave ? <UsePhotoButton vessel={vessel} /> : null} />
}
