import type { Identifiable } from '../domain/Identifiable.ts'
import type { Repository } from './Repository.ts'

export class InMemoryRepository<T extends Identifiable> implements Repository<T> {
  private entities: Map<string, T>

  constructor() {
    this.entities = new Map()
  }

  save(entity: T): void {
    this.entities.set(entity.getId(), entity)
  }

  findById(id: string): T | undefined {
    return this.entities.get(id)
  }

  findAll(): T[] {
    return Array.from(this.entities.values())
  }
}