import 'dotenv/config'
import mongoose from 'mongoose'
import { connectDB } from '../config/db.js'
import {seedCategories} from './seedCategories.js'

try {
await connectDB()
await seedCategories()
} catch (error) {
console.error(error.message)
process.exitCode = 1
} finally {
await mongoose.disconnect()
}