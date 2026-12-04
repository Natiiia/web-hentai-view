import { serverSideTranslations } from 'next-i18next/serverSideTranslations'
export { default } from '@/components/SearchBrowsePage'
export async function getStaticProps({ locale }: { locale: string }) {
  return { props: { ...(await serverSideTranslations(locale)) } }
}
