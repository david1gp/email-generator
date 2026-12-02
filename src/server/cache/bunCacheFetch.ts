import { isWorkerCacheableRequest, withDocumentationCacheHeaders } from "./workerCache.js"

const responses = new Map<string, Response>()

export async function bunCacheFetch(
  request: Request,
  fetchFresh: () => Response | Promise<Response>,
): Promise<Response> {
  const url = new URL(request.url)
  if (!isWorkerCacheableRequest(request) || url.search) return fetchFresh()

  const key = JSON.stringify([url.pathname, request.headers.get("Origin")])
  const cached = responses.get(key)
  if (cached) return cached.clone()

  const response = await fetchFresh()
  if (response.status !== 200) return response

  const cacheable = withDocumentationCacheHeaders(response)
  // Bound memory use even if clients supply arbitrary Origin headers.
  if (responses.size < 100) responses.set(key, cacheable.clone())
  return cacheable
}
