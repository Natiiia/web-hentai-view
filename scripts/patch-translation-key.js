const fs = require('fs')
const path = require('path')
// next-i18next 10.2.0 assigns locale inside useMemo. Cache hits otherwise
// change the App key to null and remount the entire application.
const root = path.dirname(require.resolve('next-i18next/package.json'))
const before = 'var locale = null;'
const after = 'var locale = _nextI18Next ? _nextI18Next.initialLocale : props.router.locale;'
for (const format of ['commonjs', 'esm']) {
  const file = path.join(root, 'dist', format, 'appWithTranslation.js')
  const source = fs.readFileSync(file, 'utf8')
  if (source.includes(after)) continue
  if (!source.includes(before)) throw new Error('Review the translation App-key patch for this next-i18next version')
  fs.writeFileSync(file, source.replace(before, after))
}
