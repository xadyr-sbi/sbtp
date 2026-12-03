import RingkasanView from "@/components/RingkasanView";

export default function DashboardRingkasan() {
  return (
    <>
      <h1>Ringkasan</h1>
      <p className="redup" style={{ marginTop: 0 }}>Tampilan yang sama juga bisa dilihat umum di halaman depan.</p>
      <RingkasanView />
    </>
  );
}
