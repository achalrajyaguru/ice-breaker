// Loads the SJSU class schedule and the 100 trial students into MONGODB_URI.
// Re-running it replaces the trial data but leaves real sign-ups alone.
//
// Every trial student who has an account can log in with TRIAL_PASSWORD, so
// you can open two browsers and match with yourself. The last few roster
// entries have no account, to try signing up and seeing classes filled in.
import 'dotenv/config'
import { createRequire } from 'node:module'
import bcrypt from 'bcryptjs'
import { MongoClient } from 'mongodb'
import { makeStudents, UNCLAIMED } from '../../shared/students.mjs'

const require = createRequire(import.meta.url)
const { createIndexes } = require('../index.js')
const catalog = require('../../shared/catalog.json')
const TRIAL_PASSWORD = 'trial-password'

const uri = process.env.MONGODB_URI
if (!uri) throw new Error('Set MONGODB_URI in server/.env (mongodb://127.0.0.1:27017 for npm run db)')

const client = await MongoClient.connect(uri)
const db = client.db('app-data')
await createIndexes(db)

await db.collection('sections').deleteMany({})
await db.collection('sections').insertMany(catalog.sections.map((s) => ({ ...s })))

const students = makeStudents(catalog)
await db.collection('roster').deleteMany({ email: /@example\.edu$/ })
await db.collection('roster').insertMany(
  students.map(({ email, first_name, last_name, dob, major, section_ids }) => ({ email, first_name, last_name, dob, major, section_ids })),
)

const password_hash = await bcrypt.hash(TRIAL_PASSWORD, 10)
const trialIds = students.map((s) => s.user_id)
await db.collection('users').deleteMany({ user_id: { $in: trialIds } })
await db.collection('swipes').deleteMany({ $or: [{ from: { $in: trialIds } }, { to: { $in: trialIds } }] })
await db.collection('users').insertMany(
  students.slice(0, -UNCLAIMED).map(({ likes_you, reply, last_name, ...s }) => ({ ...s, password_hash, from_roster: true, onboarded: true })),
)

console.log(`${catalog.sections.length} sections (${catalog.term}), ${students.length} students on the roster, ${students.length - UNCLAIMED} with accounts.`)
console.log(`Log in as any of them with password "${TRIAL_PASSWORD}", e.g. ${students[0].email}`)
console.log(`Or sign up as ${students.slice(-UNCLAIMED).map((s) => s.email).join(', ')}`)
await client.close()
