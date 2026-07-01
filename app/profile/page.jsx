import { redirect } from "next/navigation";
import { getCurrentUser } from "../../lib/auth";
import ProfileForm from "./ProfileForm";

export default function ProfilePage() {
  const user = getCurrentUser();
  if (!user) {
    redirect("/login");
  }

  return <ProfileForm />;
}
