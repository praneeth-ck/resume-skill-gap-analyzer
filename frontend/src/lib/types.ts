export interface User {
  id: string
  email: string
  full_name: string | null
  created_at: string
}

export interface Resume {
  id: string
  original_filename: string
  file_type: string
  file_size: number
  is_selected: boolean
  created_at: string
}

export interface ResumeDetail extends Resume {
  extracted_text: string
}

export type RequirementClassification =
  | 'mandatory'
  | 'preferred'
  | 'responsibility'
  | 'technical'
  | 'tool'
  | 'soft'
  | 'experience'
  | 'education'
  | 'certification'
  | 'other'

export interface Requirement {
  id: string
  name: string
  classification: RequirementClassification
  category: string | null
  details: string | null
  is_edited: boolean
}

export interface RequirementInput {
  name: string
  classification: RequirementClassification
  category: string | null
  details: string | null
}

export interface JobSummary {
  id: string
  title: string
  company: string | null
  created_at: string
  requirement_count: number
  mandatory_count: number
  preferred_count: number
}

export interface JobDetail {
  id: string
  title: string
  company: string | null
  description: string
  created_at: string
  updated_at: string
  requirements: Requirement[]
}

export interface CoverageMetric {
  value: number | null
  matched?: number | null
  total?: number | null
  explanation: string
}

export interface Metrics {
  skill_coverage: CoverageMetric
  weighted_coverage: CoverageMetric
  mandatory_coverage: CoverageMetric
  preferred_coverage: CoverageMetric
  semantic_evidence_coverage: {
    direct_match_count: number
    related_evidence_count: number
    note: string
  }
  overall_estimate: number | null
  overall_explanation: string
  disclaimer: string
}

export type SkillClassification =
  | 'direct_match'
  | 'related_evidence'
  | 'not_detected'
  | 'needs_review'

export interface AnalysisSkill {
  id: string
  requirement_id: string | null
  skill_name: string
  category: string | null
  requirement_classification: RequirementClassification
  classification: SkillClassification
  resume_evidence: string
  job_evidence: string
  explanation: string
  confidence: 'high' | 'medium' | 'low'
  suggested_action: string
}

export interface AnalysisSummary {
  id: string
  resume_id: string
  job_id: string
  resume_filename: string
  job_title: string
  job_company: string | null
  version: number
  revision_of_id: string | null
  semantic_similarity_score: number
  overall_estimate: number | null
  weighted_coverage: number | null
  mandatory_coverage: number | null
  preferred_coverage: number | null
  direct_matches: number
  related_evidence: number
  not_detected: number
  needs_review: number
  created_at: string
}

export interface AnalysisDetail extends AnalysisSummary {
  semantic_similarity_explanation: string
  metrics: Metrics
  summary: {
    overall_assessment?: string
    key_strengths?: string[]
    critical_gaps?: string[]
    document_truncated?: boolean
    disclaimer?: string
  }
  model_name: string
  skills: AnalysisSkill[]
}

export interface TrendPoint {
  id: string
  created_at: string
  overall_estimate: number | null
  weighted_coverage: number | null
  mandatory_coverage: number | null
  job_title: string
}

export interface Dashboard {
  total_resumes: number
  total_jobs: number
  total_analyses: number
  latest_analysis: AnalysisSummary | null
  category_distribution: Array<{ category: string; count: number }>
  trend: TrendPoint[]
  recent_analyses: AnalysisSummary[]
  recent_learning_activity: Array<{
    topic_title: string
    roadmap_title: string
    completed_at: string | null
  }>
}

export interface AIStatus {
  enabled: boolean
  configured: boolean
  available: boolean
  model: string
  message: string
}

export interface SuggestionReview {
  id: string
  item_key: string
  status: 'pending' | 'accepted' | 'rejected' | 'edited'
  edited_text: string | null
}

export interface AIResult {
  id: string
  result_type: string
  title: string
  payload: Record<string, any>
  model_name: string
  analysis_id: string | null
  resume_id: string | null
  job_id: string | null
  created_at: string
  reviews: SuggestionReview[]
}

export interface LearningResource {
  title: string
  url: string | null
  search_query: string | null
}

export interface RoadmapTopic {
  id: string
  title: string
  description: string
  learning_objective: string
  resources: LearningResource[]
  estimated_duration: string
  order_index: number
  completed: boolean
  completed_at: string | null
}

export interface RoadmapPhase {
  id: string
  title: string
  description: string
  order_index: number
  learning_objectives: string[]
  exercises: string[]
  practical_projects: string[]
  resources: LearningResource[]
  estimated_duration: string
  completion_criteria: string
  topics: RoadmapTopic[]
}

export interface RoadmapSummary {
  id: string
  title: string
  description: string
  analysis_id: string | null
  created_at: string
  total_topics: number
  completed_topics: number
  progress_percent: number
}

export interface Roadmap extends RoadmapSummary {
  phases: RoadmapPhase[]
  disclaimer: string
}

export interface InterviewQuestion {
  id: string
  category: string
  question: string
  rationale: string
  order_index: number
}

export interface InterviewAnswer {
  id: string
  question_id: string
  answer_text: string
  strengths: string[]
  improvements: string[]
  technical_accuracy: string
  missing_points: string[]
  suggested_structure: string[]
  follow_up_topics: string[]
  evaluated_at: string | null
}

export interface InterviewSession {
  id: string
  title: string
  status: string
  analysis_id: string | null
  created_at: string
  question_count: number
  answered_count: number
  questions: InterviewQuestion[]
  answers: InterviewAnswer[]
  disclaimer: string
}

export interface InterviewHistoryItem {
  id: string
  title: string
  status: string
  analysis_id: string | null
  created_at: string
  question_count: number
  answered_count: number
}

export const CLASSIFICATION_LABELS: Record<SkillClassification, string> = {
  direct_match: 'Direct match',
  related_evidence: 'Related evidence',
  not_detected: 'Not detected',
  needs_review: 'Needs review',
}

export const REQUIREMENT_LABELS: Record<RequirementClassification, string> = {
  mandatory: 'Mandatory skill',
  preferred: 'Preferred skill',
  responsibility: 'Responsibility',
  technical: 'Technical qualification',
  tool: 'Tool or technology',
  soft: 'Soft skill',
  experience: 'Experience requirement',
  education: 'Education requirement',
  certification: 'Certification',
  other: 'Other requirement',
}
