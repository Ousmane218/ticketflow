import type { Concert } from '../domain/Concert.ts'

/**
 * Common interface for all renderable UI screens.
 * Enables polymorphic navigation inside AppController.
 */
export interface Screen {
  render(): void
}

/**
 * Read-only query interface over the shared concert repository.
 * Allows Organizer and Gate screens to inspect all concerts
 * without modifying the protected ConcertService API.
 */
export interface ConcertReader {
  findAll(): Concert[]
  findById(id: string): Concert | undefined
}
