import { api } from './axios'

export const interviewApi = {
  async generate(payload) {
    const { data } = await api.post('/api/interview/generate', payload)
    return data
  },
  async history() {
    const { data } = await api.get('/api/interview/history')
    return data
  },
  async getSession(id) {
    const { data } = await api.get(`/api/interview/sessions/${id}`)
    return data
  },
  async evaluate(sessionId, questionId, answer) {
    const { data } = await api.post(`/api/interview/${sessionId}/evaluate`, {
      question_id: questionId,
      answer,
    })
    return data
  },
}
