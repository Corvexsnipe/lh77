const path = require('path');
const fs = require('fs');
const mysql = require('mysql2/promise');
const QRCode = require('qrcode');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

async function main() {
  if (!process.env.MYSQL_URL) throw new Error('MYSQL_URL is required');
  const publicAppUrl = process.env.PUBLIC_APP_URL || process.env.FRONTEND_URL || 'http://localhost:3000';
  const uploadDir = path.resolve(process.env.UPLOAD_DIR || path.join(__dirname, '..', 'uploads'));
  const pool = mysql.createPool(process.env.MYSQL_URL);
  const [rows] = await pool.query('SELECT id,card_id,token,qr_image_path FROM qr_cards ORDER BY id');
  for (const row of rows) {
    const file = row.qr_image_path || path.join(uploadDir, 'qr', `${row.card_id}.png`);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    await QRCode.toFile(file, `${publicAppUrl}/card/${row.token}`, {
      width: 600,
      margin: 2,
      color: { dark: '#5f1d2e', light: '#fff8f5' },
    });
    if (!row.qr_image_path) await pool.query('UPDATE qr_cards SET qr_image_path=? WHERE id=?', [file, row.id]);
  }
  await pool.end();
  console.log(`Rebuilt ${rows.length} QR image(s) for ${publicAppUrl}`);
}

main().catch((error) => { console.error(error.message); process.exit(1); });
