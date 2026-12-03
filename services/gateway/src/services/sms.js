import { config } from '../config.js';

export async function sendSms({ to, message }) {
  const { twilioAccountSid, twilioAuthToken, twilioFromNumber } = config;
  if (!twilioAccountSid || !twilioAuthToken || !twilioFromNumber) {
    const error = new Error('L’envoi des SMS n’est pas configuré. Ajoutez les identifiants Twilio au gateway.');
    error.status = 503;
    throw error;
  }

  const body = new URLSearchParams({ To: to, From: twilioFromNumber, Body: message });
  const credentials = Buffer.from(`${twilioAccountSid}:${twilioAuthToken}`).toString('base64');
  const response = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(twilioAccountSid)}/Messages.json`, {
    method: 'POST',
    headers: {
      Authorization: `Basic ${credentials}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body,
    signal: AbortSignal.timeout(10000),
  });

  if (!response.ok) {
    const error = new Error(`Twilio n’a pas accepté l’envoi du SMS (HTTP ${response.status}).`);
    error.status = 502;
    throw error;
  }
}
