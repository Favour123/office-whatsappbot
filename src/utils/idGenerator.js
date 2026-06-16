let counter = 0;

function generateVisitorId() {
  const date = new Date();
  const datePart = date.toISOString().slice(0, 10).replace(/-/g, '');
  counter = (counter + 1) % 10000;
  const seq = String(counter).padStart(4, '0');
  const random = Math.floor(Math.random() * 100).toString().padStart(2, '0');
  return `VCR-${datePart}-${seq}${random}`;
}

module.exports = { generateVisitorId };
