import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import CccdScanDialog from '../CccdScanDialog'

vi.mock('../cccdImage', () => ({ joinCardSides: vi.fn(async () => new File(['x'], 'ghep.jpg', { type: 'image/jpeg' })) }))

const pickInput = () => document.querySelector('.ant-modal input[type="file"]')

describe('CccdScanDialog', () => {
  it('chọn mặt trước rồi đòi mặt sau, ghép hai mặt rồi gửi một tệp', async () => {
    const onDone = vi.fn()
    render(<CccdScanDialog open onCancel={() => {}} onDone={onDone} />)
    fireEvent.change(pickInput(), { target: { files: [new File(['a'], 'truoc.jpg', { type: 'image/jpeg' })] } })
    expect(onDone).not.toHaveBeenCalled()
    expect(await screen.findByText('truoc.jpg')).toBeTruthy()
    expect(screen.getByText('Chọn ảnh mặt sau')).toBeTruthy()
    fireEvent.change(pickInput(), { target: { files: [new File(['b'], 'sau.jpg', { type: 'image/jpeg' })] } })
    await vi.waitFor(() => expect(onDone).toHaveBeenCalledTimes(1))
    expect(onDone.mock.calls[0][0].name).toBe('ghep.jpg')
  })

  it('tệp PDF đọc luôn, không hỏi mặt sau', () => {
    const onDone = vi.fn()
    render(<CccdScanDialog open onCancel={() => {}} onDone={onDone} />)
    const pdf = new File(['%PDF'], 'cccd.pdf', { type: 'application/pdf' })
    fireEvent.change(pickInput(), { target: { files: [pdf] } })
    expect(onDone).toHaveBeenCalledWith(pdf)
  })

  it('bỏ qua mặt sau thì gửi mặt trước', async () => {
    const onDone = vi.fn()
    render(<CccdScanDialog open onCancel={() => {}} onDone={onDone} />)
    const front = new File(['a'], 'truoc.jpg', { type: 'image/jpeg' })
    fireEvent.change(pickInput(), { target: { files: [front] } })
    fireEvent.click(await screen.findByText('Bỏ qua, chỉ đọc mặt trước'))
    expect(onDone).toHaveBeenCalledWith(front)
  })
})
