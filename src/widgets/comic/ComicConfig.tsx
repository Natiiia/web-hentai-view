import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
} from 'react'
import useEnhanceLocalStorageState from '@/hooks/useEnhanceLocalStorageState'
import { LOCAL_COMIC_CONFIG } from '@/constant'

export interface ComicConfigProps {
  direction: 'ltr'
  imgFit: boolean
}
// Untrusted old browser values are accepted only at the storage boundary.
interface StoredComicConfig {
  direction?: unknown
  imgFit?: unknown
}
type ConfigUpdate =
  | ComicConfigProps
  | ((previous: ComicConfigProps) => ComicConfigProps)
const defaultComicConfig: ComicConfigProps = { direction: 'ltr', imgFit: true }
function normalize(value: StoredComicConfig | null): ComicConfigProps {
  return {
    direction: 'ltr',
    imgFit: typeof value?.imgFit === 'boolean' ? value.imgFit : true,
  }
}
const ComicConfigContext = createContext<
  [ComicConfigProps, (value: ConfigUpdate) => void]
>([defaultComicConfig, () => {}])
const ComicConfig: React.FC = ({ children }) => {
  const [stored, setStored] = useEnhanceLocalStorageState<StoredComicConfig>(
    LOCAL_COMIC_CONFIG,
    defaultComicConfig
  )
  const config = useMemo(() => normalize(stored), [stored])
  useEffect(() => {
    if (stored?.direction !== 'ltr' || stored?.imgFit !== config.imgFit)
      setStored(config)
  }, [stored?.direction, stored?.imgFit, config, setStored])
  const setConfig = useCallback(
    (value: ConfigUpdate) => {
      setStored((previous) =>
        normalize(
          typeof value === 'function' ? value(normalize(previous)) : value
        )
      )
    },
    [setStored]
  )
  return (
    <ComicConfigContext.Provider value={[config, setConfig]}>
      {children}
    </ComicConfigContext.Provider>
  )
}
export default ComicConfig
export function useComicConfigState() {
  return useContext(ComicConfigContext)
}
