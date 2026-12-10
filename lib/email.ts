import "server-only";
import nodemailer from "nodemailer";

/** Kirim email lewat Gmail serikat (SMTP). Butuh GMAIL_USER & GMAIL_APP_PASSWORD di Vercel. */
export async function kirimEmail(ke: string, subjek: string, html: string) {
  const user = process.env.GMAIL_USER;
  const pass = process.env.GMAIL_APP_PASSWORD;
  if (!user || !pass) throw new Error("GMAIL_USER / GMAIL_APP_PASSWORD belum diisi di Vercel.");
  const t = nodemailer.createTransport({
    host: "smtp.gmail.com",
    port: 465,
    secure: true,
    auth: { user, pass },
  });
  await t.sendMail({ from: `"SBTP-FSBI" <${user}>`, to: ke, subject: subjek, html });
}

/** Email berisi kode reset kata sandi. */
export function emailKodeReset(kode: string) {
  return `
  <div style="font-family:Arial,sans-serif;max-width:480px;margin:0 auto;color:#17130f">
    <div style="background:linear-gradient(135deg,#7a0019,#c8102e);color:#fff;padding:18px 20px;border-radius:12px 12px 0 0">
      <div style="font-size:13px;letter-spacing:.04em">SBTP – FSBI · PT. Global Way Indonesia</div>
      <div style="font-size:18px;font-weight:800;margin-top:2px">Kode Reset Kata Sandi</div>
    </div>
    <div style="border:1px solid #eee;border-top:0;border-radius:0 0 12px 12px;padding:22px 20px">
      <p>Gunakan kode berikut untuk mengatur ulang kata sandi akun anggota Anda:</p>
      <div style="font-size:34px;font-weight:800;letter-spacing:.3em;text-align:center;color:#c8102e;margin:14px 0">${kode}</div>
      <p style="color:#6b6259;font-size:13px">Kode berlaku <b>15 menit</b> dan hanya sekali pakai. Jangan bagikan ke siapa pun.</p>
      <p style="color:#6b6259;font-size:13px">Jika Anda tidak meminta reset, abaikan email ini.</p>
    </div>
  </div>`;
}
