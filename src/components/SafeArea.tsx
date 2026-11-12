import React from 'react'
import useIsIosStandalone from '@/hooks/useIsIosStandalone'
import { Theme } from '@mui/material/styles'
import makeStyles from '@mui/styles/makeStyles'
import createStyles from '@mui/styles/createStyles'
import clsx from 'clsx'

const useStyles = makeStyles<Theme, { matches: boolean }>((theme: Theme) =>
  createStyles({
    safearea: (props) => ({
      paddingBottom: `max(env(safe-area-inset-bottom, 0px), ${
        props.matches ? 16 : 8
      }px)`,
      transition: theme.transitions.create('padding-bottom'),
    }),
  })
)

const SafeArea: React.FC<{ className?: string }> = ({
  className,
  children,
}) => {
  const matches = useIsIosStandalone()
  const classes = useStyles({ matches })

  return <div className={clsx(classes.safearea, className)}>{children}</div>
}

export default SafeArea
