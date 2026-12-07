import { useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { Button, Skeleton } from 'antd'
import { InfoCircleOutlined } from '@ant-design/icons'
import Banner from '../../../components/ds/Banner'
import { vesselApi } from '../../../api/fleetApi'
import { useCan } from '../../../hooks/usePermission'
import { ReadLayout } from '../seafarers/ReadSections'
import { sourceSections, sourceTime } from './sourceView'

// Thẻ "Thông tin nguồn ngoài" của trang chi tiết tàu: chỉ đọc, lấy từ lần tra IMO gần nhất (Lấy thông minh).
// Các mục ở đây là danh sách hoặc đổi theo thời gian nên không chép vào thông tin tàu; tra lại là có bản mới.
// Luôn hiện đủ khối và trường (kể cả tàu chưa có IMO hoặc chưa tra): ô trống ghi "Chưa có".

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
  // Ảnh tàu không nằm ở đây: là trường của tàu (khối Ảnh tàu ở Tổng quan), ghi rõ nguồn.
  const sections = sourceSections(data, { onAddSister: addSister })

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
