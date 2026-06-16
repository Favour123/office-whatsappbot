const config = require('../config');

const WHATSAPP_API = `https://graph.facebook.com/${config.whatsapp.apiVersion}`;

async function sendTextMessage(to, text) {
  if (!config.whatsapp.token || !config.whatsapp.phoneNumberId) {
    console.log(`[WhatsApp mock] To: ${to} | ${text}`);
    return { mock: true };
  }

  const response = await fetch(
    `${WHATSAPP_API}/${config.whatsapp.phoneNumberId}/messages`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${config.whatsapp.token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        messaging_product: 'whatsapp',
        to,
        type: 'text',
        text: { body: text },
      }),
    }
  );

  if (!response.ok) {
    const error = await response.text();
    throw new Error(`WhatsApp API error: ${error}`);
  }

  return response.json();
}

async function sendInteractiveButtons(to, bodyText, buttons) {
  if (!config.whatsapp.token || !config.whatsapp.phoneNumberId) {
    console.log(`[WhatsApp mock buttons] To: ${to} | ${bodyText}`);
    return { mock: true };
  }

  const response = await fetch(
    `${WHATSAPP_API}/${config.whatsapp.phoneNumberId}/messages`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${config.whatsapp.token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        messaging_product: 'whatsapp',
        to,
        type: 'interactive',
        interactive: {
          type: 'button',
          body: { text: bodyText },
          action: {
            buttons: buttons.map((btn, i) => ({
              type: 'reply',
              reply: { id: btn.id, title: btn.title.slice(0, 20) },
            })),
          },
        },
      }),
    }
  );

  if (!response.ok) {
    const error = await response.text();
    throw new Error(`WhatsApp API error: ${error}`);
  }

  return response.json();
}

module.exports = { sendTextMessage, sendInteractiveButtons };
