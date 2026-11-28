import { api } from './axios'

export const learningApi = {
  async generate(payload) {
    const { data } = await api.post('/api/learning/roadmap/generate', payload)
    return data
  },
  async latest() {
    const { data } = await api.get('/api/learning/roadmap')
    return data
  },
  async list() {
    const { data } = await api.get('/api/learning/roadmaps')
    return data
  },
  async get(id) {
    const { data } = await api.get(`/api/learning/roadmap/${id}`)
    return data
  },
  async progress(id) {
    const { data } = await api.get(`/api/learning/roadmap/${id}/progress`)
    return data
  },
  async updateProgress(id, topicKey, completed) {
    const { data } = await api.put(`/api/learning/roadmap/${id}/progress`, {
      topic_key: topicKey,
      completed,
    })
    return data
  },
}
