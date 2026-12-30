import { env } from "cloudflare:workers"
import { ZodError } from "zod"
import { getChatGPTUser } from "../chatgpt-auth"
import { mutate, snapshot, receiptKey, attachReceipt, avatarKey, saveAvatar, bannerKey } from "@/db/service"
import { check, InputError } from "@/lib/ledger"
import { quote } from "@/lib/rates"

export const dynamic = "force-dynamic"
const headers = {
  "Cache-Control": "private, no-store",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "no-referrer",
}
const jsonLimit = 131072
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
      avatar = params.get("avatar"),
      banner = params.get("banner")
    if (request.method === "GET") {
      if (params.has("rate")) return json(await quote(params.get("rate")!))
      if (!id && !avatar && !banner) return json(await snapshot(db, account, trip))
      const key = banner
        ? await bannerKey(db, account, trip, banner, params.get("source") === "1", params.get("expedition"))
        : avatar
          ? await avatarKey(db, account, trip, avatar)
          : await receiptKey(db, account, trip, id!)
      const file = await env.BUCKET?.get(key)
      if (!file) return json({ error: "Image unavailable." }, 404)
      return new Response(file.body, {
        headers: {
          ...headers,
          ...(file.customMetadata?.crop ? { "X-Bento-Crop": file.customMetadata.crop } : {}),
          "Content-Security-Policy": "default-src 'none'; sandbox",
          "Cross-Origin-Resource-Policy": "same-origin",
          "Content-Type": file.httpMetadata?.contentType ?? "application/octet-stream",
        },
      })
    }
    if (request.headers.get("X-Bento") !== "1" || request.headers.get("Sec-Fetch-Site") === "cross-site")
      return json({ error: "Use Budget Bento to make changes." }, 403)
    const max = banner ? 6291456 : avatar ? 262144 : id ? 5242880 : jsonLimit
    check(Number(request.headers.get("Content-Length")) <= max, "Upload is too large.")
    const bytes = await request.arrayBuffer()
    check(bytes.byteLength <= max, "Upload is too large.")
    if (banner) {
      const type = request.headers.get("Content-Type")
      check(
        banner === "upload" && !id && !avatar && type?.startsWith("multipart/form-data;"),
        "Invalid banner upload.",
      )
      const form = await new Response(bytes, { headers: { "Content-Type": type! } })
        .formData()
        .catch(() => null)
      const data = form?.get("data")
      check(
        form && typeof data === "string" && new TextEncoder().encode(data).length <= jsonLimit,
        "Invalid banner upload.",
      )
      return json(await mutate(db, account, JSON.parse(data), env.BUCKET, form))
    }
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
    return json(await mutate(db, account, JSON.parse(new TextDecoder().decode(bytes)), env.BUCKET))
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
