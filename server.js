const express = require('express');
const multer = require('multer');
const sharp = require('sharp');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const cors = require('cors');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 4000;
const CDN_UPLOAD_TOKEN = process.env.CDN_UPLOAD_TOKEN || 'change-me';
const CDN_BASE_URL = process.env.CDN_BASE_URL || `http://localhost:${PORT}`;

// Middlewares
app.use(cors());
app.use(express.json());

// Statik Dosyalar (Mevcut public klasörünü sunmaya devam eder)
app.use(express.static('public'));

// Token Kontrolü (Header veya Body'den gelebilir)
const authorize = (req, res, next) => {
  const authHeader = req.headers.authorization;
  const xToken = req.headers['x-cdn-token'];
  const bodyToken = req.body?.token; // FormData içinden gelebilir (multer sonrası)
  
  let token = null;

  if (authHeader && authHeader.toLowerCase().startsWith('bearer ')) {
    token = authHeader.substring(7);
  } else if (xToken) {
    token = xToken;
  } else if (bodyToken) {
    token = bodyToken;
  }

  console.log('--- CDN Auth Debug ---');
  console.log('Received Token:', token ? '***' + token.slice(-4) : 'null');
  console.log('Expected Token:', '***' + CDN_UPLOAD_TOKEN.slice(-4));

  if (!token || token !== CDN_UPLOAD_TOKEN) {
    console.log('Auth Failed: Token mismatch or missing.');
    return res.status(401).json({ message: 'Unauthorized token.' });
  }
  console.log('Auth Success: Tokens match.');
  next();
};

// Multer Ayarları (Bellekte tut, sharp ile işledikten sonra kaydet)
const storage = multer.memoryStorage();
const upload = multer({
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB limit
  fileFilter: (req, file, cb) => {
    const allowed = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
    if (allowed.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Only jpg, jpeg, png and webp are allowed.'));
    }
  }
});

// Upload Endpoint (authorize artık multer'dan SONRA çalışmalı ki body'e erişebilsin)
app.post('/upload.php', upload.single('file'), authorize, async (req, res) => {
  try {
    const folderName = req.body.productId || req.body.folder || 'general';
    
    if (!req.file) {
      return res.status(422).json({ message: 'file is required.' });
    }

    const ext = path.extname(req.file.originalname).toLowerCase();
    const uniqueName = `${crypto.randomBytes(16).toString('hex')}${ext}`;
    
    // Klasör Yolları
    const productDir = path.join(__dirname, 'public', 'products', folderName);
    const thumbDir = path.join(productDir, 'thumbnail');
    const mediumDir = path.join(productDir, 'medium');

    // Klasörleri oluştur
    [productDir, thumbDir, mediumDir].forEach(dir => {
      if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    });

    const originalPath = path.join(productDir, uniqueName);
    const thumbPath = path.join(thumbDir, uniqueName);
    const mediumPath = path.join(mediumDir, uniqueName);

    // 1. Orijinali kaydet
    await fs.promises.writeFile(originalPath, req.file.buffer);

    // 2. Thumbnail (320x320)
    await sharp(req.file.buffer)
      .resize(320, 320, { fit: 'inside', withoutEnlargement: true })
      .toFile(thumbPath);

    // 3. Medium (800x800)
    await sharp(req.file.buffer)
      .resize(800, 800, { fit: 'inside', withoutEnlargement: true })
      .toFile(mediumPath);

    // Yanıt (storage.ts result.url bekliyor, onu da ekleyelim)
    const relativeOriginal = `/products/${folderName}/${uniqueName}`;
    const relativeThumb = `/products/${folderName}/thumbnail/${uniqueName}`;
    const relativeMedium = `/products/${folderName}/medium/${uniqueName}`;

    res.json({
      message: 'Upload successful.',
      url: relativeOriginal, // storage.ts için ana URL
      folder: folderName,
      filename: uniqueName,
      paths: {
        original: relativeOriginal,
        thumbnail: relativeThumb,
        medium: relativeMedium,
      },
      urls: {
        original: `${CDN_BASE_URL}${relativeOriginal}`,
        thumbnail: `${CDN_BASE_URL}${relativeThumb}`,
        medium: `${CDN_BASE_URL}${relativeMedium}`,
      }
    });

  } catch (error) {
    console.error('Upload error:', error);
    res.status(500).json({ message: error.message || 'Internal server error' });
  }
});

app.listen(PORT, () => {
  console.log(`LMS-CDN running at ${CDN_BASE_URL}`);
});
