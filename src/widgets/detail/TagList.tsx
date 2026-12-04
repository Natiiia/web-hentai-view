import { Detailpage } from '@/interface/gallery'
import { Chip, Tooltip, Typography } from '@mui/material'
import createStyles from '@mui/styles/createStyles'
import makeStyles from '@mui/styles/makeStyles'
import { useTranslation } from 'next-i18next'
import { useRouter } from 'next/router'
import React from 'react'
const useStyles = makeStyles((theme) =>
  createStyles({
    table: {
      width: '100%',
      borderCollapse: 'collapse',
      borderSpacing: 0,
      '& tr + tr > td': { paddingTop: '12px' },
      tableLayout: 'fixed',
      '& td': { padding: 0, verticalAlign: 'top' },
      '& td:last-child': { overflowWrap: 'anywhere', paddingLeft: 8 },
    },
    label: { whiteSpace: 'normal', lineHeight: '18px', padding: '6px 12px', textAlign: 'center', display: 'block' },
    key: {
      lineHeight: '18px',
      '& > span': { minHeight: 36, display: 'flex', alignItems: 'center' },
      width: 96,
      paddingRight: 6,
      fontSize: 13,
      verticalAlign: 'top',
      color: theme.palette.text.secondary,
      [theme.breakpoints.down('sm')]: { width: 70, fontSize: 13 },
    },
  })
)
const TagList: React.FC<Pick<Detailpage, 'tagList'>> = ({ tagList }) => {
  const router = useRouter()
  const classes = useStyles()
  const [t, i18n] = useTranslation()
  const isChinese = i18n.language === 'zh'
  const trans = (obj: any, key: string) => obj[isChinese ? key + '_CHS' : key]
  return (
    <>
      {tagList.length === 0 && (
        <Typography align="center">{t('G.noTags')}</Typography>
      )}
      <table className={classes.table}>
        <tbody>
          {tagList.map((o) => (
            <tr key={o.namespace}>
              <td align="left" valign="top" className={classes.key}>
                <Tooltip title={o.description} arrow>
                  <span>{trans(o, 'namespace')}</span>
                </Tooltip>
              </td>
              <td>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                  {o.tags.map((v) => (
                    <Tooltip
                      key={v.name}
                      title={i18n.language === 'zh' ? v.intro : ''}
                      arrow
                    >
                      <Chip
                        label={trans(v, 'name')}
                        size="small"
                        variant="outlined"
                        style={{
                          borderStyle: 'solid',
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          textAlign: 'center',
                          boxSizing: 'border-box',
                          margin: 0,
                          height: 'auto',
                          minHeight: 36,
                          maxWidth: '100%',
                          fontSize: 13,
                        }}
                        sx={theme => ({ backgroundColor: theme.eInk ? '#FFFFFF' : theme.palette.mode === 'dark' ? '#222222' : '#F3F3F3', borderColor: 'divider', borderRadius: '20px', fontWeight: 400 })}
                        classes={{ label: classes.label }}
                        clickable
                        onClick={() => {
                          router.push({
                            pathname: '/tagresult',
                            query: { tag: v.keyword },
                          })
                        }}
                      />
                    </Tooltip>
                  ))}
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  )
}

export default TagList
