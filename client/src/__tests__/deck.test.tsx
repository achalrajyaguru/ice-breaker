import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { SwipeDeck } from '../components/SwipeDeck'
import type { Profile } from '../api/types'

const person = (user_id: string, first_name: string): Profile => ({
  user_id, first_name, major: 'Physics', hobbies: ['chess'], about: '', building: 'science', hours: [10, 14],
})

// Reduced motion makes decisions immediate, which keeps the test synchronous.
window.matchMedia = vi.fn().mockReturnValue({ matches: true }) as never

describe('SwipeDeck', () => {
  const me = person('me', 'Me')
  const people = [person('a', 'Ava'), person('b', 'Ben')]

  it('buttons and arrow keys both decide on the top tag', () => {
    const onSwipe = vi.fn()
    render(<SwipeDeck me={me} people={people} onSwipe={onSwipe} />)
    expect(screen.getByLabelText('Ava name tag')).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: 'Say hi' }))
    expect(onSwipe).toHaveBeenLastCalledWith(people[0], true)

    fireEvent.keyDown(window, { key: 'ArrowLeft' })
    expect(onSwipe).toHaveBeenLastCalledWith(people[0], false)
  })

  it('circles the hobbies you share', () => {
    render(<SwipeDeck me={me} people={people} onSwipe={() => {}} />)
    expect(document.querySelector('.top .circled')?.textContent).toBe('chess')
  })
})
