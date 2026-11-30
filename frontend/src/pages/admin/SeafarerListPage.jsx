import PersonName from '../../components/ds/PersonName'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { App, Button, Dropdown, Input, Skeleton, Table } from 'antd'
import { EllipsisOutlined, FolderOpenOutlined, MoreOutlined, PlusOutlined, SearchOutlined } from '@ant-design/icons'
import ExportFolderModal from '../../components/common/ExportFolderModal'
import { isDesktop } from '../../lib/desktop'
import { DownloadIcon, UploadIcon } from '../../components/ds/TransferIcons'
import { seafarerApi } from '../../api'
import api from '../../api/client'
import { EmptyState, StatusTabs } from '../../components/ds/Controls'
import { CREW_TABS, seafarerAlert, vesselNow } from './seafarers/crewView'
import ListCard, { ListCardList } from '../../components/ds/ListCard'
import StatusBadge from '../../components/ds/StatusBadge'
import CrewThumb from './seafarers/CrewThumb'
import { CrewFilterFields, CrewFilterButton } from './seafarers/CrewFilters'
import { PicName } from '../../components/common/PersonInCharge'
import ListFilters from '../../components/ds/ListFilters'
import Fab from '../../components/ds/Fab'
import { EMPTY_FILTERS, filterCount, filterParams } from './seafarers/crewFilterState'
import './seafarers/SeafarerListPage.css'
import RowActions from '../../components/ds/RowActions'
import { actionColumn } from '../../components/ds/actionColumn'
import useListSticky from '../../components/ds/useListSticky'
import useListScrollReset from '../../components/ds/useListScrollReset'
import ListFooter from '../../components/ds/ListFooter'
import { useCan } from '../../hooks/usePermission'
import useToast from '../../components/ds/useToast'
import useViewport from '../../hooks/useViewport'
import useCrewListState from './seafarers/useCrewListState'

const GENDER_LABELS = { M: 'Nam', F: 'Nữ', O: 'Khác' }

function Person({ row }) {
  return (
    <span className="crew-person">
      <CrewThumb id={row.id} hasPhoto={row.has_photo} version={row.photo_updated_at} />
      <span className="ds-cell2">
        <span className="ds-cell2__main"><PersonName>{row.full_name}</PersonName></span>
        <span className="ds-cell2__sub">{row.rank_name || 'Chưa có chức danh'}</span>
        {row.pending_review_count > 0 && (
          <span className="crew-pending">
            <EllipsisOutlined aria-hidden />
            {row.pending_review_count} giấy tờ chờ duyệt
          </span>
        )}
      </span>
    </span>
  )
}

