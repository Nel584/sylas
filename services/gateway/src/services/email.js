import nodemailer from 'nodemailer';
import { config } from '../config.js';

const transporter = config.smtpUrl ? nodemailer.createTransport(config.smtpUrl) : null;

export async function sendEmail({ to, subject, text, replyTo }) {
  if (!transporter) {
    console.error('Email delivery skipped: SMTP_URL is not configured');
    return false;
  }
  if (!to) return false;
  try {
    await transporter.sendMail({
      from: process.env.EMAIL_FROM ?? 'Sylas <Sylas08@outlook.fr>',
      to,
      subject,
      text,
      ...(replyTo ? { replyTo } : {}),
    });
    return true;
  } catch (error) {
    console.error('Email delivery failed', error.message);
    return false;
  }
}
