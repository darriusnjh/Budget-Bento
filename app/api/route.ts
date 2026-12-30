import { env } from "cloudflare:workers"
import { ZodError } from "zod"
import { getChatGPTUser } from "../chatgpt-auth"
import { mutate, snapshot, receiptKey, attachReceipt, avatarKey, saveAvatar } from "@/db/service"
import { check, InputError } from "@/lib/ledger"
import { quote } from "@/lib/rates"

export const dynamic = "force-dynamic"
const headers = {
  "Cache-Control": "private, no-store",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "no-referrer",
}
const json = (data: unknown, status = 200) => Response.json(data, { status, headers })

async function handle(request: Request) {
  try {
    const user = await getChatGPTUser()
    if (!user) return json({ error: "Please sign in again." }, 401)
    const account = user.userId,
      db = env.DB
    if (!db) throw Error("Missing database")
    const params = new URL(request.url).searchParams
    const trip = params.get("trip") ?? "",
      id = params.get("receipt"),
      avatar = params.get("avatar")
    if (request.method === "GET") {
      if (params.has("rate")) return json(await quote(params.get("rate")!))
      if (!id && !avatar) return json(await snapshot(db, account, trip))
      const key = avatar
        ? await avatarKey(db, account, trip, avatar)
        : await receiptKey(db, account, trip, id!)
      const file = await env.BUCKET?.get(key)
      if (!file) return json({ error: "Image unavailable." }, 404)
      return new Response(file.body, {
        headers: {
          ...headers,
          "Content-Security-Policy": "default-src 'none'; sandbox",
          "Cross-Origin-Resource-Policy": "same-origin",
          "Content-Type": file.httpMetadata?.contentType ?? "application/octet-stream",
        },
      })
    }
    if (request.headers.get("X-Bento") !== "1" || request.headers.get("Sec-Fetch-Site") === "cross-site")
      return json({ error: "Use Budget Bento to make changes." }, 403)
    const max = avatar ? 262144 : id ? 5242880 : 131072
    check(Number(request.headers.get("Content-Length")) <= max, "Upload is too large.")
    const bytes = await request.arrayBuffer()
    check(bytes.byteLength <= max, "Upload is too large.")
    if (avatar) {
      if (!env.BUCKET) throw Error("Missing storage")
      const remove = params.get("remove") === "1"
      check(
        avatar === "self" &&
          !id &&
          (remove ? !bytes.byteLength : request.headers.get("Content-Type") === "image/jpeg"),
        "Invalid profile picture.",
      )
      await saveAvatar(db, env.BUCKET, account, remove ? null : bytes)
      return json({ ok: true })
    }
    if (id) {
      if (!env.BUCKET) throw Error("Missing storage")
      await attachReceipt(db, env.BUCKET, account, trip, id, Number(params.get("version")), bytes)
      return json({ trip, id })
    }
    check(request.headers.get("Content-Type")?.startsWith("application/json"), "Invalid data.")
    return json(await mutate(db, account, JSON.parse(new TextDecoder().decode(bytes))))
  } catch (error) {
    if (error instanceof InputError) return json({ error: error.message }, 400)
    if (error instanceof ZodError) {
      const issue = error.issues[0]
      return json({ error: "Check " + (issue.path.join(" ") || "the form") + ". " + issue.message }, 400)
    }
    if (error instanceof SyntaxError) return json({ error: "Invalid request." }, 400)
    return json({ error: "Unable to complete this request. Refresh and try again." }, 500)
  }
}
export const GET = handle
export const POST = handle
