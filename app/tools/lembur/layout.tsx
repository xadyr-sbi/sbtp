import { pageMeta } from "@/lib/seo";

export const metadata = pageMeta("/tools/lembur");

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
