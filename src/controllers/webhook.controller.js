const config = require('../config');
const { handleIncomingMessage } = require('../services/conversation.service');

function verifyWebhook(req, res) {
  const mode = req.query['hub.mode'];
  const token = req.query['hub.verify_token'];
  const challenge = req.query['hub.challenge'];

  if (mode === 'subscribe' && token === config.whatsapp.verifyToken) {
    return res.status(200).send(challenge);
  }

  return res.sendStatus(403);
}

async function receiveWebhook(req, res) {
  res.sendStatus(200);

  try {
    const entry = req.body?.entry?.[0];
    const changes = entry?.changes?.[0];
    const messages = changes?.value?.messages;

    if (!messages?.length) return;

    for (const message of messages) {
      const phone = message.from;
      let text = '';

      if (message.type === 'text') {
        text = message.text?.body || '';
      } else if (message.type === 'interactive') {
        const interactive = message.interactive;
        if (interactive?.type === 'button_reply') {
          text = interactive.button_reply?.id || interactive.button_reply?.title || '';
        }
      } else {
        await handleIncomingMessage(phone, 'HELP');
        continue;
      }

      await handleIncomingMessage(phone, text);
    }
  } catch (err) {
    console.error('Webhook processing error:', err.message);
  }
}

module.exports = { verifyWebhook, receiveWebhook };
