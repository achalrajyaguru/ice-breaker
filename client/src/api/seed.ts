import type { Profile } from './types'

// Fictional sample students for the demo. `likesYou` decides who has already
// said hi to the visitor, so a right swipe on them is a match.
export interface SeedProfile extends Profile {
  likesYou: boolean
  reply: string
}

const p = (
  user_id: string, first_name: string, major: string, hobbies: string[], building: Profile['building'],
  hours: [number, number], about: string, likesYou: boolean, reply: string,
): SeedProfile => ({ user_id, first_name, major, hobbies, building, hours, about, likesYou, reply })

export const SEED: SeedProfile[] = [
  p('s-maya', 'Maya', 'Mechanical Engineering', ['climbing', 'film photography', 'coffee'], 'engineering', [10, 14], 'Usually at the 2nd floor tables between labs.', true, 'Yes! I\'m at the 2nd floor tables until 2, come find me.'),
  p('s-leo', 'Leo', 'Computer Engineering', ['chess', 'basketball', 'anime'], 'engineering', [9, 13], 'Looking for a chess partner who won\'t let me win.', false, ''),
  p('s-priya', 'Priya', 'Software Engineering', ['hiking', 'board games', 'coffee'], 'engineering', [11, 16], 'New to campus this semester, show me the good coffee.', true, 'Hi! Board games at the student union on Friday?'),
  p('s-diego', 'Diego', 'Electrical Engineering', ['guitar', 'cooking', 'soccer'], 'engineering', [12, 18], 'I bring snacks to study groups. That\'s the pitch.', true, 'Hey! I\'m around till 6, want to grab food?'),
  p('s-hana', 'Hana', 'Industrial Design', ['sketching', 'film photography', 'running'], 'engineering', [8, 12], 'Always carrying a sketchbook.', false, ''),
  p('s-omar', 'Omar', 'Aerospace Engineering', ['rockets', 'climbing', 'podcasts'], 'engineering', [13, 17], 'Ask me about the rocket club.', true, 'Climbing gym after class? I go Tuesdays.'),
  p('s-jun', 'Jun', 'Computer Engineering', ['gaming', 'coffee', 'music production'], 'engineering', [10, 15], 'Making beats between problem sets.', false, ''),
  p('s-sofia', 'Sofia', 'Civil Engineering', ['volleyball', 'baking', 'hiking'], 'engineering', [9, 12], 'Bakes for the whole lab on Fridays.', true, 'Hi hi! Lab bake day is Friday, you\'re invited.'),
  p('s-ava', 'Ava', 'Biology', ['hiking', 'birding', 'coffee'], 'science', [9, 13], 'Will stop mid-sentence for a bird.', true, 'Hello! Bird walk Saturday morning, want in?'),
  p('s-noah', 'Noah', 'Chemistry', ['board games', 'cooking', 'running'], 'science', [11, 15], 'Runs the Thursday board game night.', false, ''),
  p('s-lina', 'Lina', 'Physics', ['astronomy', 'film photography', 'climbing'], 'science', [12, 17], 'Telescope nights on the roof, ask nicely.', true, 'Hey! Clear skies Thursday, come see Saturn.'),
  p('s-kai', 'Kai', 'Environmental Science', ['surfing', 'gardening', 'music'], 'science', [10, 14], 'Runs the campus garden plot.', true, 'Hi! Garden needs hands on Wednesday, haha.'),
  p('s-zara', 'Zara', 'Data Science', ['chess', 'coffee', 'podcasts'], 'science', [13, 18], 'Will talk statistics or chess, your call.', false, ''),
  p('s-ben', 'Ben', 'Biochemistry', ['basketball', 'cooking', 'anime'], 'science', [8, 12], 'Pickup games at noon, all levels.', true, 'Pickup game at noon, you should come!'),
]
