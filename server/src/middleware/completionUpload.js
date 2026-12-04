import multer from 'multer'
import crypto from 'crypto'
import path from 'path'
import fs from 'fs'
import { fileURLToPath } from 'url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
export const COMPLETION_DIR = path.resolve(__dirname, '../../uploads/completions')
fs.mkdirSync(COMPLETION_DIR, { recursive: true })

const ALLOWED = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
}
const MAX_SIZE = 5 * 1024 * 1024

function hasValidImageSignature(filePath, mimeType) {
  const fd = fs.openSync(filePath, 'r')
  const header = Buffer.alloc(8)
  fs.readSync(fd, header, 0, 8, 0)
  fs.closeSync(fd)

  if (mimeType === 'image/jpeg') {
    return header[0] === 0xff && header[1] === 0xd8 && header[2] === 0xff
  }
  if (mimeType === 'image/png') {
    return (
      header[0] === 0x89 &&
      header[1] === 0x50 &&
      header[2] === 0x4e &&
      header[3] === 0x47 &&
      header[4] === 0x0d &&
      header[5] === 0x0a &&
      header[6] === 0x1a &&
      header[7] === 0x0a
    )
  }
  return false
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, COMPLETION_DIR),
  filename: (req, file, cb) =>
    cb(null, crypto.randomBytes(16).toString('hex') + ALLOWED[file.mimetype]),
})

const upload = multer({
  storage,
  limits: { fileSize: MAX_SIZE, files: 1 },
  fileFilter: (req, file, cb) => {
    if (!ALLOWED[file.mimetype]) {
      const err = new Error('Proof must be a JPG or PNG image')
      err.status = 400
      err.errors = [{ field: 'proof', message: 'Only JPG or PNG images are accepted' }]
      return cb(err)
    }
    cb(null, true)
  },
}).single('proof')

export function uploadCompletionProof(req, res, next) {
  upload(req, res, (err) => {
    if (err) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        err.status = 400
        err.message = 'Image is too large'
        err.errors = [{ field: 'proof', message: 'File must be 5 MB or smaller' }]
      }
      return next(err)
    }

    if (req.file && !hasValidImageSignature(req.file.path, req.file.mimetype)) {
      fs.unlink(req.file.path, () => {})
      const badFile = new Error('Invalid image file content')
      badFile.status = 400
      badFile.errors = [{ field: 'proof', message: 'Uploaded file is not a valid JPG or PNG' }]
      return next(badFile)
    }

    next()
  })
}