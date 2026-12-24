import nodemailer from "nodemailer";
import { env } from "../env.js";

/** Email is on only when an SMTP server is set up (e.g. Gmail with an app password). */
export const emailEnabled = Boolean(env.SMTP_HOST && env.SMTP_USER && env.SMTP_PASS);

const transport = emailEnabled
  ? nodemailer.createTransport({
      host: env.SMTP_HOST,
      port: env.SMTP_PORT,
      secure: env.SMTP_PORT === 465,
      auth: { user: env.SMTP_USER, pass: env.SMTP_PASS },
    })
  : null;

const escape = (s: string) =>
  s.replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch]!);

/** A plain, branded email with one button. */
function layout(opts: { heading: string; body: string; button?: { label: string; url: string }; footer: string }) {
  const button = opts.button
    ? `<p style="margin:28px 0"><a href="${escape(opts.button.url)}" style="background:#3452ff;color:#ffffff;text-decoration:none;font-weight:700;padding:14px 26px;border-radius:999px;display:inline-block">${escape(opts.button.label)}</a></p>
       <p style="font-size:13px;color:#6b6f7b">Or copy this link into your browser:<br><span style="word-break:break-all">${escape(opts.button.url)}</span></p>`
    : "";
  return `<!doctype html><html><body style="margin:0;background:#f3f4f7;font-family:Arial,Helvetica,sans-serif;color:#1b1d24">
  <div style="max-width:520px;margin:0 auto;padding:32px 20px">
    <p style="font-size:22px;font-weight:800;margin:0 0 20px;color:#3452ff">Leap</p>
    <div style="background:#ffffff;border-radius:24px;padding:28px">
      <h1 style="font-size:22px;margin:0 0 12px">${escape(opts.heading)}</h1>
      <p style="font-size:16px;line-height:1.5;margin:0">${opts.body}</p>
      ${button}
    </div>
    <p style="font-size:12px;color:#6b6f7b;margin-top:18px">${escape(opts.footer)}</p>
  </div></body></html>`;
}

async function send(to: string, subject: string, html: string, text: string) {
  if (!transport) {
    // No email set up: show the message in the API log so links can still be used while developing
    console.info(`[email] (not sent, email is off) to=${to} subject="${subject}"\n${text}`);
    return;
  }
  await transport.sendMail({ from: env.EMAIL_FROM ?? `Leap <${env.SMTP_USER}>`, to, subject, html, text });
}

export function sendVerificationEmail(to: string, name: string, url: string) {
  return send(
    to,
    "Confirm your email for Leap",
    layout({
      heading: `Hi ${name.split(" ")[0]}, confirm your email`,
      body: "Tap the button to confirm this is your email address. Then you can log in and start checking jobs.",
      button: { label: "Confirm my email", url },
      footer: "This link works for 24 hours. If you didn't create a Leap account, you can ignore this email.",
    }),
    `Hi ${name}, confirm your email for Leap by opening this link (it works for 24 hours):\n${url}\n\nIf you didn't create a Leap account, ignore this email.`,
  );
}

export function sendResetPasswordEmail(to: string, name: string, url: string) {
  return send(
    to,
    "Reset your Leap password",
    layout({
      heading: "Reset your password",
      body: `Hi ${escape(name.split(" ")[0])}, someone (hopefully you) asked to reset the password for your Leap account.`,
      button: { label: "Choose a new password", url },
      footer: "This link works for 1 hour and only once. If you didn't ask for this, ignore this email; your password stays the same.",
    }),
    `Hi ${name}, reset your Leap password with this link (it works for 1 hour, once):\n${url}\n\nIf you didn't ask for this, ignore this email.`,
  );
}

/** Sent to the real owner when someone signs up with an email that already has an account. */
export function sendAlreadyRegisteredEmail(to: string, name: string, signInUrl: string, resetUrl: string) {
  return send(
    to,
    "You already have a Leap account",
    layout({
      heading: "You already have an account",
      body: `Hi ${escape(name.split(" ")[0])}, someone just tried to create a Leap account with this email. If that was you, log in instead. Forgot your password? <a href="${escape(resetUrl)}" style="color:#3452ff">Reset it here</a>.`,
      button: { label: "Log in to Leap", url: signInUrl },
      footer: "If this wasn't you, you don't need to do anything. Your account is safe.",
    }),
    `Someone tried to sign up for Leap with your email. If that was you, log in: ${signInUrl}\nForgot your password? ${resetUrl}\nIf this wasn't you, ignore this email.`,
  );
}
