import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { App } from 'antd'
import AppInfoPage from '../AppInfoPage'

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={client}>
      <App>
        <MemoryRouter><AppInfoPage /></MemoryRouter>
      </App>
    </QueryClientProvider>
  )
}

describe('AppInfoPage', () => {
  beforeEach(() => {
    window.catoro = {
      whatsNew: vi.fn().mockResolvedValue({ version: '0.9.18' }),
      uninstallInfo: vi.fn().mockResolvedValue({ supported: true, platform: 'win32', dataDir: 'C:\\Users\\a\\AppData\\Roaming\\MCAH', filesDir: 'C:\\Users\\a\\Documents\\Catoro - Hồ sơ', mainMachine: false }),
      uninstall: vi.fn().mockResolvedValue(),
    }
  })
  afterEach(() => { delete window.catoro })

  it('hiện chỗ để dữ liệu và chỉ gỡ sau khi xác nhận', async () => {
    renderPage()
    expect(await screen.findByText(/AppData\\Roaming\\MCAH/)).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Gỡ Catoro khỏi máy này' }))
    expect(window.catoro.uninstall).not.toHaveBeenCalled()
    fireEvent.click(await screen.findByRole('button', { name: 'Gỡ Catoro' }))
    await vi.waitFor(() => expect(window.catoro.uninstall).toHaveBeenCalled())
  })
})
