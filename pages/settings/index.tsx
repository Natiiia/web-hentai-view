import React from 'react'
import Layout from '@/components/Layout'
import SettingsMenu from '@/widgets/setting/SettingsMenu'
import { serverSideTranslations } from 'next-i18next/serverSideTranslations'
export default function Settings() { return <Layout title="设置" noContainer><SettingsMenu /></Layout> }
export async function getStaticProps({ locale }: { locale: string }) { return { props: { ...(await serverSideTranslations(locale)) } } }
