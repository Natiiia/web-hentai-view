const Axios = require('axios').default
const { HttpProxyAgent } = require('http-proxy-agent')
const { HttpsProxyAgent } = require('https-proxy-agent')

// Proxy credentials belong in deployment configuration, never in source control.
const proxyURL = process.env.EHV_PROXY_URL
const axios = Axios.create({
  headers: {
    'User-Agent':
      'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_5) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/83.0.4103.61 Safari/537.36',
    withCredentials: true,
  },
  maxRedirects: 2,
  ...(proxyURL ? {
    httpAgent: new HttpProxyAgent(proxyURL),
    httpsAgent: new HttpsProxyAgent(proxyURL),
  } : {}),
  proxy: false,
})

module.exports = axios
