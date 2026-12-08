import { useEffect, useRef, useState } from 'react'
import { toast } from 'react-hot-toast'
import { Eye, FileText, Star, Trash2, UploadCloud } from 'lucide-react'
import api, { getErrorMessage } from '../lib/api'
import type { Resume, ResumeDetail } from '../lib/types'
import { formatBytes, formatDate } from '../lib/format'
import { Alert, Badge, Button, Card, EmptyState, PageHeader, PageLoader, SectionHeading } from '../components/ui'

export default function ResumesPage() {
  const [resumes, setResumes] = useState<Resume[]>([])
  const [loading, setLoading] = useState(true)
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [dragOver, setDragOver] = useState(false)
  const [preview, setPreview] = useState<ResumeDetail | null>(null)
  const [previewLoading, setPreviewLoading] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)

  const load = async () => {
    try {
      const { data } = await api.get<{ items: Resume[] }>('/resumes')
      setResumes(data.items)
      setError(null)
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { void load() }, [])

  const uploadFile = async (file: File) => {
    const ext = file.name.toLowerCase().split('.').pop()
    if (!['pdf', 'docx'].includes(ext || '')) {
      toast.error('Only PDF and DOCX files are supported.')
      return
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error('File is too large. Maximum size is 5 MB.')
      return
    }
    setUploading(true)
    try {
      const form = new FormData()
      form.append('file', file)
      form.append('make_selected', 'true')
      await api.post('/resumes/upload', form, { headers: { 'Content-Type': 'multipart/form-data' } })
      toast.success('Resume uploaded and text extracted.')
      await load()
    } catch (err) {
      toast.error(getErrorMessage(err))
    } finally {
      setUploading(false)
      if (inputRef.current) inputRef.current.value = ''
    }
  }

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault()
    setDragOver(false)
    const file = e.dataTransfer.files?.[0]
    if (file) void uploadFile(file)
  }

  const handleSelect = async (id: string) => {
    try {
      await api.put(`/resumes/${id}/select`)
      toast.success('Selected resume updated.')
      await load()
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  }

  const handleDelete = async (id: string) => {
    if (!window.confirm('Delete this resume? This cannot be undone.')) return
    try {
      await api.delete(`/resumes/${id}`)
      toast.success('Resume deleted.')
      if (preview?.id === id) setPreview(null)
      await load()
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  }

  const handlePreview = async (id: string) => {
    setPreviewLoading(true)
    try {
      const { data } = await api.get<ResumeDetail>(`/resumes/${id}`)
      setPreview(data)
    } catch (err) {
      toast.error(getErrorMessage(err))
    } finally {
      setPreviewLoading(false)
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Documents"
        title="Resumes"
        description="Upload a PDF or DOCX resume. We extract text on the backend and store the file privately."
      />

      {error && <Alert variant="danger">{error}</Alert>}

      <Card className="p-6">
        <SectionHeading title="Upload resume" description="Accepted: PDF or DOCX, up to 5 MB. Scanned/image-only PDFs cannot be analyzed." />
        <div
          onDragOver={(e) => { e.preventDefault(); setDragOver(true) }}
          onDragLeave={() => setDragOver(false)}
          onDrop={onDrop}
          className={`flex flex-col items-center justify-center rounded-2xl border-2 border-dashed px-6 py-10 text-center transition ${
            dragOver ? 'border-indigo-400 bg-indigo-50 dark:bg-indigo-500/10' : 'border-slate-200 bg-slate-50/60 dark:border-slate-700 dark:bg-slate-800/30'
          }`}
        >
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white text-indigo-600 shadow-sm dark:bg-slate-900 dark:text-indigo-300">
            <UploadCloud className="h-6 w-6" />
          </div>
          <p className="mt-4 text-sm font-medium text-slate-800 dark:text-slate-200">Drag and drop your resume here</p>
          <p className="mt-1 text-xs text-slate-500">or choose a file from your computer</p>
          <div className="mt-4">
            <input ref={inputRef} type="file" accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) void uploadFile(f) }} />
            <Button variant="secondary" loading={uploading} onClick={() => inputRef.current?.click()} icon={<UploadCloud className="h-4 w-4" />}>
              {uploading ? 'Uploading…' : 'Choose file'}
            </Button>
          </div>
        </div>
      </Card>

      <div className="grid gap-6 xl:grid-cols-5">
        <Card className="overflow-hidden xl:col-span-3">
          <div className="border-b border-slate-200 px-6 py-4 dark:border-slate-800">
            <SectionHeading title="Your resumes" description="Select the resume you want to use for analysis." />
          </div>
          {loading ? (
            <PageLoader label="Loading resumes…" />
          ) : resumes.length === 0 ? (
            <EmptyState icon={<FileText className="h-6 w-6" />} title="No resumes uploaded" description="Upload a resume to start comparing it against job descriptions." />
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {resumes.map((resume) => (
                <div key={resume.id} className="flex flex-col gap-3 px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="truncate font-medium text-slate-900 dark:text-white">{resume.original_filename}</p>
                      {resume.is_selected && <Badge variant="success">Selected</Badge>}
                      <Badge variant="neutral">{resume.file_type.toUpperCase()}</Badge>
                    </div>
                    <p className="mt-1 text-xs text-slate-500">{formatBytes(resume.file_size)} · Uploaded {formatDate(resume.created_at)}</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Button size="sm" variant="secondary" onClick={() => void handlePreview(resume.id)} icon={<Eye className="h-3.5 w-3.5" />}>Preview</Button>
                    {!resume.is_selected && (
                      <Button size="sm" variant="ghost" onClick={() => void handleSelect(resume.id)} icon={<Star className="h-3.5 w-3.5" />}>Select</Button>
                    )}
                    <Button size="sm" variant="ghost" onClick={() => void handleDelete(resume.id)} icon={<Trash2 className="h-3.5 w-3.5" />} className="text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-500/10">Delete</Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card className="overflow-hidden xl:col-span-2">
          <div className="border-b border-slate-200 px-6 py-4 dark:border-slate-800">
            <SectionHeading title="Extracted text" description="Review what the system extracted. This is the text used for analysis." />
          </div>
          <div className="p-6">
            {previewLoading ? (
              <PageLoader label="Loading preview…" />
            ) : preview ? (
              <div>
                <p className="mb-3 text-xs font-medium text-slate-500">{preview.original_filename}</p>
                <pre className="max-h-[480px] overflow-auto whitespace-pre-wrap rounded-xl bg-slate-50 p-4 text-xs leading-6 text-slate-700 dark:bg-slate-950 dark:text-slate-300">{preview.extracted_text}</pre>
              </div>
            ) : (
              <p className="py-10 text-center text-sm text-slate-500">Select “Preview” on a resume to inspect its extracted text.</p>
            )}
          </div>
        </Card>
      </div>
    </div>
  )
}
