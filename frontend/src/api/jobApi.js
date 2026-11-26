import { api } from './axios'

export const jobApi = {
  async create(payload) {
    const { data } = await api.post('/api/jobs', payload)
    return data
  },
  async list() {
    const { data } = await api.get('/api/jobs')
    return data
  },
  async get(id) {
    const { data } = await api.get(`/api/jobs/${id}`)
    return data
  },
  async updateSkills(id, payload) {
    const { data } = await api.put(`/api/jobs/${id}/skills`, payload)
    return data
  },
  async remove(id) {
    await api.delete(`/api/jobs/${id}`)
  },
}
