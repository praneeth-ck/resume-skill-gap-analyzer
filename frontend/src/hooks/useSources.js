import { useFetch } from './useFetch'
import { resumeApi } from '../api/resumeApi'
import { jobApi } from '../api/jobApi'

/** Loads the current user's resumes and jobs for AI feature selectors. */
export function useSources() {
  return useFetch(async () => {
    const [resumes, jobs] = await Promise.all([resumeApi.list(), jobApi.list()])
    return { resumes: resumes.items, jobs: jobs.items }
  }, [])
}
