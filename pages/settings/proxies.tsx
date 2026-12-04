import React, { useEffect, useState } from 'react'
import Layout from '@/components/Layout'
import Dialog from '@/components/GlassDialog'
import { axios } from '@/apis'
import { Alert, Box, Button, DialogActions, DialogContent, DialogContentText, DialogTitle, Divider, TextField, Typography } from '@mui/material'
import { serverSideTranslations } from 'next-i18next/serverSideTranslations'
type Entry = { id: string; name: string; url: string; authenticated: boolean }
type State = { active: string | null; entries: Entry[] }
export default function Proxies() {
  const [state, setState] = useState<State>({ active: null, entries: [] })
  const [ready, setReady] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [removing, setRemoving] = useState<Entry>()
  const [form, setForm] = useState({ name: '', url: '', username: '', password: '' })
  const load = async () => {
    setError('')
    try {
      const { data } = await axios.get('/ehentaiview/api/proxies')
      if (data.error) throw new Error()
      setState(data); setReady(true)
    } catch (_) { setError('无法读取代理配置，请重试') }
  }
  useEffect(() => { void load() }, [])
  const change = async (method: 'post' | 'put' | 'delete', path: string, body?: unknown) => {
    setBusy(true); setError('')
    try {
      const { data } = await axios.request({ method, url: '/ehentaiview/api/proxies' + path, data: body })
      if (data.error) throw new Error(data.message)
      setState(data); setRemoving(undefined)
      if (method === 'post') setForm({ name: '', url: '', username: '', password: '' })
    } catch (failure) {
      setError((failure as { response?: { data?: { message?: string } } }).response?.data?.message || '操作失败，请重试')
    } finally { setBusy(false) }
  }
  return <Layout title="代理">
    <Box sx={{ maxWidth: 560, mx: 'auto', p: 2 }}>
      <Typography variant="body2" color="textSecondary" sx={{ mb: 2 }}>代理由所有使用者共用。启用后用于后续请求，进行中的请求不受影响。</Typography>
      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
      {!ready ? <Button onClick={() => void load()}>重新读取配置</Button> : <>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, p: 1.5, borderRadius: 2, bgcolor: state.active === null ? 'action.selected' : undefined }}>
          <Typography sx={{ flex: 1 }}>不使用代理{state.active === null ? '（当前）' : ''}</Typography>
          {state.active !== null && <Button disabled={busy} onClick={() => void change('put', '/active', { id: null })}>切换</Button>}
        </Box>
        {state.entries.map(entry => <Box key={entry.id} sx={{ display: 'flex', alignItems: 'center', gap: 1, p: 1.5, borderBottom: 1, borderColor: 'divider', borderRadius: 2, bgcolor: state.active === entry.id ? 'action.selected' : undefined }}>
          <Box sx={{ flex: 1, minWidth: 0, overflowWrap: 'anywhere' }}>
            <Typography>{entry.name}{state.active === entry.id ? '（当前）' : ''}</Typography>
            <Typography variant="body2" color="textSecondary">{entry.url}{entry.authenticated ? ' · 已保存认证信息' : ''}</Typography>
          </Box>
          {state.active !== entry.id && <Button disabled={busy} onClick={() => void change('put', '/active', { id: entry.id })}>启用</Button>}
          <Button color="error" disabled={busy} onClick={() => setRemoving(entry)}>删除</Button>
        </Box>)}
        <Divider sx={{ my: 3 }} />
        <Box component="form" onSubmit={(event: React.FormEvent) => { event.preventDefault(); void change('post', '', form) }}>
          <TextField label="名称" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} required fullWidth margin="normal" disabled={busy} inputProps={{ maxLength: 80 }} />
          <TextField label="代理地址" placeholder="http://host:port" value={form.url} onChange={e => setForm({ ...form, url: e.target.value })} required fullWidth margin="normal" disabled={busy} autoComplete="off" helperText="支持 HTTP / HTTPS 代理" />
          <TextField label="用户名（可选）" value={form.username} onChange={e => setForm({ ...form, username: e.target.value })} fullWidth margin="normal" disabled={busy} autoComplete="off" />
          <TextField label="密码（可选）" type="password" value={form.password} onChange={e => setForm({ ...form, password: e.target.value })} fullWidth margin="normal" disabled={busy} autoComplete="new-password" />
          <Button type="submit" fullWidth variant="contained" disabled={busy || !form.name.trim() || !form.url.trim()} sx={{ mt: 2, minHeight: 44 }}>保存代理</Button>
        </Box>
      </>}
      <Dialog open={!!removing} onClose={() => !busy && setRemoving(undefined)}>
        <DialogTitle>删除 {removing?.name}？</DialogTitle>
        <DialogContent><DialogContentText>{removing?.id === state.active ? '删除当前代理后将改为直接连接。' : '删除此代理及其认证信息。'}</DialogContentText></DialogContent>
        <DialogActions><Button disabled={busy} onClick={() => setRemoving(undefined)}>取消</Button><Button color="error" disabled={busy} onClick={() => removing && void change('delete', '/' + removing.id)}>删除</Button></DialogActions>
      </Dialog>
    </Box>
  </Layout>
}
export async function getStaticProps({ locale }: { locale: string }) { return { props: { ...(await serverSideTranslations(locale)) } } }
