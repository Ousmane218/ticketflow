import type { Identifiable } from '../domain/Identifiable.ts'

export interface Repository<T extends Identifiable> {
  save(entity: T): void
  findById(id: string): T | undefined
  findAll(): T[]
}