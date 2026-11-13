import { redirect } from "next/navigation";

// People is a view of the home now: the same days, by person.
export default function Page() {
  redirect("/app?view=people");
}
