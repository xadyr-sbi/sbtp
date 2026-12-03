import { Kerangka, KerangkaAngka } from "@/components/Loading";

export default function Loading() {
  return (
    <>
      <header className="band" style={{ minHeight: 76 }} />
      <main className="page">
        <KerangkaAngka />
        <Kerangka baris={4} />
      </main>
    </>
  );
}
