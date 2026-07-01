import { redirect } from "next/navigation";
import { getCurrentUser } from "../../lib/auth";
import GroupResultsEditor from "./GroupResultsEditor";
import PlayoffResultsEditor from "./PlayoffResultsEditor";

export default function AdminPage() {
  const user = getCurrentUser();
  if (!user) {
    redirect("/login");
  }
  if (!user.isAdmin) {
    redirect("/");
  }

  return (
    <>
      <GroupResultsEditor />
      <PlayoffResultsEditor />
    </>
  );
}
