import { pageMeta } from "@/lib/seo";

export const metadata = pageMeta("/bacaan");

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
