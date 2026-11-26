import { api } from './axios'

export const analysisApi = {
  async create(resumeId, jobId) {
    const { data } = await api.post('/api/analyses', { resume_id: resumeId, job_id: jobId })
    return data
  },
  async list() {
    const { data } = await api.get('/api/analyses')
    return data
  },
  async get(id) {
    const { data } = await api.get(`/api/analyses/${id}`)
    return data
  },
  async dashboard() {
    const { data } = await api.get('/api/analyses/dashboard')
    return data
  },
  async compare(firstId, secondId) {
    const { data } = await api.get(`/api/analyses/compare/${firstId}/${secondId}`)
    return data
  },
  async remove(id) {
    await api.delete(`/api/analyses/${id}`)
  },
}
