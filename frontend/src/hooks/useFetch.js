import { useCallback, useEffect, useState } from 'react'

/** Small data-fetching helper with loading/error state and manual refresh. */
export function useFetch(fetcher, deps = []) {
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const refresh = useCallback(() => {
    let active = true
    setLoading(true)
    setError('')
    fetcher()
      .then((result) => active && setData(result))
      .catch((err) => active && setError(err))
      .finally(() => active && setLoading(false))
    return () => {
      active = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)

  useEffect(refresh, [refresh])

  return { data, loading, error, refresh, setData }
}
