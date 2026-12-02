import { describe, expect, test } from "bun:test"
import { bunCacheFetch } from "../src/server/cache/bunCacheFetch.js"

describe("Bun documentation cache", () => {
  test("memoizes successful documentation responses separately by origin", async () => {
    let calls = 0
    const fetchFresh = () => new Response(`render ${++calls}`)
    const request = new Request("http://localhost/openapi", { headers: { Origin: "https://bun-cache-test.example" } })
    const first = await bunCacheFetch(request, fetchFresh)
    const second = await bunCacheFetch(request, fetchFresh)
    expect(await first.text()).toBe("render 1")
    expect(await second.text()).toBe("render 1")
    expect(second.headers.get("Cache-Control")).toContain("max-age=300")
    const other = new Request("http://localhost/openapi", { headers: { Origin: "https://other.example" } })
    expect(await (await bunCacheFetch(other, fetchFresh)).text()).toBe("render 2")
  })

  test("bypasses authenticated and non-documentation requests and does not cache failures", async () => {
    let calls = 0
    const fetchFresh = () => new Response(String(++calls), { status: 500 })
    const request = new Request("http://localhost/", { headers: { Authorization: "Bearer token" } })
    await bunCacheFetch(request, fetchFresh)
    await bunCacheFetch(request, fetchFresh)
    const failure = new Request("http://localhost/openapi", { headers: { Origin: "https://failure.example" } })
    await bunCacheFetch(failure, fetchFresh)
    await bunCacheFetch(failure, fetchFresh)
    expect(calls).toBe(4)
  })
})
