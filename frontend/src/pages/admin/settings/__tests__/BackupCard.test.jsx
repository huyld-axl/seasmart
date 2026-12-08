// Thẻ Sao lưu dữ liệu (Cài đặt trên máy này, chỉ máy chính): ba dòng trạng thái; lịch, nhật ký, yêu cầu cloud mở hộp riêng.
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { App } from 'antd'
import BackupCard from '../BackupCard'
import { desktop } from '../../../../lib/desktop'

vi.mock('../../../../lib/desktop', () => ({
  desktop: { backupStatus: vi.fn(), backupChooseDir: vi.fn(), backupConfigure: vi.fn(), backupRun: vi.fn(), backupOpenDir: vi.fn(), backupCloudRequest: vi.fn() },
  isDesktop: () => true,
  bridgeError: (err) => err.message,
}))
vi.mock('../../../../components/ds/useToast', () => ({ default: () => ({ success: vi.fn(), error: vi.fn() }) }))

const BASE = { dir: null, folder: null, reachable: false, sameDisk: false, schedule: 'off', time: '12:00', weekday: 5, monthDay: 1, keep: 10, log: [], history: [], retryAt: null, cloudRequestAt: null, last: null, lastOkAt: null, running: false, canManage: true }
const USB = { dir: '/media/a/USB', folder: '/media/a/USB/Catoro - Sao lưu', reachable: true }
const mount = () => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(<QueryClientProvider client={client}><App><BackupCard /></App></QueryClientProvider>)
}
const show = (status) => {
  desktop.backupStatus.mockResolvedValue({ ...BASE, ...status })
  mount()
}

beforeEach(() => {
  window.matchMedia = vi.fn(() => ({ matches: false, addListener: vi.fn(), removeListener: vi.fn(), addEventListener: vi.fn(), removeEventListener: vi.fn() }))
  window.ResizeObserver = class { observe() {} unobserve() {} disconnect() {} }
  vi.clearAllMocks()
})
afterEach(cleanup)

it('máy nhân viên (không có trạng thái): không hiện thẻ', async () => {
  desktop.backupStatus.mockResolvedValue(null)
  mount()
  await waitFor(() => expect(desktop.backupStatus).toHaveBeenCalled())
  expect(screen.queryByText('Sao lưu dữ liệu')).toBeNull()
})

it('chưa chọn nơi lưu: nút Sao lưu ngay tắt', async () => {
  show({})
  expect(await screen.findByText('Chưa chọn')).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Sao lưu ngay' })).toBeDisabled()
})

it('USB chưa cắm: báo không thấy nơi sao lưu', async () => {
  show({ ...USB, reachable: false })
  expect(await screen.findByText('Không thấy nơi sao lưu. USB chưa cắm?')).toBeInTheDocument()
})

it('đặt lịch hằng tháng cuối tháng, giờ trong hộp Tự sao lưu', async () => {
  show({ ...USB, schedule: 'weekly', weekday: 5, time: '17:30' })
  expect(await screen.findByText('Thứ Sáu hằng tuần, 17:30')).toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Đổi lịch' }))
  fireEvent.click(await screen.findByRole('button', { name: 'Hằng tháng' }))
  fireEvent.click(screen.getByRole('button', { name: 'Cuối tháng' }))
  desktop.backupConfigure.mockResolvedValue({ ...BASE, ...USB, schedule: 'monthly', monthDay: 'last', time: '17:30' })
  fireEvent.click(screen.getByRole('button', { name: 'Lưu' }))
  await waitFor(() => expect(desktop.backupConfigure).toHaveBeenCalledWith({ schedule: 'monthly', monthDay: 'last', weekday: 5, time: '17:30', keep: 10 }))
})

it('sao lưu lên cloud: gửi yêu cầu qua form', async () => {
  show({})
  fireEvent.click(await screen.findByRole('button', { name: 'Sao lưu lên Google Drive, OneDrive…?' }))
  fireEvent.change(await screen.findByLabelText('Người liên hệ'), { target: { value: 'Chị Lan' } })
  fireEvent.change(screen.getByLabelText('Số điện thoại hoặc email'), { target: { value: '0901234567' } })
  desktop.backupCloudRequest.mockResolvedValue({ ...BASE, cloudRequestAt: '2026-12-08T03:00:00Z' })
  fireEvent.click(screen.getByRole('button', { name: 'Gửi yêu cầu' }))
  await waitFor(() => expect(desktop.backupCloudRequest).toHaveBeenCalledWith(expect.objectContaining({ provider: 'google_drive', contactName: 'Chị Lan', contact: '0901234567' })))
  expect(await screen.findByRole('button', { name: 'Đã gửi yêu cầu sao lưu lên cloud' })).toBeInTheDocument()
})

it('thử lại vẫn lỗi: báo đã dừng; nhật ký có hai dòng lỗi và lịch sử ai đổi', async () => {
  const log = [{ at: '2026-12-08T02:05:00Z', ok: false, reason: 'retry', error: 'Ổ đĩa đầy' }, { at: '2026-12-08T02:00:00Z', ok: false, reason: 'auto', error: 'Ổ đĩa đầy' }]
  show({ ...USB, last: log[0], log, history: [{ kind: 'dir', from: null, to: '/media/a/USB', at: '2026-12-08T01:00:00Z', by: 'Huy' }] })
  expect(await screen.findByText('Đã thử lại vẫn lỗi, đã dừng.')).toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Nhật ký' }))
  const dialog = await screen.findByRole('dialog')
  expect(within(dialog).getAllByText(/Lỗi: Ổ đĩa đầy/)).toHaveLength(2)
  expect(within(dialog).getByText(/Chọn nơi lưu \/media\/a\/USB/)).toBeInTheDocument()
})

it('đổi nơi lưu khi đã có: hỏi trước', async () => {
  show(USB)
  fireEvent.click(await screen.findByRole('button', { name: 'Đổi nơi lưu' }))
  expect((await screen.findAllByText('Đổi nơi sao lưu?')).length).toBeGreaterThan(0)
  expect(desktop.backupChooseDir).not.toHaveBeenCalled()
})

it('không phải Quản trị viên: chỉ xem, không có nút', async () => {
  show({ ...USB, canManage: false })
  expect(await screen.findByText('/media/a/USB/Catoro - Sao lưu')).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Sao lưu ngay' })).toBeNull()
  expect(screen.queryByRole('button', { name: 'Đổi nơi lưu' })).toBeNull()
})
