import { redirect } from "next/navigation";
import { getCurrentUser } from "../../../lib/auth";
import PlayoffBracket from "./PlayoffBracket";

export default function PlayoffPage() {
  const user = getCurrentUser();
  if (!user) {
    redirect("/login");
  }

  return <PlayoffBracket />;
}