export default function SeafarerListPage() {
  const navigate = useNavigate()
  const can = useCan()
  const toast = useToast()
  const isMobile = useViewport().isCompact
  const { state: { tab, search, sort, filters, filtersOpen, page, pageSize }, setField } = useCrewListState()
  const setTab = setField('tab')
  const setSearch = setField('search')
  const setSort = setField('sort')
  const setFilters = setField('filters')
  const setFiltersOpen = setField('filtersOpen')
  const setPage = setField('page')
  const setPageSize = setField('pageSize')
  const tableScroll = useListSticky()
  const [exporting, setExporting] = useState(false)
  const [folderOpen, setFolderOpen] = useState(false)

  const query = { tab: tab === 'all' ? '' : tab, search: search.trim(), page, limit: pageSize, sort: sort === 'newest' ? '' : sort, ...filterParams(filters) }
  const { data, isLoading, isError, isFetching, refetch } = useQuery({
    queryKey: ['seafarers', query],
    queryFn: () => seafarerApi.list(query).then((res) => res.data),
    placeholderData: (previous) => previous,
  })

  const { listRef, scrollToListStart } = useListScrollReset(isMobile, isFetching)
  const rows = data?.data || []
  const counts = data?.counts
  const tabs = CREW_TABS.map((item) => ({ ...item, count: counts ? counts[item.value] : null }))
  const open = (row) => navigate(`/seafarers/${row.id}`)

  async function handleExport() {
    setExporting(true)
    try {
      const params = new URLSearchParams()
      if (search.trim()) params.set('search', search.trim())
      const res = await api.get(`/seafarers/export?${params}`, { responseType: 'blob' })
      const url = URL.createObjectURL(res.data)
      const link = document.createElement('a')
      link.href = url
      link.download = `thuyen-vien-${new Date().toISOString().slice(0, 10)}.xlsx`
      link.click()
      URL.revokeObjectURL(url)
    } catch {
      toast.error('Không xuất được file Excel', { description: 'Thử lại sau ít phút.' })
    } finally {
      setExporting(false)
    }
  }

  const moreMenu = {
    items: [
      ...(can('seafarer.import') ? [{ key: 'import', icon: <UploadIcon />, label: 'Nhập từ Excel' }] : []),
      { key: 'export', icon: <DownloadIcon />, label: exporting ? 'Đang xuất…' : 'Xuất ra Excel', disabled: exporting },
      ...(isDesktop() && can('seafarer.export_bulk') ? [{ key: 'folder', icon: <FolderOpenOutlined />, label: 'Xuất hồ sơ ra thư mục…' }] : []),
    ],
    onClick: ({ key }) => (key === 'import' ? navigate('/seafarers/import') : key === 'folder' ? setFolderOpen(true) : handleExport()),
  }

  const columns = [
    {
      title: 'Thuyền viên',
      key: 'person',
      sorter: true,
      sortOrder: sort === 'name_asc' ? 'ascend' : sort === 'name_desc' ? 'descend' : null,
      sortDirections: ['ascend', 'descend', 'ascend'],
      render: (_, row) => <Person row={row} />,
    },
    { title: 'Giới tính', key: 'gender', width: 100, responsive: ['lg'], render: (_, row) => GENDER_LABELS[row.gender] || '—' },
    { title: 'Nơi sinh', dataIndex: 'place_of_birth', responsive: ['lg'], render: (value) => value || '—' },
    { title: 'Hộ chiếu', dataIndex: 'passport_number', width: 130, responsive: ['lg'], render: (value) => (value ? <span className="ds-mono">{value}</span> : '—') },
    { title: 'Tình trạng', key: 'where', render: (_, row) => <StatusBadge group="crew" value={row.status} /> },
    { title: 'Phụ trách', key: 'pic', responsive: ['lg'], render: (_, row) => <PicName pic={row.pic} /> },
    {
      title: 'Tàu đang sign on',
      key: 'vessel',
      render: (_, row) => {
        const now = vesselNow(row)
        return now ? (
          <span className="ds-cell2">
            <span className="ds-cell2__main crew-nowrap">
              {now.vesselId && can('vessel.view') ? <Link to={`/vessels/${now.vesselId}`} onClick={(event) => event.stopPropagation()}>{now.vessel}</Link> : now.vessel}
            </span>
            {now.until ? <span className="ds-cell2__sub">{now.until}</span> : null}
          </span>
        ) : '—'
      },
    },
    actionColumn((row) => <RowActions name={row.full_name} onView={() => open(row)} onEdit={can('seafarer.update') ? () => navigate(`/seafarers/${row.id}/edit`) : undefined} />),
  ]

  const keyword = search.trim()
  let body
  if (isError) {
    body = <EmptyState isError title="Không tải được danh sách thuyền viên" description="Mất kết nối tới máy chủ." action={<Button onClick={() => refetch()}>Thử lại</Button>} />
  } else if (isLoading) {
    body = <div className="crew-loading"><Skeleton active title={false} paragraph={{ rows: 6 }} /></div>
  } else if (!rows.length && filterCount(filters)) {
    body = <EmptyState title="Không có thuyền viên nào khớp bộ lọc" action={<Button onClick={() => setFilters(EMPTY_FILTERS)}>Xoá bộ lọc</Button>} />
  } else if (!rows.length && keyword) {
    body = <EmptyState title={`Không có thuyền viên nào khớp "${keyword}"`} action={<Button onClick={() => setSearch('')}>Xoá tìm kiếm</Button>} />
  } else if (!rows.length && tab !== 'all') {
    body = <EmptyState title="Không có thuyền viên nào trong mục này" action={<Button onClick={() => { setTab('all'); setPage(1); scrollToListStart() }}>Xem tất cả</Button>} />
  } else if (!rows.length) {
    body = <EmptyState title="Chưa có thuyền viên nào" description="Thêm thuyền viên đầu tiên, hoặc nhập cả danh sách từ Excel." action={can('seafarer.create') ? <Button type="primary" icon={<PlusOutlined />} onClick={() => navigate('/seafarers/new')}>Thêm thuyền viên</Button> : undefined} />
  } else if (isMobile) {
    body = (
      <ListCardList label="Thuyền viên">
        {rows.map((row) => {
          const onboard = vesselNow(row)
          return (
            <ListCard
              key={row.id}
              media={<CrewThumb id={row.id} hasPhoto={row.has_photo} version={row.photo_updated_at} />}
              title={<PersonName>{row.full_name}</PersonName>}
              sub={row.rank_name || 'Chưa có chức danh'}
              badge={<StatusBadge group="crew" value={row.status} />}
              fields={[
                { label: 'Tàu hiện tại', value: onboard?.vessel },
                { label: 'Hợp đồng', value: onboard?.until },
                { label: 'Phụ trách', value: row.pic?.name ?? 'Chưa giao' },
              ]}
              alert={seafarerAlert(row)}
              onOpen={() => open(row)}
              openLabel={`Mở hồ sơ ${row.full_name}`}
            />
          )
        })}
      </ListCardList>
    )
  } else {
    body = (
      <Table
        rowKey="id"
        className="crew-table"
        dataSource={rows}
        columns={columns}
        pagination={false}
        scroll={tableScroll}
        onChange={(_, __, sorter) => { setSort(sorter?.order === 'ascend' ? 'name_asc' : sorter?.order === 'descend' ? 'name_desc' : 'newest'); setPage(1) }}
        onRow={(row) => ({ onClick: () => open(row), onKeyDown: (event) => event.key === 'Enter' && open(row), tabIndex: 0 })}
      />
    )
  }

  const total = data?.total || 0
  return (
    <div className="ds-page">
      <div ref={listRef} className="ds-card ds-card--fixed">
        <div className="ds-toolbar crew-toolbar">
          <StatusTabs compact phone="chips" tabs={tabs} value={tab} onChange={(value) => { setTab(value); setPage(1); scrollToListStart() }} />
          <Input
            className="ds-toolbar__search"
            allowClear
            prefix={<SearchOutlined />}
            placeholder="Tìm tên, CCCD, số sổ"
            aria-label="Tìm thuyền viên"
            value={search}
            onChange={(event) => { setSearch(event.target.value); setPage(1) }}
          />
          <span className="ds-toolbar__end">
            <CrewFilterButton value={filters} open={filtersOpen} onToggle={() => setFiltersOpen((open) => !open)} />
            <Dropdown menu={moreMenu} trigger={['click']} placement="bottomRight">
              <Button icon={<MoreOutlined />} aria-label="Nhập, xuất Excel" />
            </Dropdown>
            {can('seafarer.create') ? (
              <Button className="ds-toolbar__add" type="primary" icon={<PlusOutlined />} onClick={() => navigate('/seafarers/new')}>
                Thêm thuyền viên
              </Button>
            ) : null}
          </span>
        </div>
        <ListFilters
          open={filtersOpen}
          onClose={() => setFiltersOpen(false)}
          count={filterCount(filters)}
          onClear={() => { setFilters(EMPTY_FILTERS); setPage(1) }}
          total={total}
          unit="thuyền viên"
          loading={isLoading}
        >
          <CrewFilterFields value={filters} onChange={(next) => { setFilters(next); setPage(1) }} />
        </ListFilters>
        {body}
        {rows.length > 0 && (
          <ListFooter total={total} page={page} pageSize={pageSize} unit="thuyền viên" onChange={(next, size) => { scrollToListStart(); setPage(next); setPageSize(size) }} />
        )}
      </div>
      {can('seafarer.create') ? <Fab label="Thêm thuyền viên" onClick={() => navigate('/seafarers/new')} /> : null}
      {folderOpen ? <ExportFolderModal open onClose={() => setFolderOpen(false)} pageIds={rows.map((r) => r.id)} /> : null}
    </div>
  )
}
