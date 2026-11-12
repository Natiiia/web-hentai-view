import BubbleReveal from './BubbleReveal'
import { bubbleMotion } from './mobileGlass'
import { glassDialogSurface, BUBBLE_RADIUS } from './mobileGlass'
import {
  Box,
  Badge,
  Button,
  Divider,
  Drawer,
  FormControl,
  IconButton,
  InputLabel,
  MenuItem,
  Select,
  Slider,
  Typography,
} from '@mui/material'
import { Theme } from '@mui/material/styles'
import makeStyles from '@mui/styles/makeStyles'
import createStyles from '@mui/styles/createStyles'
import { Tune as TuneRounded } from '@/components/StrokeIcons'
import { Close as CloseRounded } from '@/components/StrokeIcons'
import React, { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'next-i18next'
import {
  FilterDraft,
  GalleryFilters,
  useGalleryFilters,
} from '@/context/GalleryFilters'
import { GALLERY_CATEGORIES } from './GalleryCategoryBadge'

// Keep category hues recognizable without the former saturated solid fills.
const filterCategoryColor = (hex: string) => {
  const rgb = hex.replace('#', '').match(/.{2}/g)!.map(value => parseInt(value, 16))
  const gray = rgb[0] * .2126 + rgb[1] * .7152 + rgb[2] * .0722
  return `rgb(${rgb.map(channel => Math.round((gray * .65 + channel * .35) * .45 + 236 * .55)).join(',')})`
}
const useStyles = makeStyles((theme: Theme) =>
  createStyles({
    paper: {
      width: '100%',
      maxWidth: 560,
      margin: '0 auto',
      borderRadius: BUBBLE_RADIUS,
      paddingBottom: 'env(safe-area-inset-bottom, 0px)',
      maxHeight: '90vh',
    },
    header: {
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      padding: '12px 16px',
    },
    body: {
      padding: '8px 24px 20px',
      overflowY: 'auto',
      flex: '1 1 auto',
      minHeight: 0,
    },
    inputs: {
      display: 'grid',
      gridTemplateColumns: '1fr 1fr',
      gap: 16,
      marginTop: 16,
    },
    selection: { marginTop: 24 },
    footer: {
      display: 'flex',
      justifyContent: 'space-between',
      gap: 12,
      padding: '12px 20px',
      flexShrink: 0,
      borderTop: `1px solid ${theme.palette.divider}`,
    },
    actions: { display: 'flex', justifyContent: 'space-between', marginTop: 8 },
    categoryGrid: {
      display: 'grid',
      gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
      gap: 8,
      marginTop: 12,
    },
    categoryButton: {
      display: 'inline-flex',
      alignItems: 'center',
      justifyContent: 'center',
      textAlign: 'center',
      lineHeight: '18px',
      boxSizing: 'border-box',
      minWidth: 0,
      minHeight: 44,
      padding: '8px 4px',
      border: '1px solid transparent',
      borderRadius: 16,
      font: 'inherit',
      fontSize: 12,
      fontWeight: 500,
      cursor: 'pointer',
      background: theme.palette.action.hover,
      color: theme.palette.text.secondary,
      touchAction: 'manipulation',
      '&:focus-visible': {
        outline: `2px solid ${theme.palette.text.primary}`,
        outlineOffset: -3,
      },
      '&:disabled': { opacity: 0.6, cursor: 'default' },
    },
    message: { marginTop: 12, fontSize: 12 },
  })
)
const STEPS = Array.from({ length: 11 }, (_, index) => index / 2)
const initialDraft: FilterDraft = {
  minRating: 0,
  maxRating: 5,
  categories: GALLERY_CATEGORIES.map((category) => category.id),
}

const GalleryFilterButton = () => {
  const {
    settings,
    ready,
    error: loadError,
    refresh,
    save,
    accept,
  } = useGalleryFilters()
  const [t] = useTranslation()
  const classes = useStyles()
  const [open, setOpen] = useState(false)
  const [draft, setDraft] = useState<FilterDraft>(initialDraft)
  const [revision, setRevision] = useState(0)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')
  const dirty = useRef(false)
  const updateDraft = (value: React.SetStateAction<FilterDraft>) => {
    dirty.current = true
    setDraft(value)
  }
  useEffect(() => {
    if (open && !dirty.current && ready) {
      setDraft({
        minRating: settings.minRating,
        maxRating: settings.maxRating,
        categories: [...settings.categories],
      })
      setRevision(settings.revision)
    }
  }, [open, ready, settings])
  const active =
    settings.minRating > 0 ||
    settings.maxRating < 5 ||
    settings.categories.length !== GALLERY_CATEGORIES.length
  const launch = () => {
    dirty.current = false
    setDraft({
      minRating: settings.minRating,
      maxRating: settings.maxRating,
      categories: [...settings.categories],
    })
    setRevision(settings.revision)
    setMessage('')
    setOpen(true)
    void refresh()
  }
  const apply = async () => {
    setSaving(true)
    setMessage('')
    try {
      await save(draft, revision)
      setOpen(false)
    } catch (error) {
      const response = (
        error as {
          response?: { data?: { settings?: GalleryFilters; code?: string } }
        }
      ).response?.data
      if (response?.code === 'FILTER_CHANGED' && response.settings) {
        accept(response.settings)
        dirty.current = false
        setDraft({
          minRating: response.settings.minRating,
          maxRating: response.settings.maxRating,
          categories: [...response.settings.categories],
        })
        setRevision(response.settings.revision)
        setMessage(t('Filters.Conflict'))
      } else setMessage(t('Filters.SaveFailed'))
    } finally {
      setSaving(false)
    }
  }
  return (
    <>
      <IconButton
        color="inherit"
        aria-label={t('Filters.Title')}
        onClick={launch}
      >
        <Badge color="primary" variant="dot" invisible={!active}>
          <TuneRounded />
        </Badge>
      </IconButton>
      <Drawer
        anchor="bottom"
        transitionDuration={{ enter: 0, exit: bubbleMotion.exit }}
        open={open}
        onClose={() => {
          if (!saving) setOpen(false)
        }}
        ModalProps={{ BackdropProps: { invisible: true } }}
        PaperProps={{
          className: classes.paper,
          elevation: 0,
          sx: (theme) => ({
            ...glassDialogSurface(theme),
          }),
        }}
      >
        <BubbleReveal vertical visible={open}>
        <Box sx={{ display: 'flex', flexDirection: 'column', minHeight: 0, overflow: 'hidden' }}>
        <div className={classes.header}>
          <Typography variant="h6">{t('Filters.Title')}</Typography>
          <IconButton
            aria-label={t('Filters.Close')}
            disabled={saving}
            onClick={() => setOpen(false)}
          >
            <CloseRounded />
          </IconButton>
        </div>
        <Divider />
        <div className={classes.body}>
          <Typography sx={{ mt: 2, fontWeight: 600 }}>
            {t('Filters.Rating')}
          </Typography>
          <Slider
            min={0}
            max={5}
            step={0.5}
            disableSwap
            value={[draft.minRating, draft.maxRating]}
            valueLabelDisplay="auto"
            disabled={saving || !ready}
            marks={[
              { value: 0, label: '0' },
              { value: 5, label: '5' },
            ]}
            getAriaLabel={(index) =>
              t(index === 0 ? 'Filters.Min' : 'Filters.Max')
            }
            onChange={(_, value) => {
              const [minRating, maxRating] = value as number[]
              updateDraft((old) => ({ ...old, minRating, maxRating }))
            }}
          />
          <div className={classes.inputs}>
            {(['minRating', 'maxRating'] as const).map((key, index) => (
              <FormControl fullWidth size="small" key={key}>
                <InputLabel id={`rating-${key}`}>
                  {t(index === 0 ? 'Filters.Min' : 'Filters.Max')}
                </InputLabel>
                <Select
                  labelId={`rating-${key}`}
                  value={draft[key]}
                  label={t(index === 0 ? 'Filters.Min' : 'Filters.Max')}
                  disabled={saving || !ready}
                  onChange={(event) => {
                    const value = Number(event.target.value)
                    updateDraft((old) => ({
                      ...old,
                      [key]: value,
                      ...(index === 0
                        ? { maxRating: Math.max(value, old.maxRating) }
                        : { minRating: Math.min(value, old.minRating) }),
                    }))
                  }}
                >
                  {STEPS.map((value) => (
                    <MenuItem value={value} key={value}>
                      {value.toFixed(1)}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
            ))}
          </div>
          <div className={classes.selection}>
            <Typography id="gallery-category-filter" sx={{ fontWeight: 600 }}>
              {t('Filters.Categories')}
            </Typography>
            <div
              className={classes.categoryGrid}
              role="group"
              aria-labelledby="gallery-category-filter"
            >
              {GALLERY_CATEGORIES.map((category) => {
                const selected = draft.categories.includes(category.id)
                return (
                  <button
                    type="button"
                    key={category.id}
                    className={classes.categoryButton}
                    aria-pressed={selected}
                    disabled={saving || !ready}
                    style={
                      selected
                        ? {
                            background: filterCategoryColor(category.color),
                            color: '#505050',
                          }
                        : undefined
                    }
                    onClick={() =>
                      updateDraft((old) => ({
                        ...old,
                        categories: old.categories.includes(category.id)
                          ? old.categories.filter((id) => id !== category.id)
                          : [...old.categories, category.id],
                      }))
                    }
                  >
                    {category.id}
                  </button>
                )
              })}
            </div>
          </div>
          <div className={classes.actions}>
            <Button
              size="small"
              disabled={saving || !ready}
              onClick={() =>
                updateDraft((old) => ({
                  ...old,
                  categories: GALLERY_CATEGORIES.map((category) => category.id),
                }))
              }
            >
              {t('Filters.SelectAll')}
            </Button>
            <Button
              size="small"
              disabled={saving || !ready}
              onClick={() => updateDraft((old) => ({ ...old, categories: [] }))}
            >
              {t('Filters.SelectNone')}
            </Button>
          </div>
          {(message || loadError) && (
            <Typography color="error" className={classes.message} role="alert">
              {message || t('Filters.LoadFailed')}
            </Typography>
          )}
          {loadError && (
            <Button onClick={() => void refresh()}>{t('Filters.Retry')}</Button>
          )}
        </div>
        <div className={classes.footer}>
          <Button
            disabled={saving || !ready}
            onClick={() =>
              updateDraft({
                ...initialDraft,
                categories: [...initialDraft.categories],
              })
            }
          >
            {t('Filters.Reset')}
          </Button>
          <Button
            variant="contained"
            disabled={saving || !ready}
            onClick={() => void apply()}
          >
            {t(saving ? 'Filters.Saving' : 'Filters.Apply')}
          </Button>
        </div>
        </Box>
        </BubbleReveal>
      </Drawer>
    </>
  )
}
export default GalleryFilterButton
