import multer from 'multer'
import crypto from 'crypto'
import path from 'path'
import fs from 'fs'
import { fileURLToPath } from 'url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
// Private folder outside any public/static route.
export const VERIFICATION_DIR = path.resolve(__dirname, '../../uploads/verification')
fs.mkdirSync(VERIFICATION_DIR, { recursive: true })

const ALLOWED = {
  'application/pdf': '.pdf',
  'image/jpeg': '.jpg',
  'image/png': '.png',
}
const MAX_SIZE = 5 * 1024 * 1024

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, VERIFICATION_DIR),
  // Random name: the user's file name is never used on disk.
  filename: (req, file, cb) =>
    cb(null, crypto.randomBytes(16).toString('hex') + ALLOWED[file.mimetype]),
})

const upload = multer({
  storage,
  limits: { fileSize: MAX_SIZE, files: 1 },
  fileFilter: (req, file, cb) => {
    if (!ALLOWED[file.mimetype]) {
      const err = new Error('Document must be a PDF, JPG or PNG file')
      err.status = 400
      err.errors = [{ field: 'document', message: 'Only PDF, JPG or PNG files are accepted' }]
      return cb(err)
    }
    cb(null, true)
  },
}).single('document')

export function uploadVerificationDocument(req, res, next) {
  upload(req, res, (err) => {
    if (!err) return next()
    if (err.code === 'LIMIT_FILE_SIZE') {
      err.status = 400
      err.message = 'Document is too large'
      err.errors = [{ field: 'document', message: 'File must be 5 MB or smaller' }]
    } else if (err.code && err.code.startsWith('LIMIT_')) {
      err.status = 400
      err.errors = [{ field: 'document', message: 'Send one file in the document field' }]
    }
    next(err)
  })
}
