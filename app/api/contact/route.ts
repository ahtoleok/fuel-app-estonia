import { NextRequest, NextResponse } from "next/server";
import { Resend } from "resend";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

type Body = {
  name?: string;
  email?: string;
  message?: string;
};

export async function POST(req: NextRequest) {
  const body = (await req.json().catch(() => null)) as Body | null;
  if (!body) {
    return NextResponse.json({ error: "Vigane päring" }, { status: 400 });
  }

  const name = (body.name ?? "").trim().slice(0, 200);
  const email = (body.email ?? "").trim().slice(0, 320);
  const message = (body.message ?? "").trim().slice(0, 5000);

  if (!email || !EMAIL_RE.test(email)) {
    return NextResponse.json(
      { error: "Sisesta korrektne e-posti aadress" },
      { status: 400 },
    );
  }
  if (message.length < 5) {
    return NextResponse.json(
      { error: "Sõnum peab olema vähemalt 5 tähemärki pikk" },
      { status: 400 },
    );
  }

  const apiKey = process.env.RESEND_API_KEY;
  const to = process.env.CONTACT_EMAIL_TO;
  const from = process.env.CONTACT_EMAIL_FROM;

  if (!apiKey || !to || !from) {
    return NextResponse.json(
      { error: "E-posti seadistus puudub serveris" },
      { status: 500 },
    );
  }

  const resend = new Resend(apiKey);
  const subjectName = name || "Anonüümne";

  const { error } = await resend.emails.send({
    from,
    to: [to],
    replyTo: email,
    subject: `Kütusehind.ee — kontaktivorm: ${subjectName}`,
    text: [
      `Saatja: ${name || "(nimi puudub)"}`,
      `E-post: ${email}`,
      "",
      "Sõnum:",
      message,
    ].join("\n"),
    html: `
      <div style="font-family:system-ui,sans-serif;max-width:560px;color:#18181b">
        <h2 style="color:#047857;margin:0 0 16px">Uus sõnum kontaktivormist</h2>
        <table style="border-collapse:collapse;width:100%;margin-bottom:16px">
          <tr><td style="padding:4px 8px;color:#71717a;width:80px">Saatja</td><td style="padding:4px 8px;font-weight:600">${escapeHtml(name) || "(nimi puudub)"}</td></tr>
          <tr><td style="padding:4px 8px;color:#71717a">E-post</td><td style="padding:4px 8px;font-weight:600"><a href="mailto:${escapeHtml(email)}" style="color:#047857">${escapeHtml(email)}</a></td></tr>
        </table>
        <div style="background:#fafafa;border:1px solid #e4e4e7;border-radius:8px;padding:16px;white-space:pre-wrap;line-height:1.5">${escapeHtml(message)}</div>
        <p style="margin-top:16px;font-size:12px;color:#a1a1aa">Vasta sellele kirjale, et vastata saatjale otse.</p>
      </div>
    `,
  });

  if (error) {
    console.error("Resend error:", error);
    return NextResponse.json(
      { error: "E-posti saatmine ebaõnnestus" },
      { status: 500 },
    );
  }

  return NextResponse.json({ ok: true });
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}
