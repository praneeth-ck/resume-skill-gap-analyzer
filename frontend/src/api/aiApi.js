import { api } from './axios'

export const aiApi = {
  async status() {
    const { data } = await api.get('/api/ai/status')
    return data
  },
  async semanticAnalysis(payload) {
    const { data } = await api.post('/api/ai/semantic-analysis', payload)
    return data
  },
  async explanations(analysisId) {
    const { data } = await api.post('/api/ai/explanations', { analysis_id: analysisId })
    return data
  },
  async recommendations(payload) {
    const { data } = await api.post('/api/ai/recommendations', payload)
    return data
  },
  async resumeImprovements(payload) {
    const { data } = await api.post('/api/ai/resume-improvements', payload)
    return data
  },
  async sectionAnalysis(resumeId) {
    const { data } = await api.post('/api/ai/resume-section-analysis', { resume_id: resumeId })
    return data
  },
  async listResults(kind) {
    const { data } = await api.get('/api/ai/results', { params: kind ? { kind } : {} })
    return data
  },
  async getResult(id) {
    const { data } = await api.get(`/api/ai/results/${id}`)
    return data
  },
  async reviewSuggestion(resultId, itemKey, review) {
    const { data } = await api.put(
      `/api/ai/results/${resultId}/suggestions/${encodeURIComponent(itemKey)}/review`,
      review,
    )
    return data
  },
}
