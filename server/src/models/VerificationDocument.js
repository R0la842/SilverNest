import mongoose from 'mongoose'

// Verification files live in MongoDB so every server on the shared database can read them.
const schema = new mongoose.Schema(
  {
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    originalName: String,
    mimeType: String,
    size: Number,
    data: { type: Buffer, required: true, select: false },
  },
  { timestamps: true }
)

export default mongoose.model('VerificationDocument', schema)
