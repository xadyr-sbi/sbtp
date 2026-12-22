import { pageMeta } from "@/lib/seo";

export const metadata = pageMeta("/tools/pdf");

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
