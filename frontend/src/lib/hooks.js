import { useCallback, useEffect, useRef, useState } from 'react'

/** Runs an async loader whenever deps change; ignores stale responses. */
export function useFetch(loader, deps = []) {
  const [state, setState] = useState({ data: null, loading: true, error: '' })
  const seq = useRef(0)
  const run = useCallback(() => {
    const id = ++seq.current
    setState((s) => ({ ...s, loading: true, error: '' }))
    loader()
      .then((data) => id === seq.current && setState({ data, loading: false, error: '' }))
      .catch((e) => id === seq.current && setState({ data: null, loading: false, error: e.message }))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)
  useEffect(() => { run() }, [run])
  return { ...state, reload: run }
}

export function useDebounced(value, ms = 350) {
  const [v, setV] = useState(value)
  useEffect(() => { const t = setTimeout(() => setV(value), ms); return () => clearTimeout(t) }, [value, ms])
  return v
}
