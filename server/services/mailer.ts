import nodemailer from 'nodemailer';
import { TicketOrder } from '../types.js';

export interface EmailDeliveryResult {
  sent: boolean;
  configured: boolean;
  recipient?: string;
  messageId?: string;
  reason?: string;
}

let lastDeliveryAttempt: {
  timestamp: string;
  sent: boolean;
  recipient?: string;
  messageId?: string;
  errorCode?: string;
  errorMessage?: string;
} | null = null;

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function escapeHtml(value: string | number | undefined | null): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function getTransporterConfig() {
  const smtpEmail = process.env.SMTP_EMAIL?.trim();
  const smtpAppPassword = process.env.SMTP_APP_PASSWORD?.replace(/\s+/g, '').trim();

  if (!smtpEmail || !smtpAppPassword) {
    return null;
  }

  return {
    smtpEmail,
    smtpAppPassword,
  };
}

export async function verifyEmailConfig(): Promise<{
  configured: boolean;
  hasSmtpEmail: boolean;
  hasSmtpAppPassword: boolean;
  verified: boolean;
  errorCode?: string;
  errorMessage?: string;
  lastDeliveryAttempt?: typeof lastDeliveryAttempt;
}> {
  const hasSmtpEmail = Boolean(process.env.SMTP_EMAIL?.trim());
  const hasSmtpAppPassword = Boolean(process.env.SMTP_APP_PASSWORD?.replace(/\s+/g, '').trim());
  const config = getTransporterConfig();
  if (!config) {
    return {
      configured: false,
      hasSmtpEmail,
      hasSmtpAppPassword,
      verified: false,
      errorMessage: 'SMTP_EMAIL atau SMTP_APP_PASSWORD belum tersedia di environment server.',
      lastDeliveryAttempt,
    };
  }

  try {
    const transporter = nodemailer.createTransport({
      host: 'smtp.gmail.com',
      port: 465,
      secure: true,
      auth: {
        user: config.smtpEmail,
        pass: config.smtpAppPassword,
      },
      connectionTimeout: 10000,
      greetingTimeout: 10000,
    });
    await transporter.verify();
    return {
      configured: true,
      hasSmtpEmail,
      hasSmtpAppPassword,
      verified: true,
      lastDeliveryAttempt,
    };
  } catch (err: any) {
    return {
      configured: true,
      hasSmtpEmail,
      hasSmtpAppPassword,
      verified: false,
      errorCode: err?.code || String(err?.responseCode || 'SMTP_ERROR'),
      errorMessage: err?.message || 'Gagal verifikasi SMTP Gmail.',
      lastDeliveryAttempt,
    };
  }
}

