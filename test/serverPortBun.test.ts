import { expect, test } from "bun:test"

function readPort(env: Record<string, string>): ReturnType<typeof Bun.spawnSync> {
  const { PORT: _port, PRODCTL_PORT_DEFAULT: _allocated, ...rest } = process.env
  return Bun.spawnSync(
    [
      "bun",
      "--no-env-file",
      "-e",
      'import { serverPortBun } from "./src/server/ports/serverPortBun.ts"; console.log(serverPortBun)',
    ],
    {
      env: { ...rest, ...env },
      stdout: "pipe",
      stderr: "pipe",
    },
  )
}

test("Bun port defaults to 3055 and accepts configured or allocated ports", () => {
  expect(readPort({}).stdout.toString().trim()).toBe("3055")
  expect(readPort({ PORT: "4321", PRODCTL_PORT_DEFAULT: "8301" }).stdout.toString().trim()).toBe("4321")
  expect(readPort({ PRODCTL_PORT_DEFAULT: "8301" }).stdout.toString().trim()).toBe("8301")
})

test("Bun rejects invalid ports", () => {
  for (const port of ["0", "65536", "1.5", "abc", ""]) {
    expect(readPort({ PORT: port }).exitCode).not.toBe(0)
  }
})
