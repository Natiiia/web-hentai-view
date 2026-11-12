import { profileHeaders } from '@/utils/viewerProfile'
import Axios from 'axios'
import Router from 'next/router'
import { clearGalleryLists } from '@/utils/galleryListCache'
export const axios = Axios.create({})
axios.interceptors.request.use((config) => {
  if (config.url?.startsWith('/api/')) config.url = '/ehentaiview' + config.url
  if (config.url?.startsWith('/ehentaiview/api/'))
    config.headers = { ...config.headers, ...profileHeaders() }
  return config
})
axios.interceptors.response.use(
  (response) => response,
  (error) => {
    if (
      error.response?.data?.code === 'PROFILE_REQUIRED' &&
      typeof window !== 'undefined'
    )
      window.dispatchEvent(new Event('viewer-profile-required'))
    return Promise.reject(error)
  }
)

axios.interceptors.response.use(async (res) => {
  if (
    !res.data.error &&
    res.config.method !== 'get' &&
    /^\/ehentaiview\/api\/user\/(login|logout|cookies)$/.test(
      res.config.url || ''
    )
  ) {
    await clearGalleryLists()
    if (typeof window !== 'undefined')
      window.dispatchEvent(new Event('gallery-auth-changed'))
  }
  if (res.data.error && res.data.message?.includes('No login')) {
    Router.replace('/signin')
  }
  return res
})

export type UserPayload = {
  UserName?: string
  PassWord?: string
  method?: 'cookie'
  ipb_member_id?: string
  ipb_pass_hash?: string
  igneous?: string
}
export async function login(payload: UserPayload) {
  return (
    await axios.post<{ error: boolean; message: string }>(
      '/ehentaiview/api/user/login',
      payload
    )
  ).data
}

export interface loadImgRes {
  error: boolean
  url: string
  retryURL: string
}
export async function setting() {
  const res = await axios.post('/ehentaiview/api/user/setting')
  return res.data
}