export async function sendETicketEmail(order: TicketOrder): Promise<EmailDeliveryResult> {
  const config = getTransporterConfig();
  if (!config) {
    return {
      sent: false,
      configured: false,
      reason: 'SMTP_EMAIL dan SMTP_APP_PASSWORD belum dikonfigurasi di Secrets.',
    };
  }

  const recipient = order.buyerEmail?.trim();
  if (!recipient || !EMAIL_REGEX.test(recipient)) {
    return {
      sent: false,
      configured: true,
      reason: 'Alamat email pembeli tidak valid.',
    };
  }

  try {
    const transporter = nodemailer.createTransport({
      host: 'smtp.gmail.com',
      port: 465,
      secure: true,
      auth: {
        user: config.smtpEmail,
        pass: config.smtpAppPassword,
      },
      connectionTimeout: 10000,
      greetingTimeout: 10000,
      socketTimeout: 12000,
    });

    const formattedDate = new Date(order.concertDate).toLocaleDateString('id-ID', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });

    const formattedTotal = Number(order.totalAmount || 0).toLocaleString('id-ID');

    const attachments: Array<{
      filename: string;
      content: Buffer;
      contentType: string;
      cid?: string;
      contentDisposition?: 'inline' | 'attachment';
    }> = [];

    if (order.qrCodeDataUrl && order.qrCodeDataUrl.startsWith('data:image/png;base64,')) {
      const base64Data = order.qrCodeDataUrl.replace(/^data:image\/png;base64,/, '');
      const qrBuffer = Buffer.from(base64Data, 'base64');
      const safeFileTicketCode = order.ticketCode.replace(/[^a-zA-Z0-9_-]/g, '');

      attachments.push({
        filename: `eticket-${safeFileTicketCode}.png`,
        content: qrBuffer,
        contentType: 'image/png',
        cid: 'soundpass-eticket-qr',
        contentDisposition: 'inline',
      });
    }

    const htmlBody = `
<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>E-Ticket Konser ${escapeHtml(order.concertTitle)}</title>
</head>
<body style="margin:0;padding:24px;background-color:#f4f6f9;font-family:'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#1e293b;">
  <div style="max-width:580px;margin:0 auto;background-color:#ffffff;border:1px solid #e2e8f0;border-radius:12px;overflow:hidden;">
    <div style="padding:24px;background-color:#0f172a;color:#ffffff;">
      <p style="margin:0 0 6px;font-size:12px;font-weight:700;letter-spacing:0.8px;color:#93c5fd;">
        SoundPass Ticketing
      </p>
      <h1 style="margin:0;font-size:20px;line-height:1.35;color:#ffffff;">
        E-Ticket Konser: ${escapeHtml(order.concertTitle)}
      </h1>
      <p style="margin:6px 0 0;font-size:13px;color:#cbd5e1;">
        ${escapeHtml(order.artist)} &bull; No. Pesanan ${escapeHtml(order.orderNumber)}
      </p>
    </div>

    <div style="padding:24px;">
      <p style="margin:0 0 16px;font-size:14px;color:#334155;line-height:1.6;">
        Halo <strong>${escapeHtml(order.buyerName)}</strong>,
      </p>
      <p style="margin:0 0 20px;font-size:14px;color:#334155;line-height:1.6;">
        Terima kasih atas pemesanan Anda. Pembayaran telah diterima dan E-Ticket digital Anda sudah siap digunakan saat masuk ke area konser.
      </p>

      <table role="presentation" style="width:100%;border-collapse:collapse;border:1px solid #e2e8f0;border-radius:8px;margin-bottom:20px;">
        <tr>
          <td style="padding:11px 14px;border-bottom:1px solid #e2e8f0;font-size:13px;color:#64748b;">Kategori &amp; Kursi</td>
          <td style="padding:11px 14px;border-bottom:1px solid #e2e8f0;font-size:13px;font-weight:700;color:#0f172a;text-align:right;">
            ${escapeHtml(order.catName)} (${escapeHtml(order.seatInfo)})
          </td>
        </tr>
        <tr>
          <td style="padding:11px 14px;border-bottom:1px solid #e2e8f0;font-size:13px;color:#64748b;">Pintu Masuk (Gate)</td>
          <td style="padding:11px 14px;border-bottom:1px solid #e2e8f0;font-size:13px;font-weight:700;color:#1d4ed8;text-align:right;">
            ${escapeHtml(order.gate)}
          </td>
        </tr>
        <tr>
          <td style="padding:11px 14px;border-bottom:1px solid #e2e8f0;font-size:13px;color:#64748b;">Tanggal &amp; Jam Show</td>
          <td style="padding:11px 14px;border-bottom:1px solid #e2e8f0;font-size:13px;font-weight:600;color:#0f172a;text-align:right;">
            ${escapeHtml(formattedDate)}, ${escapeHtml(order.showTime)} WIB
          </td>
        </tr>
        <tr>
          <td style="padding:11px 14px;border-bottom:1px solid #e2e8f0;font-size:13px;color:#64748b;">Lokasi Venue</td>
          <td style="padding:11px 14px;border-bottom:1px solid #e2e8f0;font-size:13px;font-weight:600;color:#0f172a;text-align:right;">
            ${escapeHtml(order.venue)}, ${escapeHtml(order.city)}
          </td>
        </tr>
        <tr>
          <td style="padding:11px 14px;border-bottom:1px solid #e2e8f0;font-size:13px;color:#64748b;">Identitas (NIK)</td>
          <td style="padding:11px 14px;border-bottom:1px solid #e2e8f0;font-size:13px;font-family:monospace;color:#334155;text-align:right;">
            ${escapeHtml(order.buyerNik || '-')}
          </td>
        </tr>
        <tr>
          <td style="padding:11px 14px;font-size:13px;color:#64748b;">Total Pembayaran (${escapeHtml(order.paymentMethod)})</td>
          <td style="padding:11px 14px;font-size:14px;font-weight:700;color:#047857;text-align:right;">
            Rp ${escapeHtml(formattedTotal)}
          </td>
        </tr>
      </table>

      ${
        attachments.length > 0
          ? `
      <div style="text-align:center;padding:18px;background-color:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;">
        <p style="margin:0 0 10px;font-size:12px;font-weight:700;color:#475569;">
          QR Code Check-In Gate
        </p>
        <div style="display:inline-block;padding:10px;background-color:#ffffff;border:1px solid #e2e8f0;border-radius:8px;">
          <img src="cid:soundpass-eticket-qr" alt="QR Code E-Ticket" width="176" height="176" style="display:block;" />
        </div>
        <p style="margin:10px 0 4px;font-size:14px;font-family:monospace;font-weight:700;color:#0f172a;">
          ${escapeHtml(order.ticketCode)}
        </p>
        <p style="margin:0;font-size:12px;color:#64748b;">
          Tunjukkan QR Code ini dan identitas asli Anda di ${escapeHtml(order.gate)}.
        </p>
      </div>
      `
          : ''
      }
    </div>

    <div style="padding:14px 24px;background-color:#f8fafc;border-top:1px solid #e2e8f0;text-align:center;">
      <p style="margin:0;font-size:12px;color:#64748b;">
        SoundPass Concert Ticketing &bull; Simpan email ini sebagai bukti tiket Anda.
      </p>
    </div>
  </div>
</body>
</html>
    `.trim();

    const textBody = [
      `Halo ${order.buyerName},`,
      ``,
      `Terima kasih atas pemesanan tiket Anda melalui SoundPass.`,
      `Pembayaran Anda telah diterima dan berikut detail E-Ticket Anda:`,
      ``,
      `Konser: ${order.concertTitle} (${order.artist})`,
      `No. Pesanan: ${order.orderNumber}`,
      `Kode Tiket: ${order.ticketCode}`,
      `Kategori & Kursi: ${order.catName} - ${order.seatInfo}`,
      `Gate Masuk: ${order.gate}`,
      `Tanggal & Jam Show: ${formattedDate}, ${order.showTime} WIB`,
      `Lokasi Venue: ${order.venue}, ${order.city}`,
      `Identitas (NIK): ${order.buyerNik || '-'}`,
      `Total Pembayaran: Rp ${formattedTotal} (${order.paymentMethod})`,
      ``,
      `Tunjukkan QR Code pada lampiran email ini beserta kartu identitas asli saat masuk ke ${order.gate}.`,
    ].join('\n');

    const info = await transporter.sendMail({
      from: `"SoundPass Ticketing" <${config.smtpEmail}>`,
      replyTo: config.smtpEmail,
      to: recipient,
      subject: `E-Ticket Konser Anda - ${order.concertTitle} (${order.orderNumber})`,
      html: htmlBody,
      text: textBody,
      attachments,
    });

    lastDeliveryAttempt = {
      timestamp: new Date().toISOString(),
      sent: true,
      recipient,
      messageId: info.messageId,
    };

    return {
      sent: true,
      configured: true,
      recipient,
      messageId: info.messageId,
    };
  } catch (err: any) {
    console.error('[Mailer] Gagal mengirim email E-Ticket:', err?.message || err);
    lastDeliveryAttempt = {
      timestamp: new Date().toISOString(),
      sent: false,
      recipient,
      errorCode: err?.code || String(err?.responseCode || 'SMTP_ERROR'),
      errorMessage: err?.message || 'Gagal mengirim email SMTP',
    };
    return {
      sent: false,
      configured: true,
      recipient,
      reason: `Gagal mengirim email (${err?.code || err?.responseCode || 'SMTP'}): ${err?.message || 'Periksa SMTP_EMAIL & SMTP_APP_PASSWORD.'}`,
    };
  }
}
