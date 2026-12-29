import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { WelcomeGate } from "@/components/features/WelcomeGate";

export default async function WelcomePage() {
  const session = await getSession();
  if (session.user) {
    redirect("/");
  }

  return <WelcomeGate />;
}
