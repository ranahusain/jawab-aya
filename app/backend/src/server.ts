import app from './app.js'
import { env } from './config/env.js'

// Used on your own computer. The hosting service loads app.ts directly.
app.listen(env.PORT, (error) => {
  if (error) throw error
  console.log(`Backend running on http://localhost:${env.PORT}`)
})
