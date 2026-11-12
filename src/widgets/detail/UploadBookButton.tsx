import Dialog from '@/components/GlassDialog'
import React, { useRef, useState } from 'react'
import { Alert, Box, Button, DialogActions, DialogContent, DialogTitle, LinearProgress, MenuItem, TextField, Typography } from '@mui/material'
import { Upload as UploadRounded } from '@/components/StrokeIcons'
import { axios } from '@/apis'
import { validateUploadFiles } from '../../../shared/uploadFiles'

export default function UploadBookButton({
  onUploaded,
}: {
  onUploaded: () => void | Promise<void>
}) {
  const [open, setOpen] = useState(false)
  const [title, setTitle] = useState('')
  const [files, setFiles] = useState<File[]>([])
  const [custom, setCustom] = useState(false)
  const [direction, setDirection] = useState<'left' | 'right'>('left')
  const [digits, setDigits] = useState(3)
  const naming = custom ? { direction, digits } : null
  const resetSelection = () => {
    setFiles([])
    setError('')
  }
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [completed, setCompleted] = useState(0)
  const pending = useRef(false)
  const input = useRef<HTMLInputElement>(null)
  const choose = (list: FileList | null) => {
    setError('')
    try {
      const values = Array.from(list || [])
      const ordered = validateUploadFiles(
        values.map((file) => ({ name: file.name, size: file.size })),
        naming
      )
      const names = new Map(values.map((file) => [file.name, file]))
      setFiles(ordered.map((file) => names.get(file.name)!))
    } catch (failure) {
      setFiles([])
      setError(failure instanceof Error ? failure.message : '文件名校验失败')
    }
    if (input.current) input.current.value = ''
  }
  const upload = async () => {
    if (pending.current) return
    setError('')
    if (!title.trim() || title.trim().length > 200) {
      setError('请输入 1–200 字的书名')
      return
    }
    if (!files.length) {
      setError('请选择图片')
      return
    }
    pending.current = true
    setBusy(true)
    setCompleted(0)
    let id = ''
    try {
      const { data: session } = await axios.post(
        '/ehentaiview/api/downloads/uploads',
        {
          title: title.trim(),
          naming,
          files: files.map((file) => ({ name: file.name, size: file.size })),
        },
        { timeout: 15000 }
      )
      if (session.error) throw new Error(session.message)
      id = session.id
      for (let index = 0; index < files.length; index++) {
        const { data } = await axios.put(
          `/ehentaiview/api/downloads/uploads/${id}/pages/${index + 1}`,
          files[index],
          {
            headers: { 'Content-Type': 'application/octet-stream' },
            timeout: 300000,
          }
        )
        if (data.error) throw new Error(data.message)
        setCompleted(data.completed)
      }
      const { data } = await axios.post(
        `/ehentaiview/api/downloads/uploads/${id}/finish`,
        {},
        { timeout: 300000 }
      )
      if (data.error) throw new Error(data.message)
      id = ''
      setOpen(false)
      setTitle('')
      setFiles([])
      await onUploaded()
    } catch (failure) {
      const response = (
        failure as { response?: { data?: { message?: string } } }
      ).response
      setError(
        response?.data?.message ||
          (failure instanceof Error ? failure.message : '上传失败，请重试')
      )
      if (id)
        await axios
          .delete(`/ehentaiview/api/downloads/uploads/${id}`, {
            timeout: 15000,
          })
          .catch(() => {})
    } finally {
      pending.current = false
      setBusy(false)
    }
  }
  return (
    <>
      <Button
        aria-label="上传图片书籍"
        data-bubble-action="upload"
        variant="contained"
        color="info"
        disableElevation
        size="small"
        sx={{
          minHeight: 22,
          height: 22,
          minWidth: 44,
          px: 1,
          borderRadius: '6px',
          fontSize: 11,
          lineHeight: '22px',
          '& .MuiButton-startIcon': {
            ml: 0,
            mr: 0.5,
            '& svg': { fontSize: 14 },
          },
        }}
        startIcon={<UploadRounded />}
        onClick={() => {
          setError('')
          setOpen(true)
        }}
      >
        <span className="mobile-control-label">上传</span>
      </Button>
      <Dialog
        open={open}
        onClose={() => {
          if (!busy) setOpen(false)
        }}
        fullWidth
        maxWidth="xs"
      >
        <DialogTitle>上传图片书籍</DialogTitle>
        <DialogContent>
          <TextField
            autoFocus
            fullWidth
            label="书名"
            value={title}
            disabled={busy}
            onChange={(event) => setTitle(event.target.value)}
            inputProps={{ maxLength: 200 }}
            margin="dense"
          />
          <Typography variant="body2" color="textSecondary" sx={{ mt: 1 }}>
            {custom
              ? '按下方自定义规则提取文件名序号。'
              : '文件名须为从 1 开始的连续数字序号，可用 1、0001、00001 等形式。'}
            忽略前导零，不能缺号或重复。仅支持静态图片。
          </Typography>
          <input
            ref={input}
            type="file"
            multiple
            accept=".webp,.jpg,.jpeg,.png,.gif,.bmp,.tif,.tiff,.avif,.jxl"
            hidden
            onChange={(event) => choose(event.target.files)}
          />
          <Button
            sx={{ mt: 1 }}
            variant="outlined"
            disabled={busy || !title.trim()}
            onClick={() => input.current?.click()}
          >
            选择图片{files.length ? `（${files.length} 张）` : ''}
          </Button>
          <Button
            sx={{ mt: 1, ml: 1 }}
            variant={custom ? 'contained' : 'outlined'}
            disabled={busy}
            onClick={() => {
              setCustom(!custom)
              resetSelection()
            }}
          >
            自定义
          </Button>
          {custom && (
            <Box sx={{ display: 'flex', gap: 1, mt: 1.5 }}>
              <TextField
                select
                size="small"
                label="取序号方向"
                value={direction}
                disabled={busy}
                sx={{ flex: 1 }}
                onChange={(event) => {
                  setDirection(event.target.value as 'left' | 'right')
                  resetSelection()
                }}
              >
                <MenuItem value="left">左至右</MenuItem>
                <MenuItem value="right">右至左</MenuItem>
              </TextField>
              <TextField
                select
                size="small"
                label="位数"
                value={digits}
                disabled={busy}
                sx={{ flex: 1 }}
                onChange={(event) => {
                  setDigits(Number(event.target.value))
                  resetSelection()
                }}
              >
                {[2, 3, 4].map((value) => (
                  <MenuItem key={value} value={value}>
                    {value}
                  </MenuItem>
                ))}
              </TextField>
            </Box>
          )}
          {custom && (
            <Typography
              variant="caption"
              color="textSecondary"
              sx={{ display: 'block', mt: 1 }}
            >
              从文件名{direction === 'left' ? '左侧' : '右侧'}取 {digits}{' '}
              位数字（不含扩展名），仍须从 1
              开始连续。更改规则后请重新选择图片。
            </Typography>
          )}
          <Typography
            variant="caption"
            color="textSecondary"
            sx={{ display: 'block', mt: 1 }}
          >
            非 WebP 图片转换为约 300 KB 的
            WebP，小图不刻意放大。封面按第一页自动生成。
          </Typography>
          {busy && (
            <Box sx={{ mt: 2 }}>
              <Typography variant="body2">
                正在上传并处理 {completed}/{files.length} 张，请保持页面打开
              </Typography>
              <LinearProgress
                variant="determinate"
                value={files.length ? (completed * 100) / files.length : 0}
                sx={{ mt: 1 }}
              />
            </Box>
          )}
          {error && (
            <Alert severity="error" sx={{ mt: 2 }}>
              {error}
            </Alert>
          )}
        </DialogContent>
        <DialogActions>
          <Button disabled={busy} onClick={() => setOpen(false)}>
            取消
          </Button>
          <Button
            variant="contained"
            disabled={busy || !files.length || !title.trim()}
            onClick={() => void upload()}
          >
            {busy ? '处理中…' : '开始上传'}
          </Button>
        </DialogActions>
      </Dialog>
    </>
  )
}
