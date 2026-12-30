import { getChatGPTUser, chatGPTSignInPath, chatGPTSignOutPath } from "./chatgpt-auth"
import Dashboard from "./dashboard"
import SignIn from "./access"

export const dynamic = "force-dynamic"
export default async function Home() {
  const user = await getChatGPTUser()
  if (!user) return <SignIn href={chatGPTSignInPath("/")} />
  return <Dashboard display={user.fullName?.slice(0, 30) ?? ""} accountLink={chatGPTSignOutPath()} />
}
