// The default entry follows the first visible navigation item.
export default function IndexPage() {
  return null
}
export async function getServerSideProps() {
  return { redirect: { destination: '/watched', permanent: false } }
}
