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
  mode: 'adaptive' | 'normal' | 'top'
}
// Untrusted old browser values are accepted only at the storage boundary.
interface StoredComicConfig {
  direction?: unknown
  imgFit?: unknown
  mode?: unknown
}
type ConfigUpdate =
  | ComicConfigProps
  | ((previous: ComicConfigProps) => ComicConfigProps)
const defaultComicConfig: ComicConfigProps = { direction: 'ltr', imgFit: true, mode: 'adaptive' }
function normalize(value: StoredComicConfig | null): ComicConfigProps {
  const mode = value?.mode === 'normal' || value?.mode === 'top' || value?.mode === 'adaptive'
    ? value.mode : value?.imgFit === false ? 'normal' : 'adaptive'
  return { direction: 'ltr', mode, imgFit: mode !== 'normal' }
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
    if (stored?.direction !== 'ltr' || stored?.imgFit !== config.imgFit || stored?.mode !== config.mode)
      setStored(config)
  }, [stored?.direction, stored?.imgFit, stored?.mode, config, setStored])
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
