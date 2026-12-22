import Beranda from "./Beranda";
import { base, site } from "@/lib/seo";

export const metadata = { alternates: { canonical: base } };

const identity = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Organization",
      "@id": base + "/#organization",
      name: site,
      alternateName: "SBTP-FSBI PT. Global Way Indonesia",
      url: base,
      logo: base + "/logo.png",
    },
    {
      "@type": "WebSite",
      name: site,
      alternateName: "SBTP-FSBI",
      url: base,
      inLanguage: "id-ID",
      publisher: { "@id": base + "/#organization" },
    },
  ],
};

export default function Home() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(identity) }} />
      <Beranda />
    </>
  );
}
