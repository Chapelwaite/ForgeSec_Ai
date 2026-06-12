'use strict';

const fs = require('fs');
const path = require('path');
const multer = require('multer');
const { env } = require('../config/env');
const ApiError = require('../utils/ApiError');

fs.mkdirSync(env.uploadsDir, { recursive: true });

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, env.uploadsDir),
  filename: (req, file, cb) => {
    // Deterministic-ish, collision-resistant name without Math.random.
    const stamp = process.hrtime.bigint().toString(36);
    const safe = path.basename(file.originalname).replace(/[^a-zA-Z0-9._-]/g, '_');
    cb(null, `${stamp}-${safe}`);
  },
});

const fileFilter = (req, file, cb) => {
  const ok =
    file.mimetype === 'application/zip' ||
    file.mimetype === 'application/x-zip-compressed' ||
    file.mimetype === 'application/octet-stream' ||
    /\.zip$/i.test(file.originalname);
  if (!ok) return cb(ApiError.badRequest('Only .zip uploads are allowed'));
  cb(null, true);
};

const uploadZip = multer({
  storage,
  fileFilter,
  limits: { fileSize: env.maxUploadMb * 1024 * 1024 },
}).single('file');

// Wrap multer so its errors map to our JSON error shape.
function zipUpload(req, res, next) {
  uploadZip(req, res, (err) => {
    if (err) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        return next(ApiError.badRequest(`File too large (max ${env.maxUploadMb}MB)`));
      }
      return next(err instanceof ApiError ? err : ApiError.badRequest(err.message));
    }
    next();
  });
}

module.exports = { zipUpload };
