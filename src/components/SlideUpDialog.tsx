import React, { forwardRef } from 'react'
import { DialogProps } from '@mui/material'
import GlassDialog from './GlassDialog'

const SlideUpDialog = forwardRef<HTMLDivElement, Omit<DialogProps, 'TransitionComponent'>>(
  (props, ref) => <GlassDialog ref={ref} fullWidth {...props} />
)
SlideUpDialog.displayName = 'SlideUpDialog'
export default SlideUpDialog
