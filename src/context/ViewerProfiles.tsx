import { useThemeState } from '@/theme'
import React, { createContext, useContext, useEffect, useState, useRef } from 'react'
import { Alert, Box, Button, Paper, TextField, Typography } from '@mui/material'
import CircularProgress from '@/components/GlassSpinner'
import { useRouter } from 'next/router'
import { axios } from '@/apis'
import { ViewerProfile, profileId, selectProfile } from '@/utils/viewerProfile'
interface ProfilesContext {
  profiles: ViewerProfile[]
  current?: ViewerProfile
  refresh: () => Promise<void>
}
const Context = createContext<ProfilesContext>({
  profiles: [],
  refresh: async () => {},
})
export const useViewerProfiles = () => useContext(Context)
const ViewerProfiles: React.FC = ({ children }) => {
  const router = useRouter()
  const themeDispatch = useThemeState()
  const [profiles, setProfiles] = useState<ViewerProfile[]>([])
  const [current, setCurrent] = useState<ViewerProfile>()
  const [loading, setLoading] = useState(true)
  const [needsSelection, setNeedsSelection] = useState(false)
  const pendingRefresh = useRef<Promise<void> | null>(null)
  const [name, setName] = useState('')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const choose = (profile: ViewerProfile) => {
    const previous = profileId()
    selectProfile(profile)
    if (previous && previous !== profile.id) {
      window.location.reload()
      return
    }
    setNeedsSelection(false)
    setCurrent(profile)
    themeDispatch({ type: "CHANGE", payload: { paletteType: profile.themeMode || "mono-light" } })
  }
  const loadProfiles = async () => {
    setLoading(true)
    try {
      const { data } = await axios.get('/ehentaiview/api/profiles', {
        timeout: 10000,
      })
      if (data.error || !Array.isArray(data.profiles)) throw new Error()
      setProfiles(data.profiles)
      const found = data.profiles.find(
        (item: ViewerProfile) => item.id === profileId()
      )
      if (found) choose(found)
      else {
        setNeedsSelection(true)
        setCurrent(undefined)
        themeDispatch({ type: "CHANGE", payload: { paletteType: "mono-light" } })
      }
      setError('')
    } catch (_) {
      setError('无法读取使用者，请重试')
    } finally {
      setLoading(false)
    }
  }
  const refresh = () => {
    if (pendingRefresh.current) return pendingRefresh.current
    const request = loadProfiles().finally(() => { pendingRefresh.current = null })
    pendingRefresh.current = request
    return request
  }
  useEffect(() => {
    void refresh()
    const onFocus = () => {
      void refresh()
    }
    const onRequired = () => {
      // Keep the validated page mounted until the NAS confirms selection is needed.
      void refresh()
    }
    window.addEventListener('focus', onFocus)
    window.addEventListener('viewer-profile-required', onRequired)
    return () => {
      window.removeEventListener('focus', onFocus)
      window.removeEventListener('viewer-profile-required', onRequired)
    }
  }, [])
  const add = async (event: React.FormEvent) => {
    event.preventDefault()
    setSaving(true)
    setError('')
    try {
      const { data } = await axios.post(
        '/ehentaiview/api/profiles',
        { name },
        { timeout: 10000 }
      )
      if (data.error) throw new Error()
      setProfiles((old) => [...old, data.profile])
      choose(data.profile)
      setName('')
    } catch (failure) {
      setError(
        (failure as { response?: { data?: { message?: string } } }).response
          ?.data?.message || '添加失败，请重试'
      )
    } finally {
      setSaving(false)
    }
  }
  const bypass =
    router.pathname === '/settings/cookies' || router.pathname === '/signin'
  return (
    <Context.Provider value={{ profiles, current, refresh }}>
      {current || bypass ? (
        children
      ) : loading || !needsSelection ? (
        <Box sx={{ minHeight: '100dvh', display: 'grid', placeItems: 'center', p: 2 }}>
          {error && !loading ? (
            <Alert severity="error">
              加载失败，请重试
              <Button onClick={() => void refresh()}>重试</Button>
            </Alert>
          ) : <CircularProgress size={24} aria-label="加载中" />}
        </Box>
      ) : (
        <Box
          sx={{
            minHeight: '100vh',
            display: 'grid',
            placeItems: 'center',
            p: 2,
          }}
        >
          <Paper sx={{ width: '100%', maxWidth: 400, p: 3, borderRadius: 3 }}>
            <Typography variant="h6" sx={{ mb: 1 }}>
              谁在使用？
            </Typography>
            <Typography variant="body2" color="textSecondary" sx={{ mb: 3 }}>
              选择后会记住这台浏览器，下次直接进入。
            </Typography>
            {error && (
              <Alert severity="error" sx={{ mb: 2 }}>
                {error}
                <Button onClick={() => void refresh()}>重试</Button>
              </Alert>
            )}
            {loading ? (
              <CircularProgress size={24} />
            ) : (
              <>
                <Box sx={{ display: 'grid', gap: 1, mb: 3 }}>
                  {profiles.map((profile) => (
                    <Button
                      key={profile.id}
                      variant="outlined"
                      onClick={() => choose(profile)}
                      sx={{ minHeight: 48, overflowWrap: 'anywhere' }}
                    >
                      {profile.name}
                    </Button>
                  ))}
                </Box>
                <Box component="form" onSubmit={add}>
                  <TextField
                    label="新使用者的名字"
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                    inputProps={{ maxLength: 40 }}
                    required
                    fullWidth
                    size="small"
                    disabled={saving}
                  />
                  <Button
                    type="submit"
                    fullWidth
                    variant="contained"
                    sx={{ mt: 1.5, minHeight: 44 }}
                    disabled={saving || !name.trim()}
                  >
                    {saving ? '正在添加…' : '添加并进入'}
                  </Button>
                </Box>
              </>
            )}
          </Paper>
        </Box>
      )}
    </Context.Provider>
  )
}
export default ViewerProfiles
