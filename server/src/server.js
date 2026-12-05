import 'dotenv/config'
import app from './app.js'
import { connectDB } from './config/db.js'
import { startWeeklySummaryScheduler } from './src/services/weeklySummaryService.js'

const PORT = process.env.PORT || 5000

try {
  await connectDB()
  startWeeklySummaryScheduler()
  app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`)
  })
} catch (error) {
  console.error('Server failed to start:', error.message)
  process.exit(1)
}