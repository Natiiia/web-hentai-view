import Layout from '@/components/Layout'
import { axios } from '@/apis'
import {
  Alert,
  Box,
  Button,
  Divider,
  TextField,
  Typography,
} from '@mui/material'
import { serverSideTranslations } from 'next-i18next/serverSideTranslations'
import React, { useEffect, useState } from 'react'

const CookiesSetting = () => {
  const [member, setMember] = useState('')
  const [hash, setHash] = useState('')
  const [igneous, setIgneous] = useState('')
  const [raw, setRaw] = useState('')
  const [savedMember, setSavedMember] = useState('')
  const [hasIgneous, setHasIgneous] = useState(false)
  const [ready, setReady] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const load = async () => {
    setError('')
    try {
      const { data } = await axios.get('/ehentaiview/api/user/cookies', {
        timeout: 10000,
      })
      if (data.error) throw new Error('读取失败')
      setMember(data.ipb_member_id)
      setSavedMember(data.ipb_member_id)
      setHasIgneous(data.hasIgneous)
      setReady(true)
    } catch (_) {
      setError('无法读取 Cookies 设置，请重试')
    }
  }
  useEffect(() => {
    void load()
  }, [])
  const importCookies = () => {
    const values: Record<string, string> = {}
    raw
      .replace(/^\s*cookie\s*:\s*/i, '')
      .split(/[;\r\n]+/)
      .forEach((part) => {
        const separator = part.indexOf('=')
        if (separator > 0)
          values[part.slice(0, separator).trim()] = part
            .slice(separator + 1)
            .trim()
      })
    if (!values.ipb_member_id || !values.ipb_pass_hash) {
      setError('整段 Cookie 中需要包含 ipb_member_id 和 ipb_pass_hash')
      return
    }
    setMember(values.ipb_member_id)
    setHash(values.ipb_pass_hash)
    setIgneous(values.igneous || '')
    setRaw('')
    setError('')
  }
  const save = async (event: React.FormEvent) => {
    event.preventDefault()
    setSaving(true)
    setError('')
    try {
      const { data } = await axios.put(
        '/ehentaiview/api/user/cookies',
        {
          ipb_member_id: member,
          ipb_pass_hash: hash,
          igneous,
          keepIgneous:
            hasIgneous && !hash && member === savedMember && !igneous,
        },
        { timeout: 15000 }
      )
      if (data.error) throw new Error(data.message)
      setHash('')
      setIgneous('')
      setRaw('')
      try {
        localStorage.removeItem('cookie')
      } catch (_) {}
      // A full reload also discards account-specific SWR state and pending position writes.
      window.location.reload()
    } catch (failure) {
      const message = (
        failure as { response?: { data?: { message?: string } } }
      ).response?.data?.message
      setError(message || 'Cookies 保存失败，请重试')
      setSaving(false)
    }
  }
  return (
    <Layout title="Cookies">
      <Box
        component="form"
        onSubmit={save}
        sx={{ maxWidth: 560, mx: 'auto', p: 2 }}
      >
        <Typography variant="body2" color="textSecondary" sx={{ mb: 2 }}>
          保存后，所有设备将使用这组 Cookies 访问 E-Hentai。
        </Typography>
        {savedMember && (
          <Alert severity="success" sx={{ mb: 2 }}>
            已配置账号 {savedMember}，保存后立即生效
          </Alert>
        )}
        {error && (
          <Alert severity="error" sx={{ mb: 2 }}>
            {error}
          </Alert>
        )}
        {!ready ? (
          <Button onClick={() => void load()}>重新读取设置</Button>
        ) : (
          <>
            <TextField
              label="ipb_member_id"
              value={member}
              onChange={(event) => setMember(event.target.value)}
              required
              fullWidth
              margin="normal"
              inputProps={{ inputMode: 'numeric' }}
              disabled={saving}
              autoComplete="off"
            />
            <TextField
              label="ipb_pass_hash"
              type="password"
              value={hash}
              onChange={(event) => setHash(event.target.value)}
              required={!savedMember || member !== savedMember}
              fullWidth
              margin="normal"
              disabled={saving}
              autoComplete="new-password"
              helperText={
                savedMember && member === savedMember
                  ? '已保存的密钥不回显；留空保留原值'
                  : '填写 Cookie 中的 ipb_pass_hash'
              }
            />
            <TextField
              label="igneous（可选）"
              type="password"
              value={igneous}
              onChange={(event) => setIgneous(event.target.value)}
              fullWidth
              margin="normal"
              disabled={saving}
              autoComplete="new-password"
              helperText={
                hasIgneous && !hash && member === savedMember
                  ? '已保存；留空保留原值'
                  : '不需要时留空'
              }
            />
            <Button
              type="submit"
              variant="contained"
              fullWidth
              disabled={saving}
              sx={{ mt: 2, minHeight: 44 }}
            >
              {saving ? '正在保存…' : '保存并使用'}
            </Button>
            <Divider sx={{ my: 3 }} />
            <Typography variant="body2" color="textSecondary">
              也可以粘贴完整 Cookie，填入上方表单后保存。
            </Typography>
            <TextField
              label="完整 Cookie"
              value={raw}
              onChange={(event) => setRaw(event.target.value)}
              multiline
              minRows={3}
              maxRows={6}
              fullWidth
              margin="normal"
              disabled={saving}
              autoComplete="off"
              inputProps={{ spellCheck: false }}
            />
            <Button onClick={importCookies} disabled={saving || !raw.trim()}>
              填入表单
            </Button>
          </>
        )}
      </Box>
    </Layout>
  )
}
export default CookiesSetting
export async function getStaticProps({ locale }: { locale: string }) {
  return { props: { ...(await serverSideTranslations(locale)) } }
}
