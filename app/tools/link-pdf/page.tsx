import { pageMeta } from "@/lib/seo";
import Generator from "./Generator";

export const metadata = pageMeta("/tools/link-pdf");

export default function Page() {
  return <Generator />;
}
