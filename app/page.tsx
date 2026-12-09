import { redirect } from "next/navigation";
import { ROUTES } from "@/lib/dispatch/navigation";

export default function Page() {
  redirect(ROUTES.schedule);
}
