module.exports = {
  localePath:
    typeof window === 'undefined' ? './public/locales' : '/ehentaiview/locales',
  i18n: {
    defaultLocale: 'zh-CN',
    localeDetection: false,
    locales: ['en', 'zh-CN', 'th', 'kr', 'ms'],
    strictMode: false,
    keySeparator: false,
  },
}
