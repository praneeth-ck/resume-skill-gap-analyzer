import { api } from './axios'

export const resumeApi = {
  async upload(file, onProgress) {
    const form = new FormData()
    form.append('file', file)
    const { data } = await api.post('/api/resumes/upload', form, {
      headers: { 'Content-Type': 'multipart/form-data' },
      onUploadProgress: onProgress,
    })
    return data
  },
  async list() {
    const { data } = await api.get('/api/resumes')
    return data
  },
  async get(id) {
    const { data } = await api.get(`/api/resumes/${id}`)
    return data
  },
  async remove(id) {
    await api.delete(`/api/resumes/${id}`)
  },
}
