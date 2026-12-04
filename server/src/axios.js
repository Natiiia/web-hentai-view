const Axios = require('axios').default
const { HttpProxyAgent } = require('http-proxy-agent')
const { HttpsProxyAgent } = require('https-proxy-agent')

const { currentURL } = require('./proxies/store')
// Read SQLite for each new request so switching proxies does not require a restart.
let cachedURL
let agents = {}
const axios = Axios.create({
  headers: {
    'User-Agent':
      'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_5) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/83.0.4103.61 Safari/537.36',
    withCredentials: true,
  },
  maxRedirects: 2,
  proxy: false,
})

axios.interceptors.request.use(config => {
  const url = currentURL()
  if (url !== cachedURL) {
    agents = url ? { httpAgent: new HttpProxyAgent(url), httpsAgent: new HttpsProxyAgent(url) } : {}
    cachedURL = url
  }
  config.httpAgent = agents.httpAgent
  config.httpsAgent = agents.httpsAgent
  config.proxy = false
  return config
})
module.exports = axios
