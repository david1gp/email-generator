const port = process.env.PORT ?? process.env.PRODCTL_PORT_DEFAULT ?? "3055"

if (!/^\d+$/.test(port) || Number(port) < 1 || Number(port) > 65535) {
  throw new Error("PORT must be an integer between 1 and 65535")
}

export const serverPortBun = Number(port)
