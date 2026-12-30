import { useMemo } from 'react'
import { useData } from '../../store/useApp'
import { jobState, waitingItems } from './status'

export function useWork() {
  const jobs = useData((data) => data.jobs)
  const conversations = useData((data) => data.conversations)
  const workflows = useData((data) => data.workflows)
  return useMemo(() => {
    const listed = jobs.flatMap((job) => {
      const state = jobState(job, { conversations })
      return state ? [{ job, state }] : []
    })
    return { jobs: listed, waiting: waitingItems({ conversations, workflows }) }
  }, [jobs, conversations, workflows])
}

export function useWorkSummary() {
  const { jobs, waiting } = useWork()
  return { running: jobs.filter(({ state }) => state === 'running').length, waiting: waiting.length }
}
