import ServerStyleSheets from '@mui/styles/ServerStyleSheets'
import Document, { Head, Html, Main, NextScript } from 'next/document'
import React from 'react'
class MyDocument extends Document {
  render() {
    return (
      <Html>
        <Head>
          <link
            rel="stylesheet"
            href="https://fonts.googleapis.com/css?family=Roboto:300,400,500,700&display=swap"
          />
          <meta charSet="utf-8" />
          <link
            rel="shortcut icon"
            type="image/x-icon"
            href="/ehentaiview/favicon.ico?v=book-20261112"
          />
          <link rel="icon" type="image/svg+xml" sizes="any" href="/ehentaiview/favicon.svg?v=book-20261112" />
          <meta name="theme-color" content="#fff" />
          <link rel="apple-touch-icon" sizes="180x180" href="/ehentaiview/static/apple-touch-icon-book.png" />
          <meta name="apple-mobile-web-app-capable" content="yes" />
          <meta
            name="apple-mobile-web-app-status-bar-style"
            content="default"
          />
          <link
            rel="apple-touch-startup-image"
            href="/ehentaiview/static/startup.png"
          />
          <link rel="manifest" href="/ehentaiview/manifest.json?v=book-20261112" />
        </Head>
        <body>
          <Main />
          <NextScript />
        </body>
      </Html>
    )
  }
}

export default MyDocument

// Collect MUI styles during server rendering to avoid an unstyled first paint.
MyDocument.getInitialProps = async (ctx) => {
  const sheets = new ServerStyleSheets()
  const originalRenderPage = ctx.renderPage

  ctx.renderPage = () =>
    originalRenderPage({
      enhanceApp: (App) => (props) => sheets.collect(<App {...props} />),
    })

  const initialProps = await Document.getInitialProps(ctx)

  return {
    ...initialProps,
    styles: [
      ...React.Children.toArray(initialProps.styles),
      sheets.getStyleElement(),
    ],
  }
}
