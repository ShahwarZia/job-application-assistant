// Passes a request on to the API of cover-letter-agent, so the browser needs only one address.
export default defineEventHandler((event) => {
  const { apiUrl } = useRuntimeConfig(event)
  return proxyRequest(event, apiUrl + event.path.slice('/api'.length))
})
