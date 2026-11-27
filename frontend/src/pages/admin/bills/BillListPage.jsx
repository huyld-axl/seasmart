import PersonName from '../../../components/ds/PersonName'
import useListSessionState from '../../../hooks/useListSessionState'
import { useLayoutEffect, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { App, Button, Input, Skeleton, Table } from 'antd'
import Tooltip from '../../../components/ds/Tooltip'
import Select from '../../../components/ds/SearchSelect'
import { CheckOutlined, SearchOutlined, SendOutlined } from '@ant-design/icons'
import { EmptyState, StatusTabs } from '../../../components/ds/Controls'
import StatusBadge from '../../../components/ds/StatusBadge'
import { shipOwnerApi } from '../../../api/fleetApi'
import { useFleetList } from '../../../hooks/useFleet'
import { useBillList, useBillMutations } from '../../../hooks/useVoyages'
import useToast from '../../../components/ds/useToast'
import apiErrorText from '../../../utils/apiError'
import CollectModal from './CollectModal'
import { formatDate, formatUsd } from '../../../utils/format'
import '../seafarers/SeafarerListPage.css'
import '../voyages/voyages.css'
import './bills.css'
import RowActions from '../../../components/ds/RowActions'
import { actionColumn } from '../../../components/ds/actionColumn'
import useListSticky from '../../../components/ds/useListSticky'
import ListFooter from '../../../components/ds/ListFooter'
import { useCan } from '../../../hooks/usePermission'
import { billNextAction, overdueLabel, periodLabel } from './billView'
import ListCard, { ListCardList } from '../../../components/ds/ListCard'
import useViewport from '../../../hooks/useViewport'
import ListFilters from '../../../components/ds/ListFilters'
import { PicName } from '../../../components/common/PersonInCharge'
import { usePicFilterOptions } from '../../../hooks/usePicOptions'
import { CrewFilterButton } from '../seafarers/CrewFilters'

const TABS = [
  { value: 'all', label: 'Tất cả' },
  { value: 'TO_APPROVE', label: 'Cần duyệt' },
  { value: 'TO_SEND', label: 'Cần gửi' },
  { value: 'OVERDUE', label: 'Quá hạn' },
  { value: 'SENT', label: 'Đã gửi' },
  { value: 'UPCOMING', label: 'Chưa đến kỳ' },
  { value: 'PAID', label: 'Đã thu' },
]

// Link trong dòng bảng: bấm link không mở bill.
const stop = (event) => event.stopPropagation()

// Danh sách yêu cầu thanh toán: không có nút tạo, bill sinh khi duyệt hợp đồng. Mặc định mở tab Cần duyệt (người có quyền duyệt) hoặc Cần gửi.
export default function BillListPage({ shipOwnerId } = {}) {
  const can = useCan()
  const navigate = useNavigate()
  const { isCompact: isMobile, isPhone } = useViewport()
  // ?tab= mở sẵn một tab (link từ Tổng quan).
  const [searchParams] = useSearchParams()
  const urlTab = TABS.some((t) => t.value === searchParams.get('tab')) ? searchParams.get('tab') : null
  const [tab, setTab] = useListSessionState(`bills:${shipOwnerId || 'all'}:${urlTab || 'default'}`, 'tab', shipOwnerId ? 'all' : urlTab || (can('bill.approve') ? 'TO_APPROVE' : 'TO_SEND'))
  const [search, setSearch] = useListSessionState(`bills:${shipOwnerId || 'all'}:${urlTab || 'default'}`, 'search', '')
  const [ownerId, setOwnerId] = useListSessionState(`bills:${shipOwnerId || 'all'}:${urlTab || 'default'}`, 'ownerId', undefined)
  const [picId, setPicId] = useListSessionState(`bills:${shipOwnerId || 'all'}:${urlTab || 'default'}`, 'picId', undefined)
  const [page, setPage] = useListSessionState(`bills:${shipOwnerId || 'all'}:${urlTab || 'default'}`, 'page', 1)
  const [pageSize, setPageSize] = useListSessionState(`bills:${shipOwnerId || 'all'}:${urlTab || 'default'}`, 'pageSize', 20)
  const [collecting, setCollecting] = useState(null)
  const [filtersOpen, setFiltersOpen] = useListSessionState(`bills:${shipOwnerId || 'all'}:${urlTab || 'default'}`, 'filtersOpen', false)
  const listRef = useRef(null)
  const tableRef = useRef(null)
  const pendingScrollReset = useRef(false)
  const tableScroll = useListSticky()
  const toast = useToast()
  const { modal } = App.useApp()
  const { move } = useBillMutations()
  const keyword = search.trim()

  const owners = useFleetList('ship-owners', shipOwnerApi, { limit: 100 }, { enabled: !shipOwnerId && can('partner.view') })
  const list = useBillList({ tab: tab === 'all' ? undefined : tab, search: keyword || undefined, ship_owner_id: shipOwnerId || ownerId, pic_user_id: picId, page, limit: pageSize })
  const rows = list.data?.data || []
  const counts = list.data?.counts
  const total = list.data?.total || 0
  const tabs = TABS.map((item) => ({ ...item, count: counts ? counts[item.value] : null }))
  const open = (row) => navigate(`/bills/${row.id}`)
  const filtered = Boolean(keyword || ownerId || picId)
  const picOptions = usePicFilterOptions()
  const filterCount = (ownerId ? 1 : 0) + (picId ? 1 : 0)
  const showOwnerFilter = !shipOwnerId && can('partner.view')
  const resetFilters = () => { setSearch(''); setOwnerId(undefined); setPicId(undefined); setPage(1) }
  useLayoutEffect(() => {
    if (!pendingScrollReset.current || list.isPlaceholderData || list.isLoading) return
    pendingScrollReset.current = false
    if (isMobile) {
      listRef.current?.scrollIntoView({ block: 'start', inline: 'nearest' })
    } else {
      tableRef.current?.scrollTo({ top: 0 })
    }
  }, [tab, page, pageSize, isMobile, list.isPlaceholderData, list.isLoading])
  const changeTab = (value) => {
    if (value === tab && page === 1) return
    pendingScrollReset.current = true
    setTab(value)
    setPage(1)
  }
  const changePage = (next, size) => {
    if (next === page && size === pageSize) return
    pendingScrollReset.current = true
    setPage(next)
    setPageSize(size)
  }
  async function run(row, action, message, body = {}) {
    try {
      await move.mutateAsync({ id: row.id, action, ...body })
      toast.success(message)
      return true
    } catch (error) {
      toast.error(`Không cập nhật được ${row.code}`, { description: apiErrorText(error, 'Thử lại sau ít phút.') })
      return false
    }
  }
  // Việc kế tiếp (billNextAction): Cần duyệt → Duyệt; Cần gửi → Gửi; Đã gửi / Quá hạn → Ghi nhận đã thu. Desktop là nút icon, thẻ điện thoại là nút chữ.
  const doNext = (row, next) => {
    if (next.action === 'approve') return run(row, 'approve', `Đã duyệt ${row.code}`)
    if (next.action === 'send') return run(row, 'send', `Đã đánh dấu gửi ${row.code}`)
    return setCollecting(row)
  }
  // Điện thoại dễ bấm nhầm khi cuộn, mà Duyệt ghi ngay: hỏi xác nhận một bước (desktop giữ nguyên).
  const nextOnCard = (row, next) => {
    if (next.action !== 'approve') return doNext(row, next)
    return modal.confirm({
      title: `Duyệt ${row.code}?`,
      content: `${row.seafarer.full_name} · ${formatUsd(row.total_usd, { fixed: true })} USD`,
      okText: 'Duyệt',
      cancelText: 'Huỷ',
      onOk: () => doNext(row, next),
    })
  }
  const quickAction = (row) => {
    const next = billNextAction(row, can)
    if (!next) return <span className="ds-row-actions__slot" aria-hidden />
    const Icon = next.action === 'send' ? SendOutlined : CheckOutlined
    const tooltip = next.action === 'send' ? 'Đánh dấu đã gửi' : next.label
    return (
      <Tooltip title={tooltip}>
        <Button type="text" size="small" icon={<Icon />} aria-label={`${tooltip} ${row.code}`} disabled={next.action !== 'collect' && move.isPending}
          onClick={(event) => { event.stopPropagation(); doNext(row, next) }} />
      </Tooltip>
    )
  }
  const badge = (row) => <StatusBadge group="bill" value={row.display_status} label={overdueLabel(row)} />

  const columns = [
    {
      title: 'Mã',
      key: 'code',
      render: (_, row) => (
        <span className="ds-cell2">
          <span className="ds-cell2__main ds-mono">{row.code}</span>
          <span className="ds-cell2__sub">Kỳ {row.seq}/{row.periods}</span>
        </span>
      ),
    },
    { title: 'Hợp đồng', key: 'contract', render: (_, row) => <Link className="ds-mono" to={`/contracts/${row.contract.id}`} onClick={stop}>{row.contract.contract_number}</Link> },
    { title: 'Bắt đầu', dataIndex: 'period_start', render: (value) => <span className="ds-num bl-nowrap">{formatDate(value)}</span> },
    { title: 'Kết thúc', dataIndex: 'period_end', render: (value) => <span className="ds-num bl-nowrap">{formatDate(value)}</span> },
    { title: 'Đối tác', key: 'owner', render: (_, row) => <Link to={`/partners/${row.ship_owner.id}`} onClick={stop}>{row.ship_owner.company_name}</Link> },
    {
      title: 'Thuyền viên',
      key: 'seafarer',
      render: (_, row) => (
        <span className="ds-cell2">
          <span className="ds-cell2__main"><PersonName>{row.seafarer.full_name}</PersonName></span>
          <span className="ds-cell2__sub">{row.seafarer.rank_name}</span>
        </span>
      ),
    },
    {
      title: 'Tàu',
      key: 'vessel',
      render: (_, row) => (
        <span className="ds-cell2">
          <span className="ds-cell2__main"><Link to={`/vessels/${row.vessel.id}`} onClick={stop}>{row.vessel.vessel_name}</Link></span>
          <span className="ds-cell2__sub ds-mono">{row.trip ? row.trip.code : row.voyage?.code}</span>
        </span>
      ),
    },
    { title: 'Hạn thanh toán', dataIndex: 'due_date', render: (value) => <span className="ds-num bl-nowrap">{formatDate(value)}</span> },
    { title: 'Số tiền', dataIndex: 'total_usd', align: 'right', render: (value) => <b className="ds-num">{formatUsd(value, { fixed: true })}</b> },
    { title: 'Phụ trách', key: 'pic', responsive: ['xl'], render: (_, row) => <PicName pic={row.pic} /> },
    { title: 'Trạng thái', key: 'status', render: (_, row) => badge(row) },
    actionColumn((row) => (
      <RowActions name={`yêu cầu thanh toán ${row.code}`} onView={() => open(row)} onEdit={row.status === 'OPEN' && can('bill.update') ? () => navigate(`/bills/${row.id}/edit`) : undefined}>
        {quickAction(row)}
      </RowActions>
    ), { buttons: 3 }),
  ]

  let body
  if (list.isError) {
    body = <EmptyState isError title="Không tải được danh sách yêu cầu thanh toán" description="Mất kết nối tới máy chủ." action={<Button onClick={() => list.refetch()}>Thử lại</Button>} />
  } else if (list.isLoading) {
    body = <div className="crew-loading"><Skeleton active title={false} paragraph={{ rows: 6 }} /></div>
  } else if (!rows.length && filtered) {
    body = <EmptyState title="Không có yêu cầu thanh toán nào khớp bộ lọc" description="Thử tìm bằng mã bill, số hợp đồng hoặc tên thuyền viên." action={<Button onClick={resetFilters}>Xoá bộ lọc</Button>} />
  } else if (!rows.length && tab !== 'all') {
    body = <EmptyState title="Không có yêu cầu thanh toán nào ở mục này" action={<Button onClick={() => changeTab('all')}>Xem tất cả</Button>} />
  } else if (!rows.length) {
    body = <EmptyState title="Chưa có yêu cầu thanh toán nào" description="Yêu cầu thanh toán tự tạo khi duyệt hợp đồng, mỗi kỳ chốt sổ một bill." action={can('contract.view') ? <Button type="primary" onClick={() => navigate('/contracts')}>Xem hợp đồng</Button> : undefined} />
  } else if (isMobile) {
    body = (
      <ListCardList label="Yêu cầu thanh toán">
        {rows.map((row) => {
          const next = billNextAction(row, can)
          const overdue = row.display_status === 'OVERDUE'
          const paid = row.display_status === 'PAID' && row.paid_date
          return (
            <ListCard
              key={row.id}
              title={<PersonName>{row.seafarer.full_name}</PersonName>}
              figure={{ value: formatUsd(row.total_usd), unit: 'USD' }}
              sub={<>Kỳ {row.seq}/{row.periods} · <span className="ds-mono">{row.code}</span></>}
              badge={<StatusBadge group="bill" value={row.display_status} />}
              fields={[
                { label: 'Tàu', value: row.vessel.vessel_name },
                shipOwnerId ? { label: 'Phụ trách', value: row.pic?.name ?? 'Chưa giao' } : { label: 'Chủ tàu', value: row.ship_owner.company_name },
                { label: 'Kỳ thu', value: periodLabel(row.period_start, row.period_end) },
                paid ? { label: 'Đã thu ngày', value: formatDate(row.paid_date) } : { label: 'Hạn thanh toán', value: formatDate(row.due_date), tone: overdue ? 'err' : undefined },
              ]}
              alert={overdue ? { text: `${overdueLabel(row) || 'Quá hạn'}, chưa thu`, tone: 'err' } : null}
              actions={next ? [{ label: next.label, disabled: move.isPending && next.action !== 'collect', onClick: () => nextOnCard(row, next) }] : []}
              onOpen={() => open(row)}
              openLabel={`Mở yêu cầu thanh toán ${row.code}`}
            />
          )
        })}
      </ListCardList>
    )
  } else {
    body = (
      <Table
        ref={tableRef}
        rowKey="id"
        className="crew-table"
        dataSource={rows}
        columns={shipOwnerId ? columns.filter((c) => c.key !== 'owner') : columns}
        pagination={false}
        scroll={tableScroll}
        onRow={(row) => ({ onClick: () => open(row), onKeyDown: (event) => event.key === 'Enter' && open(row), tabIndex: 0 })}
      />
    )
  }

  return (
    <div className={shipOwnerId ? 'ds-page bl-embed' : 'ds-page'}>
      <div ref={listRef} className="ds-card ds-card--fixed bl-list">
        <div className="ds-toolbar crew-toolbar">
          <StatusTabs phone="chips" tabs={tabs} value={tab} onChange={changeTab} />
          <Input
            className="ds-toolbar__search"
            allowClear
            prefix={<SearchOutlined />}
            placeholder="Tìm mã bill, số hợp đồng, thuyền viên"
            aria-label="Tìm yêu cầu thanh toán"
            value={search}
            onChange={(event) => { setSearch(event.target.value); setPage(1) }}
          />
          {showOwnerFilter && !isPhone ? (
            <Select
              className="vy-owner-filter"
              allowClear
              showSearch
              optionFilterProp="label"
              placeholder="Tất cả chủ tàu"
              aria-label="Lọc theo chủ tàu"
              value={ownerId}
              loading={owners.isLoading}
              options={(owners.data?.data || []).map((o) => ({ value: o.id, label: o.company_name }))}
              onChange={(value) => { setOwnerId(value); setPage(1) }}
            />
          ) : null}
          {!isPhone ? (
            <Select
              className="vy-owner-filter"
              allowClear
              showSearch
              optionFilterProp="label"
              placeholder="Mọi người phụ trách"
              aria-label="Lọc theo người phụ trách"
              value={picId}
              options={picOptions}
              onChange={(value) => { setPicId(value); setPage(1) }}
            />
          ) : null}
          {isPhone ? (
            <span className="ds-toolbar__end">
              <CrewFilterButton count={filterCount} open={filtersOpen} onToggle={() => setFiltersOpen((v) => !v)} />
            </span>
          ) : null}
        </div>
        {isPhone ? (
          <ListFilters open={filtersOpen} onClose={() => setFiltersOpen(false)} count={filterCount} onClear={() => { setOwnerId(undefined); setPicId(undefined); setPage(1) }} total={total} unit="yêu cầu" loading={list.isLoading}>
            {showOwnerFilter ? <label className="crew-filterbar__field crew-filterbar__field--wide">
              <span>Chủ tàu</span>
              <Select
                style={{ width: '100%' }}
                allowClear
                showSearch
                optionFilterProp="label"
                placeholder="Tất cả chủ tàu"
                aria-label="Lọc theo chủ tàu"
                value={ownerId}
                loading={owners.isLoading}
                options={(owners.data?.data || []).map((o) => ({ value: o.id, label: o.company_name }))}
                onChange={(value) => { setOwnerId(value); setPage(1) }}
              />
            </label> : null}
            <label className="crew-filterbar__field crew-filterbar__field--wide">
              <span>Người phụ trách</span>
              <Select style={{ width: '100%' }} allowClear showSearch optionFilterProp="label" placeholder="Tất cả" aria-label="Lọc theo người phụ trách" value={picId} options={picOptions} onChange={(value) => { setPicId(value); setPage(1) }} />
            </label>
          </ListFilters>
        ) : null}
        {body}
        {collecting ? (
          <CollectModal
            bill={collecting}
            open
            pending={move.isPending}
            onCancel={() => setCollecting(null)}
            onConfirm={async (paidDate) => { if (await run(collecting, 'collect', `Đã ghi nhận đã thu ${collecting.code}`, { paid_date: paidDate })) setCollecting(null) }}
          />
        ) : null}
        {rows.length > 0 && (
          <ListFooter total={total} page={page} pageSize={pageSize} unit="yêu cầu" note={`Tổng ${formatUsd(list.data?.total_usd, { fixed: true })} USD`} onChange={changePage} />
        )}
      </div>
    </div>
  )
}
