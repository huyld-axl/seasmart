// Thẻ Sao lưu dữ liệu (Cài đặt trên máy này, chỉ máy chính): quản trị chọn nơi lưu, lịch, sao lưu ngay; người khác chỉ xem.
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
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

const BASE = { dir: null, folder: null, reachable: false, sameDisk: false, schedule: 'off', time: '12:00', weekday: 5, monthDay: 1, keep: 10, log: [], history: [], retryAt: null, cloudRequestAt: null, last: null, lastOkAt: null, running: false, recent: [], canManage: true }
const show = (status) => {
  desktop.backupStatus.mockResolvedValue({ ...BASE, ...status })
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(<QueryClientProvider client={client}><App><BackupCard /></App></QueryClientProvider>)
}

beforeEach(() => {
  window.ResizeObserver = class { observe() {} unobserve() {} disconnect() {} }
  window.matchMedia = vi.fn(() => ({ matches: false, addListener: vi.fn(), removeListener: vi.fn(), addEventListener: vi.fn(), removeEventListener: vi.fn() }))
  vi.clearAllMocks()
})
afterEach(cleanup)

it('máy nhân viên (không có trạng thái): không hiện thẻ', async () => {
  desktop.backupStatus.mockResolvedValue(null)
  const client = new QueryClient()
  render(<QueryClientProvider client={client}><App><BackupCard /></App></QueryClientProvider>)
  await waitFor(() => expect(desktop.backupStatus).toHaveBeenCalled())
  expect(screen.queryByText('Sao lưu dữ liệu')).toBeNull()
})

it('chưa chọn nơi lưu: nút Sao lưu ngay tắt', async () => {
  show({})
  expect(await screen.findByText('Sao lưu dữ liệu')).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Sao lưu ngay' })).toBeDisabled()
})

it('Google Drive / cloud: gửi yêu cầu cho hỗ trợ Catoro qua form', async () => {
  show({})
  fireEvent.click(await screen.findByRole('button', { name: 'Google Drive, cloud…' }))
  fireEvent.click(screen.getByRole('button', { name: 'Liên hệ hỗ trợ' }))
  fireEvent.change(await screen.findByLabelText('Người liên hệ'), { target: { value: 'Chị Lan' } })
  fireEvent.change(screen.getByLabelText('Số điện thoại hoặc email'), { target: { value: '0901234567' } })
  desktop.backupCloudRequest.mockResolvedValue({ ...BASE, cloudRequestAt: '2026-12-08T03:00:00Z' })
  fireEvent.click(screen.getByRole('button', { name: 'Gửi yêu cầu' }))
  await waitFor(() => expect(desktop.backupCloudRequest).toHaveBeenCalledWith(expect.objectContaining({ provider: 'google_drive', contactName: 'Chị Lan', contact: '0901234567' })))
  expect(await screen.findByText(/Đã gửi yêu cầu lúc/)).toBeInTheDocument()
})

it('hằng tuần: chọn thứ và giờ', async () => {
  show({ dir: '/media/a/USB', folder: '/media/a/USB/Catoro - Sao lưu', reachable: true, schedule: 'weekly', weekday: 5, time: '12:00' })
  desktop.backupConfigure.mockResolvedValue({ ...BASE, schedule: 'weekly', weekday: 1 })
  fireEvent.click(await screen.findByRole('button', { name: 'T2' }))
  await waitFor(() => expect(desktop.backupConfigure).toHaveBeenCalledWith({ weekday: 1 }))
})

it('hằng tháng: chọn cuối tháng', async () => {
  show({ dir: '/media/a/USB', folder: '/media/a/USB/Catoro - Sao lưu', reachable: true, schedule: 'monthly', monthDay: 1, time: '08:00' })
  desktop.backupConfigure.mockResolvedValue({ ...BASE, schedule: 'monthly', monthDay: 'last' })
  fireEvent.click(await screen.findByRole('button', { name: 'Cuối tháng' }))
  await waitFor(() => expect(desktop.backupConfigure).toHaveBeenCalledWith({ monthDay: 'last' }))
})

it('thử lại vẫn lỗi: báo đã dừng, nhật ký có hai dòng lỗi', async () => {
  const log = [{ at: '2026-12-08T02:05:00Z', ok: false, reason: 'retry', error: 'Ổ đĩa đầy' }, { at: '2026-12-08T02:00:00Z', ok: false, reason: 'auto', error: 'Ổ đĩa đầy' }]
  show({ dir: '/media/a/USB', folder: '/media/a/USB/Catoro - Sao lưu', reachable: true, last: log[0], log })
  expect(await screen.findByText(/Đã thử lại một lần vẫn lỗi, đã dừng/)).toBeInTheDocument()
  expect(screen.getAllByText(/Lỗi: Ổ đĩa đầy/)).toHaveLength(2)
})

it('USB chưa cắm: báo không thấy nơi sao lưu', async () => {
  show({ dir: '/media/a/USB', folder: '/media/a/USB/Catoro - Sao lưu', reachable: false })
  expect(await screen.findByText('Không thấy nơi sao lưu. USB / ổ cứng rời chưa cắm?')).toBeInTheDocument()
})

it('bật tự sao lưu hằng ngày', async () => {
  show({ dir: '/media/a/USB', folder: '/media/a/USB/Catoro - Sao lưu', reachable: true })
  desktop.backupConfigure.mockResolvedValue({ ...BASE, schedule: 'daily' })
  fireEvent.click(await screen.findByRole('button', { name: 'Hằng ngày' }))
  await waitFor(() => expect(desktop.backupConfigure).toHaveBeenCalledWith({ schedule: 'daily' }))
})

it('không phải Quản trị viên: chỉ xem lần sao lưu gần nhất', async () => {
  show({ canManage: false, dir: '/media/a/USB', folder: '/media/a/USB/Catoro - Sao lưu', reachable: true, last: { ok: false, at: '2026-12-08T02:00:00Z', error: 'Ổ đĩa đầy' } })
  expect(await screen.findByText(/Chỉ Quản trị viên đổi được cài đặt sao lưu/)).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Sao lưu ngay' })).toBeNull()
  expect(screen.getByText(/Ổ đĩa đầy/)).toBeInTheDocument()
})

it('đổi nơi lưu khi đã có: hỏi trước, nói rõ bản cũ ở lại; có lịch sử ai đổi', async () => {
  show({
    dir: '/media/a/USB',
    folder: '/media/a/USB/Catoro - Sao lưu',
    reachable: true,
    history: [{ kind: 'dir', from: null, to: '/media/a/USB', at: '2026-12-08T02:00:00Z', by: 'Huy' }],
  })
  expect(await screen.findByText(/Chọn nơi lưu \/media\/a\/USB/)).toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Đổi nơi sao lưu' }))
  expect((await screen.findAllByText('Đổi nơi sao lưu?')).length).toBeGreaterThan(0)
  expect(desktop.backupChooseDir).not.toHaveBeenCalled()
})

it('quá hạn lâu: báo đỏ', async () => {
  show({ dir: '/media/a/USB', folder: '/media/a/USB/Catoro - Sao lưu', reachable: false, schedule: 'monthly', overdue: true, lastOkAt: '2026-10-01T02:00:00Z' })
  expect(await screen.findByText('Đã lỡ hai lần sao lưu theo lịch')).toBeInTheDocument()
})
