// The invitation the church sends for an FBC Studio video call, in the same
// branded layout as the live alert and visitor welcome emails. The wording was
// approved by Pastor Steve; change it only with their OK.
import site from "@/content/site.json";

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "https://fbcchelsea.org";

export type CallInvite = {
  name: string;
  link: string;
  title: string;
  when?: string;
};

const esc = (t: string) =>
  t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const STEPS = [
  "Click the button on a laptop or phone. It opens in your web browser, with nothing to install.",
  "Type your name and click Join.",
  "Allow the camera and microphone when your browser asks.",
  "Wait in the waiting room until the church lets you in.",
];

const FONT = "font-family:Arial,Helvetica,sans-serif;";

const detail = (label: string, value: string) =>
  `<p style="margin:0;${FONT}font-size:11px;letter-spacing:2px;text-transform:uppercase;color:#64748b;font-weight:bold;">${label}</p>
      <p style="margin:4px 0 0;${FONT}font-size:18px;line-height:1.4;color:#0f172a;font-weight:bold;">${esc(value)}</p>`;

export function callInviteEmail({ name, link, title, when }: CallInvite): { subject: string; text: string; html: string } {
  const address = `${site.address.street}, ${site.address.city}, ${site.address.state} ${site.address.zip}`;

  const text =
    `You're invited to a video call\n\n` +
    `Hello ${name},\n\n` +
    `Faith Baptist Church of Chelsea has set up a video call for you.\n\n` +
    `Call: ${title}\n` +
    (when ? `When: ${when}\n` : "") +
    `\nJoin the video call: ${link}\n\n` +
    STEPS.map((s, i) => `${i + 1}. ${s}`).join("\n") +
    `\n\nPlease don't forward this link. Questions? Just reply to this email.\n\n` +
    `Faith Baptist Church of Chelsea · ${address} · ${site.phone}`;

  const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head><body style="margin:0;padding:0;background:#e2e8f0;">
<div style="display:none;max-height:0;overflow:hidden;">Faith Baptist Church of Chelsea has set up a video call for you.</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#e2e8f0;padding:24px 8px;"><tr><td align="center">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background:#ffffff;border-radius:16px;overflow:hidden;">
  <tr><td style="background:#0f172a;padding:28px 24px;" align="center">
    <img src="${SITE_URL}/images/logo-horizontal-light.png" width="280" alt="Faith Baptist Church of Chelsea" style="display:block;max-width:280px;height:auto;" />
  </td></tr>
  <tr><td style="padding:34px 28px 0;${FONT}" align="center">
    <h1 style="margin:0;font-size:26px;line-height:1.25;color:#0f172a;">You&rsquo;re invited to a video call</h1>
    <p style="margin:16px 0 0;font-size:16px;line-height:1.6;color:#334155;">Hello ${esc(name)},</p>
    <p style="margin:4px 0 0;font-size:15px;line-height:1.6;color:#475569;">Faith Baptist Church of Chelsea has set up a video call for you.</p>
  </td></tr>
  <tr><td style="padding:22px 28px 0;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f1f5f9;border-radius:12px;"><tr><td style="padding:18px 20px;" align="center">
      ${detail("Call", title)}${when ? `<div style="height:14px;line-height:14px;font-size:14px;">&nbsp;</div>\n      ${detail("When", when)}` : ""}
    </td></tr></table>
    <table role="presentation" cellpadding="0" cellspacing="0" align="center" style="margin:26px auto 0;"><tr><td style="border-radius:10px;background:#0093ce;" align="center">
      <a href="${esc(link)}" style="display:inline-block;padding:15px 40px;${FONT}font-size:16px;font-weight:bold;color:#ffffff;text-decoration:none;">Join the video call</a>
    </td></tr></table>
  </td></tr>
  <tr><td style="padding:30px 28px 0;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
      ${STEPS.map(
        (s, i) => `<tr>
        <td width="40" valign="top" style="padding:0 0 14px;"><div style="width:28px;height:28px;border-radius:14px;background:#0f172a;color:#ffffff;${FONT}font-size:13px;font-weight:bold;line-height:28px;text-align:center;">${i + 1}</div></td>
        <td valign="top" style="padding:4px 0 14px;${FONT}font-size:14px;line-height:1.5;color:#334155;">${s}</td>
      </tr>`,
      ).join("\n      ")}
    </table>
  </td></tr>
  <tr><td style="padding:14px 28px 26px;${FONT}" align="center">
    <p style="margin:0;font-size:13px;line-height:1.6;color:#64748b;">If the button doesn&rsquo;t work, copy this link into your browser:<br/><a href="${esc(link)}" style="color:#006389;word-break:break-all;">${esc(link)}</a></p>
    <p style="margin:12px 0 0;font-size:13px;line-height:1.6;color:#64748b;">Please don&rsquo;t forward this link. Questions? Just reply to this email.</p>
    <p style="margin:22px 0 0;padding-top:18px;border-top:1px solid #e2e8f0;font-size:12px;line-height:1.7;color:#94a3b8;">Faith Baptist Church of Chelsea · ${esc(address)} · ${esc(site.phone)}</p>
  </td></tr>
</table></td></tr></table></body></html>`;

  return { subject: "Your video call with Faith Baptist Church", text, html };
}
