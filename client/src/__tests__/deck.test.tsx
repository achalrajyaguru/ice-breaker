import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { SwipeDeck } from '../components/SwipeDeck'
import type { Person } from '../api/types'

const person = (user_id: string, first_name: string): Person => ({
  user_id, first_name, age: 21, major: 'Physics', interests: ['chess', 'coffee'], about: '',
  free: [{ day: 'Tue', start: 705, end: 780 }],
  shared_classes: [],
  same_course: [{ code: 'CS 146', title: 'Data Structures and Algorithms', instructor: 'Prof B' }],
  shared_interests: ['chess'],
})

// Reduced motion makes decisions immediate, which keeps the test synchronous.
window.matchMedia = vi.fn().mockReturnValue({ matches: true }) as never

describe('SwipeDeck', () => {
  const people = [person('a', 'Ava'), person('b', 'Ben')]

  it('buttons and arrow keys both decide on the top tag', () => {
    const onSwipe = vi.fn()
    render(<SwipeDeck people={people} onSwipe={onSwipe} />)
    expect(screen.getByLabelText('Ava name tag')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Say hi' }))
    expect(onSwipe).toHaveBeenLastCalledWith(people[0], true)
    fireEvent.keyDown(window, { key: 'ArrowLeft' })
    expect(onSwipe).toHaveBeenLastCalledWith(people[0], false)
  })

  it('shows why you two: shared interests circled, free time and the same course', () => {
    render(<SwipeDeck people={people} onSwipe={() => {}} />)
    const top = document.querySelector('.top')!
    expect(top.querySelector('.circled')?.textContent).toBe('chess')
    expect(top.textContent).toContain('Tue 11:45am–1pm')
    expect(top.textContent).toContain('CS 146 (B)')
  })
})
