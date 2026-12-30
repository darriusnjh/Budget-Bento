import { getChatGPTUser, chatGPTSignInPath, chatGPTSignOutPath } from "./chatgpt-auth"
import Dashboard from "./dashboard"

export const dynamic = "force-dynamic"
export default async function Home() {
  const user = await getChatGPTUser()
  return (
    <Dashboard
      signed={!!user}
      display={user?.fullName?.slice(0, 30) ?? ""}
      accountLink={user ? chatGPTSignOutPath() : chatGPTSignInPath("/")}
    />
  )
}
