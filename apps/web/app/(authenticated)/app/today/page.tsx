import { redirect } from "next/navigation";

/** /app/today folded into the board: what needs you now leads it. */
export default function TodayPage() {
  redirect("/app/portfolio");
}
