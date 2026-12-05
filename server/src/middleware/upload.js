import multer from 'multer'

const ALLOWED = ['application/pdf', 'image/jpeg', 'image/png']
const MAX_SIZE = 5 * 1024 * 1024

// Memory storage: the file is saved to MongoDB by the controller, never to disk.
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_SIZE, files: 1 },
  fileFilter: (req, file, cb) => {
    if (!ALLOWED.includes(file.mimetype)) {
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
