import { useRef, useState } from 'react'
import { CheckCircle2, FileText, UploadCloud } from 'lucide-react'
import { resumeApi } from '../api/resumeApi'
import { getErrorMessage } from '../api/axios'

const MAX_BYTES = 5 * 1024 * 1024

export function validateResumeFile(file) {
  if (!file) return 'Choose a file to upload.'
  const name = file.name || ''
  if (!/\.(pdf|docx)$/i.test(name)) return 'Only PDF and DOCX files are supported.'
  if (file.size > MAX_BYTES) return 'File is too large. Maximum size is 5 MB.'
  return ''
}

export default function ResumeUploader({ onUploaded }) {
  const inputRef = useRef(null)
  const [dragging, setDragging] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [progress, setProgress] = useState(0)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  async function upload(file) {
    const problem = validateResumeFile(file)
    if (problem) {
      setError(problem)
      setSuccess('')
      return
    }
    setError('')
    setSuccess('')
    setUploading(true)
    setProgress(0)
    try {
      const created = await resumeApi.upload(file, (event) => {
        if (event.total) setProgress(Math.round((event.loaded * 100) / event.total))
      })
      setProgress(100)
      setSuccess(`${created.original_filename} uploaded successfully.`)
      onUploaded?.(created)
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setUploading(false)
    }
  }

  function handleDrop(event) {
    event.preventDefault()
    setDragging(false)
    const file = event.dataTransfer?.files?.[0]
    if (file) upload(file)
  }

  return (
    <div>
      <div
        role="button"
        tabIndex={0}
        aria-label="Upload resume"
        onClick={() => inputRef.current?.click()}
        onKeyDown={(event) => {
          if (event.key === 'Enter' || event.key === ' ') inputRef.current?.click()
        }}
        onDragOver={(event) => {
          event.preventDefault()
          setDragging(true)
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
        className={`flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed px-6 py-10 text-center transition-colors ${
          dragging ? 'border-brand-500 bg-brand-50' : 'border-slate-300 bg-slate-50/60 hover:border-brand-400 hover:bg-brand-50/40'
        }`}
      >
        <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-white text-brand-600 shadow-sm">
          <UploadCloud size={22} aria-hidden="true" />
        </span>
        <p className="mt-4 text-sm font-semibold text-slate-800">Drop your resume here or click to browse</p>
        <p className="muted mt-1">PDF or DOCX · up to 5 MB · text-based documents only</p>
        <input
          ref={inputRef}
          type="file"
          accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
          className="hidden"
          data-testid="resume-file-input"
          onChange={(event) => {
            const file = event.target.files?.[0]
            if (file) upload(file)
            event.target.value = ''
          }}
        />
      </div>

      {uploading && (
        <div className="mt-4" aria-live="polite">
          <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200">
            <div className="h-full rounded-full bg-brand-600 transition-all" style={{ width: `${progress}%` }} />
          </div>
          <p className="muted mt-1.5">Uploading and extracting text… {progress}%</p>
        </div>
      )}
      {error && <p role="alert" className="mt-3 text-sm text-red-600">{error}</p>}
      {success && (
        <p className="mt-3 flex items-center gap-2 text-sm text-emerald-600">
          <CheckCircle2 size={16} aria-hidden="true" /> {success}
        </p>
      )}
      {!uploading && !error && !success && (
        <p className="mt-3 flex items-center gap-2 text-xs text-slate-400">
          <FileText size={14} aria-hidden="true" /> Extracted text is shown so you can verify it.
        </p>
      )}
    </div>
  )
}
