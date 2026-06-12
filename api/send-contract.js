import { Resend } from "resend";

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const { contractHtml, summary } = req.body;

  if (!contractHtml || !summary) {
    return res.status(400).json({ error: "Missing contractHtml or summary" });
  }

  if (!process.env.RESEND_API_KEY) {
    return res.status(500).json({ error: "RESEND_API_KEY not configured" });
  }

  const resend = new Resend(process.env.RESEND_API_KEY);

  const { tenantName, apartmentNumber, monthlyRent, totalAtSigning, startDate, endDate, rentalMonths } = summary;

  try {
    const { data, error } = await resend.emails.send({
      from: "Lease Generator <onboarding@resend.dev>",
      to: ["rmchernandezzz@gmail.com"],
      subject: `New lease contract — ${tenantName || "Tenant"}, Apt. ${apartmentNumber || "—"}, TOC`,
      html: `
        <div style="font-family:system-ui,sans-serif;max-width:600px;margin:0 auto;padding:24px;">
          <div style="font-weight:700;font-size:18px;margin-bottom:4px;">Panama Property Rentals, Corp.</div>
          <div style="color:#888;font-size:13px;margin-bottom:24px;">New lease contract ready for review</div>

          <div style="background:#f8f8f8;border:1px solid #e0e0e0;border-radius:8px;padding:16px;margin-bottom:24px;">
            <table style="width:100%;border-collapse:collapse;font-size:14px;">
              <tr><td style="color:#888;padding:4px 0;width:140px;">Tenant</td><td style="font-weight:600;">${tenantName || "—"}</td></tr>
              <tr><td style="color:#888;padding:4px 0;">Unit</td><td style="font-weight:600;">Apt. ${apartmentNumber || "—"}, P.H. TOC</td></tr>
              <tr><td style="color:#888;padding:4px 0;">Term</td><td style="font-weight:600;">${rentalMonths || "—"} months (${startDate || "—"} to ${endDate || "—"})</td></tr>
              <tr><td style="color:#888;padding:4px 0;">Monthly rent</td><td style="font-weight:600;">${monthlyRent || "—"}</td></tr>
              <tr><td style="color:#888;padding:4px 0;">Total at signing</td><td style="font-weight:600;">${totalAtSigning || "—"}</td></tr>
            </table>
          </div>

          <div style="font-size:13px;color:#555;margin-bottom:24px;">The full bilingual contract (24 clauses, ES/EN) is included below.</div>

          <hr style="border:none;border-top:1px solid #e0e0e0;margin:24px 0;"/>

          ${contractHtml}
        </div>
      `,
    });

    if (error) {
      return res.status(500).json({ error: error.message });
    }

    return res.status(200).json({ success: true, id: data?.id });
  } catch (err) {
    return res.status(500).json({ error: err.message || "Failed to send email" });
  }
}
