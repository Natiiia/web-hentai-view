import { useTheme } from '@mui/material/styles'
export default function useEInk() {
  return Boolean(useTheme().eInk)
}
