// Thẻ Sao lưu dữ liệu (Cài đặt trên máy này, chỉ máy chính): quản trị chọn nơi lưu, lịch, sao lưu ngay; người khác chỉ xem.
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { App } from 'antd'
import BackupCard from '../BackupCard'
import { desktop } from '../../../../lib/desktop'

vi.mock('../../../../lib/desktop', () => ({
  desktop: { backupStatus: vi.fn(), backupChooseDir: vi.fn(), backupConfigure: vi.fn(), backupRun: vi.fn(), backupOpenDir: vi.fn() },
  isDesktop: () => true,
  bridgeError: (err) => err.message,
}))
vi.mock('../../../../components/ds/useToast', () => ({ default: () => ({ success: vi.fn(), error: vi.fn() }) }))

const BASE = { dir: null, folder: null, reachable: false, sameDisk: false, schedule: 'off', keep: 10, last: null, lastOkAt: null, running: false, recent: [], googleDriveDirs: [], canManage: true }
const show = (status) => {
  desktop.backupStatus.mockResolvedValue({ ...BASE, ...status })
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(<QueryClientProvider client={client}><App><BackupCard /></App></QueryClientProvider>)
}

beforeEach(() => {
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

it('chưa chọn nơi lưu: nút Sao lưu ngay tắt, có gợi ý Google Drive khi máy có', async () => {
  show({ googleDriveDirs: ['G:\\My Drive'] })
  expect(await screen.findByText('Sao lưu dữ liệu')).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Sao lưu ngay' })).toBeDisabled()
  desktop.backupConfigure.mockResolvedValue({ ...BASE, dir: 'G:\\My Drive', folder: 'G:\\My Drive\\Catoro - Sao lưu', reachable: true })
  fireEvent.click(screen.getByRole('button', { name: 'Lưu vào Google Drive' }))
  await waitFor(() => expect(desktop.backupConfigure).toHaveBeenCalledWith({ googleDrive: 'G:\\My Drive' }))
  expect(await screen.findByText('G:\\My Drive\\Catoro - Sao lưu')).toBeInTheDocument()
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
  expect(await screen.findByText('Chỉ Quản trị viên đổi được cài đặt sao lưu.')).toBeInTheDocument()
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
  expect(await screen.findByText('Đã lâu chưa sao lưu được')).toBeInTheDocument()
})
