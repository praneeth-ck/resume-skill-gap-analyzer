import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import ResumeUploader, { validateResumeFile } from '../components/ResumeUploader'

const uploadMock = vi.hoisted(() => vi.fn())
vi.mock('../api/resumeApi', () => ({ resumeApi: { upload: uploadMock } }))

describe('resume upload validation', () => {
  it('rejects unsupported extensions without calling the API', async () => {
    render(<ResumeUploader />)
    fireEvent.change(screen.getByTestId('resume-file-input'), {
      target: { files: [new File(['hello'], 'notes.txt', { type: 'text/plain' })] },
    })
    expect(await screen.findByRole('alert')).toHaveTextContent('Only PDF and DOCX')
    expect(uploadMock).not.toHaveBeenCalled()
  })

  it('rejects files over 5 MB', () => {
    expect(validateResumeFile({ name: 'cv.pdf', size: 6 * 1024 * 1024 })).toContain('too large')
  })

  it('uploads a valid PDF and notifies the parent', async () => {
    uploadMock.mockResolvedValue({ id: 'r1', original_filename: 'cv.pdf' })
    const onUploaded = vi.fn()
    const user = userEvent.setup()
    render(<ResumeUploader onUploaded={onUploaded} />)
    await user.upload(screen.getByTestId('resume-file-input'), new File(['%PDF-1.4 content'], 'cv.pdf', { type: 'application/pdf' }))
    await waitFor(() => expect(uploadMock).toHaveBeenCalledTimes(1))
    await waitFor(() => expect(onUploaded).toHaveBeenCalledWith({ id: 'r1', original_filename: 'cv.pdf' }))
    expect(screen.getByText(/uploaded successfully/)).toBeInTheDocument()
  })
})
