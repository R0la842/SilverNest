
import mongoose from 'mongoose'

const reviewSchema = new mongoose.Schema(
  {
    task: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Task',
      required: true
    },

    reviewer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },

    volunteer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },

    rating: {
      type: Number,
      required: true,
      min: 1,
      max: 5,
      validate: {
        validator: Number.isInteger,
        message: 'Rating must be an integer'
      }
    },

    comment: {
      type: String,
      trim: true,
      maxlength: 500,
      default: ''
    }
  },
  { timestamps: true }
)

// Prevent duplicate reviews by the same user
// for the same completed task
reviewSchema.index(
  { task: 1, reviewer: 1 },
  { unique: true }
)

// Improve volunteer feedback retrieval
reviewSchema.index({
  volunteer: 1,
  createdAt: -1
})

const Review = mongoose.model('Review', reviewSchema)

export default Review
