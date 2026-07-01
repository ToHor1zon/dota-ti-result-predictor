import { redirect } from "next/navigation";
import { getCurrentUser } from "../../lib/auth";
import RankBoard from "./RankBoard";

export default function PredictPage() {
  const user = getCurrentUser();
  if (!user) {
    redirect("/login");
  }

  return <RankBoard />;
}
