import { useEffect, useState } from 'react'
import { ApiError } from '../api/client'
import type { PageResult } from '../api/subscriptions'

// 서버에서 한 쪽씩 받아 오는 목록의 공통 처리: 조건(상태)·쪽 번호를 바꾸면 그 쪽만 다시 받아 온다
// 조건을 빠르게 바꾸면 응답이 뒤섞여 올 수 있어, 이미 다른 조건으로 넘어갔으면 늦게 온 응답은 버린다
export function usePagedList<T, S extends string>(
  load: (query: { status?: S; page: number; size: number }) => Promise<PageResult<T>>,
  size: number,
  errorMessage: string,
) {
  const [query, setQuery] = useState<{ status?: S; page: number }>({ page: 0 })
  const [result, setResult] = useState<PageResult<T> | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let ignore = false
    load({ ...query, size })
      .then((loaded) => {
        if (!ignore) {
          setResult(loaded)
          setError(null)
        }
      })
      .catch((e: unknown) => {
        if (!ignore) {
          setError(e instanceof ApiError ? e.message : errorMessage)
        }
      })
      .finally(() => {
        if (!ignore) {
          setLoading(false)
        }
      })
    return () => {
      ignore = true
    }
  }, [load, query, size, errorMessage])

  // 조건을 바꾸면서 '불러오는 중' 표시도 같이 켠다
  const change = (patch: Partial<{ status?: S; page: number }>) => {
    setLoading(true)
    setQuery((prev) => ({ ...prev, ...patch }))
  }

  return {
    items: result?.items ?? [],
    total: result?.totalElements ?? 0,
    page: query.page,
    loading,
    error,
    // 상태를 바꾸면 1쪽으로 돌아간다
    changeStatus: (status: S | undefined) => change({ status, page: 0 }),
    changePage: (page: number) => change({ page }),
  }
}
