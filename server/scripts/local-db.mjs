// Runs a real MongoDB on this machine for the trial data, no Docker needed.
// mongodb-memory-server supplies the mongod binary; the data itself lives in
// server/.local-db/ (git-ignored), so it survives restarts.
//
//   npm run db      # leave running, then in another terminal: npm run seed
import { mkdirSync } from 'node:fs'
import { MongoMemoryServer } from 'mongodb-memory-server'

const dbPath = new URL('../.local-db/', import.meta.url).pathname
mkdirSync(dbPath, { recursive: true })
const mongo = await MongoMemoryServer.create({
  instance: { dbPath, port: 27017, storageEngine: 'wiredTiger' },
})
console.log(`Local MongoDB at ${mongo.getUri()} (data in server/.local-db). Ctrl+C to stop.`)
process.on('SIGINT', async () => {
  await mongo.stop({ doCleanup: false })
  process.exit(0)
})
