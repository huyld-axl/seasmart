import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { App, Button, Skeleton } from 'antd'
import { InfoCircleOutlined } from '@ant-design/icons'
import Banner from '../../../components/ds/Banner'
import { vesselApi, vesselPhotoApi } from '../../../api/fleetApi'
import useToast from '../../../components/ds/useToast'
import { useCan } from '../../../hooks/usePermission'
import { ReadLayout } from '../seafarers/ReadSections'
import SourcePhoto from './SourcePhoto'
import { sourceSections, sourceTime } from './sourceView'

// Thẻ "Thông tin nguồn ngoài" của trang chi tiết tàu: chỉ đọc, lấy từ lần tra IMO gần nhất (Lấy thông minh).
// Các mục ở đây là danh sách hoặc đổi theo thời gian nên không chép vào thông tin tàu; tra lại là có bản mới.
// Luôn hiện đủ khối và trường (kể cả tàu chưa có IMO hoặc chưa tra): ô trống ghi "Chưa có".

// Nút "Dùng làm ảnh tàu": máy chủ tải ảnh của nguồn về kho tệp của Catoro và đặt làm ảnh tàu.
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
    ? modal.confirm({ title: 'Thay ảnh tàu hiện có?', content: 'Ảnh đang dùng sẽ được thay bằng ảnh này. Ảnh cũ được giữ trong thùng rác 180 ngày rồi mới xoá hẳn.', okText: 'Thay ảnh', cancelText: 'Huỷ', onOk: save })
    : save())
  return <Button size="small" loading={saving} onClick={use} className="fl-photo__use">{vessel.has_photo ? 'Thay ảnh tàu bằng ảnh này' : 'Dùng làm ảnh tàu'}</Button>
}

export default function VesselSourceTab({ vessel }) {
  const can = useCan()
  const navigate = useNavigate()
  const source = useQuery({ queryKey: ['fleet', 'vessels', 'source', String(vessel.id)], queryFn: () => vesselApi.source(vessel.id), enabled: !!vessel.imo_number })

  if (vessel.imo_number && source.isLoading) return <div className="crew-panel crew-panel__body"><Skeleton active paragraph={{ rows: 6 }} /></div>
  const data = source.data?.found ? source.data : null
  const editAction = can('vessel.update') ? <Button onClick={() => navigate(`/vessels/${vessel.id}/edit`)}>Sửa thông tin</Button> : null
  const addSister = can('vessel.create')
    ? (item) => navigate('/vessels/new', { state: { prefill: { vessel_name: item.name, imo_number: item.imo, mmsi: item.mmsi }, unmatched: {}, smart: null, origin: `danh sách tàu chị em của ${vessel.vessel_name}` } })
    : null
  const sections = sourceSections(data, {
    photo: <SourcePhoto photo={data?.photo} name={vessel.vessel_name} action={data?.photo && can('vessel.update') ? <UsePhotoButton vessel={vessel} /> : null} />,
    onAddSister: addSister,
  })

  const banner = !vessel.imo_number
    ? <Banner tone="warning" title="Tàu chưa có số IMO" description="Các mục dưới đây tra theo số IMO. Vào Sửa thông tin, nhập Số IMO rồi bấm Lấy thông minh." action={editAction} />
    : source.isError
      ? <Banner tone="warning" title="Không tải được thông tin nguồn ngoài" description="Mất kết nối tới máy chủ." action={<Button onClick={() => source.refetch()}>Thử lại</Button>} />
      : !data
        ? <Banner tone="warning" title={`Chưa tra IMO ${vessel.imo_number}`} description="Vào Sửa thông tin, bấm Lấy thông minh cạnh ô Số IMO. Thông tin lấy về sẽ hiện ở đây." action={editAction} />
        : <Banner tone="neutral" icon={InfoCircleOutlined} title={`Lấy từ nguồn ngoài lúc ${sourceTime(data.fetched_at)}`} description="Chỉ để xem, không ghi vào thông tin tàu. Muốn có bản mới: Sửa thông tin, bấm Lấy thông minh." />

  return (
    <>
      {banner}
      <ReadLayout sections={sections} label="thông tin nguồn ngoài" />
    </>
  )
}
