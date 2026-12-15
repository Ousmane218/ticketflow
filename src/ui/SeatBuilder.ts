import type { Seat } from '../domain/Seat.ts'
import { StandardSeat } from '../domain/StandardSeat.ts'
import { VipSeat } from '../domain/VIPSeat.ts'
import { CustomSeat } from '../domain/CustomSeat.ts'
import { createEl, formatCurrency } from './formatters.ts'

export type SeatSubclassType = 'standard' | 'vip' | 'custom'

/**
 * Temporary UI-only configuration for one contiguous row/group of seats
 * inside the Organizer concert creation form.
 */
export interface SeatGroupConfig {
  uid: string
  seatType: SeatSubclassType
  section: string
  row: string
  idPrefix: string
  startNumber: number
  quantity: number
  price: number
  comfortLevel: string
  loungeAccess: boolean
  meetAndGreetIncluded: boolean
  complimentaryDrink: boolean
  categoryName: string
  isAccessible: boolean
  hasObstructedView: boolean
}

export function createStarterSeatGroups(): SeatGroupConfig[] {
  return [
    {
      uid: 'grp-vip-1',
      seatType: 'vip',
      section: 'VIP Lounge',
      row: 'A',
      idPrefix: 'VIP',
      startNumber: 1,
      quantity: 4,
      price: 25000,
      comfortLevel: 'Standard',
      loungeAccess: true,
      meetAndGreetIncluded: true,
      complimentaryDrink: true,
      categoryName: '',
      isAccessible: false,
      hasObstructedView: false,
    },
    {
      uid: 'grp-custom-1',
      seatType: 'custom',
      section: 'Golden Circle',
      row: 'B',
      idPrefix: 'GC',
      startNumber: 1,
      quantity: 4,
      price: 12000,
      comfortLevel: 'Standard',
      loungeAccess: false,
      meetAndGreetIncluded: false,
      complimentaryDrink: false,
      categoryName: 'Golden Circle',
      isAccessible: false,
      hasObstructedView: false,
    },
    {
      uid: 'grp-std-1',
      seatType: 'standard',
      section: 'Main Floor',
      row: 'C',
      idPrefix: 'STD',
      startNumber: 1,
      quantity: 6,
      price: 5000,
      comfortLevel: 'Standard',
      loungeAccess: false,
      meetAndGreetIncluded: false,
      complimentaryDrink: false,
      categoryName: '',
      isAccessible: false,
      hasObstructedView: false,
    },
  ]
}

/**
 * Instantiates actual StandardSeat, VipSeat, and CustomSeat domain objects
 * using deterministic seat IDs derived from each group's prefix, row, and number.
 */
export function buildRealSeats(groups: SeatGroupConfig[]): Seat[] {
  const seats: Seat[] = []

  for (const group of groups) {
    const count = Math.max(0, Math.floor(group.quantity))
    const section = group.section.trim() || 'General'
    const row = group.row.trim() || 'A'
    const prefix = group.idPrefix.trim()

    for (let i = 0; i < count; i++) {
      const seatNumber = Math.floor(group.startNumber) + i
      const seatId = prefix ? `${prefix}-${row}${seatNumber}` : ''

      if (group.seatType === 'vip') {
        seats.push(
          new VipSeat(
            seatId,
            section,
            row,
            seatNumber,
            group.price,
            group.loungeAccess,
            group.meetAndGreetIncluded,
            group.complimentaryDrink,
            group.isAccessible,
            group.hasObstructedView,
          ),
        )
      } else if (group.seatType === 'custom') {
        seats.push(
          new CustomSeat(
            seatId,
            section,
            row,
            seatNumber,
            group.price,
            group.categoryName.trim() || 'Custom',
            group.isAccessible,
            group.hasObstructedView,
          ),
        )
      } else {
        seats.push(
          new StandardSeat(
            seatId,
            section,
            row,
            seatNumber,
            group.price,
            group.comfortLevel.trim() || 'Standard',
            group.isAccessible,
            group.hasObstructedView,
          ),
        )
      }
    }
  }

  return seats
}

interface DraftFields {
  seatType: SeatSubclassType
  section: string
  row: string
  idPrefix: string
  startNumber: string
  quantity: string
  price: string
  comfortLevel: string
  loungeAccess: boolean
  meetAndGreetIncluded: boolean
  complimentaryDrink: boolean
  categoryName: string
  isAccessible: boolean
  hasObstructedView: boolean
}

function defaultDraftForType(seatType: SeatSubclassType, index: number): DraftFields {
  if (seatType === 'vip') {
    return {
      seatType: 'vip',
      section: 'VIP Lounge',
      row: 'A',
      idPrefix: `VIP${index}`,
      startNumber: '1',
      quantity: '4',
      price: '25000',
      comfortLevel: 'Standard',
      loungeAccess: true,
      meetAndGreetIncluded: false,
      complimentaryDrink: true,
      categoryName: '',
      isAccessible: false,
      hasObstructedView: false,
    }
  }
  if (seatType === 'custom') {
    return {
      seatType: 'custom',
      section: 'Balcony',
      row: 'B',
      idPrefix: `CST${index}`,
      startNumber: '1',
      quantity: '4',
      price: '14000',
      comfortLevel: 'Standard',
      loungeAccess: false,
      meetAndGreetIncluded: false,
      complimentaryDrink: false,
      categoryName: 'Balcony Lounge',
      isAccessible: false,
      hasObstructedView: false,
    }
  }
  return {
    seatType: 'standard',
    section: 'Main Floor',
    row: 'D',
    idPrefix: `STD${index}`,
    startNumber: '1',
    quantity: '6',
    price: '6000',
    comfortLevel: 'Standard',
    loungeAccess: false,
    meetAndGreetIncluded: false,
    complimentaryDrink: false,
    categoryName: '',
    isAccessible: false,
    hasObstructedView: false,
  }
}

/**
 * Interactive Seat Builder widget embedded in OrganizerScreen's creation workflow.
 * Maintains only temporary draft form state until the organizer submits to ConcertService.
 */
export class SeatBuilder {
  private groups: SeatGroupConfig[]
  private editingUid: string | null = null
  private draft: DraftFields
  private validationError: string | null = null
  private nextGroupCounter = 4
  private readonly onChange: () => void

  constructor(onChange: () => void, initialGroups?: SeatGroupConfig[]) {
    this.onChange = onChange
    this.groups = initialGroups ? [...initialGroups] : createStarterSeatGroups()
    this.draft = defaultDraftForType('standard', this.nextGroupCounter)
  }

  public getGroups(): SeatGroupConfig[] {
    return [...this.groups]
  }

  public getTotalSeatCount(): number {
    return this.groups.reduce(
      (sum, g) => sum + Math.max(0, Math.floor(g.quantity)),
      0,
    )
  }

  public buildSeats(): Seat[] {
    return buildRealSeats(this.groups)
  }

  public reset(): void {
    this.groups = createStarterSeatGroups()
    this.editingUid = null
    this.validationError = null
    this.nextGroupCounter = 4
    this.draft = defaultDraftForType('standard', this.nextGroupCounter)
  }

  public renderInto(container: HTMLElement): void {
    container.replaceChildren()

    const wrapper = createEl('div', 'seat-builder-wrapper')
    wrapper.append(this.buildGroupEditor(), this.buildPreviewPanel())
    container.append(wrapper)
  }

  private buildGroupEditor(): HTMLElement {
    const panel = createEl('div', 'seat-builder-editor')

    const header = createEl('div', 'builder-sub-header')
    header.append(
      createEl(
        'h3',
        'builder-sub-title',
        this.editingUid ? 'Edit seat group' : 'Add seating section / row',
      ),
    )

    const quickActions = createEl('div', 'banner-actions')
    const sampleBtn = createEl('button', 'btn btn-ghost btn-sm', 'Load starter layout')
    sampleBtn.type = 'button'
    sampleBtn.addEventListener('click', () => {
      this.groups = createStarterSeatGroups()
      this.editingUid = null
      this.validationError = null
      this.onChange()
    })

    const clearBtn = createEl('button', 'btn btn-ghost btn-sm', 'Clear all seats')
    clearBtn.type = 'button'
    clearBtn.addEventListener('click', () => {
      this.groups = []
      this.editingUid = null
      this.validationError = null
      this.onChange()
    })

    quickActions.append(sampleBtn, clearBtn)
    header.append(quickActions)
    panel.append(header)

    if (this.validationError) {
      const err = createEl('div', 'banner banner-error')
      err.setAttribute('role', 'alert')
      err.append(createEl('p', 'banner-text', this.validationError))
      panel.append(err)
    }

    const grid = createEl('div', 'form-grid-3')

    // Seat subclass selector
    const typeField = createEl('div', 'field-stack')
    const typeLabel = createEl('label', 'field-label', 'Seat category type')
    typeLabel.htmlFor = 'sb-seat-type'
    const typeSelect = createEl('select', 'text-input')
    typeSelect.id = 'sb-seat-type'
    const typeOptions: Array<{ value: SeatSubclassType; label: string }> = [
      { value: 'standard', label: 'StandardSeat' },
      { value: 'vip', label: 'VipSeat' },
      { value: 'custom', label: 'CustomSeat' },
    ]
    for (const opt of typeOptions) {
      const o = document.createElement('option')
      o.value = opt.value
      o.textContent = opt.label
      o.selected = opt.value === this.draft.seatType
      typeSelect.append(o)
    }
    typeSelect.addEventListener('change', () => {
      const val = typeSelect.value
      if (val === 'standard' || val === 'vip' || val === 'custom') {
        if (!this.editingUid) {
          this.draft = defaultDraftForType(val, this.nextGroupCounter)
        } else {
          this.draft.seatType = val
        }
        this.validationError = null
        this.onChange()
      }
    })
    typeField.append(typeLabel, typeSelect)

    const sectionInput = this.createTextField(
      'sb-section',
      'Section name',
      this.draft.section,
      'e.g. Main Floor',
      (v) => {
        this.draft.section = v
      },
    )

    const rowInput = this.createTextField(
      'sb-row',
      'Row label',
      this.draft.row,
      'e.g. A',
      (v) => {
        this.draft.row = v
      },
    )

    const prefixInput = this.createTextField(
      'sb-prefix',
      'Seat ID prefix',
      this.draft.idPrefix,
      'e.g. VIP or STD',
      (v) => {
        this.draft.idPrefix = v
      },
    )

    const startNumInput = this.createNumberField(
      'sb-start-num',
      'Starting seat #',
      this.draft.startNumber,
      '1',
      (v) => {
        this.draft.startNumber = v
      },
    )

    const qtyInput = this.createNumberField(
      'sb-quantity',
      'Number of seats',
      this.draft.quantity,
      '1',
      (v) => {
        this.draft.quantity = v
      },
    )

    const priceInput = this.createNumberField(
      'sb-price',
      'Price (FCFA)',
      this.draft.price,
      '0',
      (v) => {
        this.draft.price = v
      },
    )

    grid.append(
      typeField,
      sectionInput,
      rowInput,
      prefixInput,
      startNumInput,
      qtyInput,
      priceInput,
    )

    // Subclass-specific inputs
    if (this.draft.seatType === 'standard') {
      grid.append(
        this.createTextField(
          'sb-comfort',
          'Comfort level',
          this.draft.comfortLevel,
          'e.g. Standard, Comfort+',
          (v) => {
            this.draft.comfortLevel = v
          },
        ),
      )
    } else if (this.draft.seatType === 'custom') {
      grid.append(
        this.createTextField(
          'sb-category-name',
          'Custom category name',
          this.draft.categoryName,
          'e.g. Golden Circle',
          (v) => {
            this.draft.categoryName = v
          },
        ),
      )
    }

    panel.append(grid)

    // Checkboxes row (VIP perks + shared Seat constructor flags)
    const checksRow = createEl('div', 'checkbox-row')

    if (this.draft.seatType === 'vip') {
      checksRow.append(
        this.createCheckbox('sb-vip-lounge', 'Lounge access', this.draft.loungeAccess, (c) => {
          this.draft.loungeAccess = c
        }),
        this.createCheckbox(
          'sb-vip-meet',
          'Meet & Greet included',
          this.draft.meetAndGreetIncluded,
          (c) => {
            this.draft.meetAndGreetIncluded = c
          },
        ),
        this.createCheckbox(
          'sb-vip-drink',
          'Complimentary drink',
          this.draft.complimentaryDrink,
          (c) => {
            this.draft.complimentaryDrink = c
          },
        ),
      )
    }

    checksRow.append(
      this.createCheckbox(
        'sb-accessible',
        'Accessible seating',
        this.draft.isAccessible,
        (c) => {
          this.draft.isAccessible = c
        },
      ),
      this.createCheckbox(
        'sb-obstructed',
        'Obstructed view',
        this.draft.hasObstructedView,
        (c) => {
          this.draft.hasObstructedView = c
        },
      ),
    )

    panel.append(checksRow)

    const actions = createEl('div', 'banner-actions')
    const saveBtn = createEl(
      'button',
      'btn btn-secondary btn-sm',
      this.editingUid ? 'Update seat group' : '+ Add seat group',
    )
    saveBtn.type = 'button'
    saveBtn.addEventListener('click', () => {
      this.saveDraftGroup()
    })
    actions.append(saveBtn)

    if (this.editingUid) {
      const cancelEditBtn = createEl('button', 'btn btn-ghost btn-sm', 'Cancel edit')
      cancelEditBtn.type = 'button'
      cancelEditBtn.addEventListener('click', () => {
        this.editingUid = null
        this.draft = defaultDraftForType('standard', this.nextGroupCounter)
        this.validationError = null
        this.onChange()
      })
      actions.append(cancelEditBtn)
    }

    panel.append(actions)
    return panel
  }

  private saveDraftGroup(): void {
    const startNumber = Number(this.draft.startNumber)
    const quantity = Number(this.draft.quantity)
    const price = Number(this.draft.price)

    if (!this.draft.section.trim() || !this.draft.row.trim()) {
      this.validationError = 'Section name and row label are required.'
      this.onChange()
      return
    }
    if (!Number.isInteger(startNumber) || startNumber < 1) {
      this.validationError = 'Starting seat number must be a positive whole number.'
      this.onChange()
      return
    }
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 50) {
      this.validationError = 'Number of seats per group must be between 1 and 50.'
      this.onChange()
      return
    }
    if (this.draft.price.trim() === '' || Number.isNaN(price)) {
      this.validationError = 'Please enter a numeric price in FCFA.'
      this.onChange()
      return
    }
    if (this.draft.seatType === 'custom' && !this.draft.categoryName.trim()) {
      this.validationError = 'Custom category name is required for CustomSeat.'
      this.onChange()
      return
    }

    const nextConfig: SeatGroupConfig = {
      uid: this.editingUid ?? `grp-${this.nextGroupCounter++}`,
      seatType: this.draft.seatType,
      section: this.draft.section.trim(),
      row: this.draft.row.trim().toUpperCase(),
      idPrefix: this.draft.idPrefix.trim(),
      startNumber,
      quantity,
      price,
      comfortLevel: this.draft.comfortLevel.trim() || 'Standard',
      loungeAccess: this.draft.loungeAccess,
      meetAndGreetIncluded: this.draft.meetAndGreetIncluded,
      complimentaryDrink: this.draft.complimentaryDrink,
      categoryName: this.draft.categoryName.trim(),
      isAccessible: this.draft.isAccessible,
      hasObstructedView: this.draft.hasObstructedView,
    }

    if (this.editingUid) {
      this.groups = this.groups.map((g) => (g.uid === this.editingUid ? nextConfig : g))
      this.editingUid = null
    } else {
      this.groups = [...this.groups, nextConfig]
    }

    this.validationError = null
    this.draft = defaultDraftForType(nextConfig.seatType, this.nextGroupCounter)
    this.onChange()
  }

  private buildPreviewPanel(): HTMLElement {
    const preview = createEl('div', 'seat-builder-preview')
    const totalSeats = this.getTotalSeatCount()

    const header = createEl('div', 'builder-sub-header')
    header.append(
      createEl('h3', 'builder-sub-title', `Configured seating preview (${totalSeats} seats)`),
    )
    preview.append(header)

    if (this.groups.length === 0) {
      const empty = createEl('div', 'checkout-empty')
      empty.textContent =
        'No seats configured yet. Add at least one seat group above — ConcertService requires at least one seat per concert.'
      preview.append(empty)
      return preview
    }

    const list = createEl('div', 'configured-groups-list')
    for (const group of this.groups) {
      const item = createEl('div', `configured-group-card group-${group.seatType}`)

      const top = createEl('div', 'configured-group-top')
      const titleGroup = createEl('div')

      const categoryTitle =
        group.seatType === 'vip'
          ? 'VIP'
          : group.seatType === 'custom'
            ? group.categoryName || 'Custom'
            : `Standard (${group.comfortLevel})`

      const endNumber = group.startNumber + group.quantity - 1
      const idRange = group.idPrefix
        ? `${group.idPrefix}-${group.row}${group.startNumber} .. ${group.idPrefix}-${group.row}${endNumber}`
        : '(empty ID prefix — rejected by ConcertService)'

      titleGroup.append(
        createEl(
          'p',
          'configured-group-title',
          `${group.section} · Row ${group.row} · ${group.quantity} × ${categoryTitle}`,
        ),
        createEl(
          'p',
          'configured-group-meta',
          `${formatCurrency(group.price)} each · IDs: ${idRange}`,
        ),
      )

      const flags: string[] = []
      if (group.seatType === 'vip') {
        if (group.loungeAccess) flags.push('Lounge')
        if (group.meetAndGreetIncluded) flags.push('Meet & Greet')
        if (group.complimentaryDrink) flags.push('Drink')
      }
      if (group.isAccessible) flags.push('Accessible')
      if (group.hasObstructedView) flags.push('Obstructed view')

      if (flags.length > 0) {
        titleGroup.append(
          createEl('p', 'configured-group-flags', `Options: ${flags.join(' · ')}`),
        )
      }

      const btnRow = createEl('div', 'banner-actions')
      const editBtn = createEl('button', 'btn btn-ghost btn-sm', 'Edit')
      editBtn.type = 'button'
      editBtn.addEventListener('click', () => {
        this.editingUid = group.uid
        this.draft = {
          seatType: group.seatType,
          section: group.section,
          row: group.row,
          idPrefix: group.idPrefix,
          startNumber: String(group.startNumber),
          quantity: String(group.quantity),
          price: String(group.price),
          comfortLevel: group.comfortLevel,
          loungeAccess: group.loungeAccess,
          meetAndGreetIncluded: group.meetAndGreetIncluded,
          complimentaryDrink: group.complimentaryDrink,
          categoryName: group.categoryName,
          isAccessible: group.isAccessible,
          hasObstructedView: group.hasObstructedView,
        }
        this.validationError = null
        this.onChange()
      })

      const removeBtn = createEl('button', 'btn btn-danger-outline btn-sm', 'Remove')
      removeBtn.type = 'button'
      removeBtn.addEventListener('click', () => {
        this.groups = this.groups.filter((g) => g.uid !== group.uid)
        if (this.editingUid === group.uid) {
          this.editingUid = null
        }
        this.onChange()
      })

      btnRow.append(editBtn, removeBtn)
      top.append(titleGroup, btnRow)

      // Mini seat chips preview
      const chips = createEl('div', 'mini-seat-strip')
      const previewCount = Math.min(group.quantity, 12)
      for (let i = 0; i < previewCount; i++) {
        const num = group.startNumber + i
        chips.append(
          createEl(
            'span',
            `mini-seat-chip seat-${group.seatType}`,
            `${group.row}${num}`,
          ),
        )
      }
      if (group.quantity > previewCount) {
        chips.append(
          createEl('span', 'mini-seat-more', `+${group.quantity - previewCount} more`),
        )
      }

      item.append(top, chips)
      list.append(item)
    }

    preview.append(list)
    return preview
  }

  private createTextField(
    id: string,
    labelText: string,
    value: string,
    placeholder: string,
    onInput: (val: string) => void,
  ): HTMLElement {
    const field = createEl('div', 'field-stack')
    const label = createEl('label', 'field-label', labelText)
    label.htmlFor = id
    const input = createEl('input', 'text-input')
    input.id = id
    input.type = 'text'
    input.placeholder = placeholder
    input.value = value
    input.addEventListener('input', () => {
      onInput(input.value)
    })
    field.append(label, input)
    return field
  }

  private createNumberField(
    id: string,
    labelText: string,
    value: string,
    min: string,
    onInput: (val: string) => void,
  ): HTMLElement {
    const field = createEl('div', 'field-stack')
    const label = createEl('label', 'field-label', labelText)
    label.htmlFor = id
    const input = createEl('input', 'text-input')
    input.id = id
    input.type = 'number'
    input.min = min
    input.value = value
    input.addEventListener('input', () => {
      onInput(input.value)
    })
    field.append(label, input)
    return field
  }

  private createCheckbox(
    id: string,
    labelText: string,
    checked: boolean,
    onChange: (checked: boolean) => void,
  ): HTMLElement {
    const wrap = createEl('label', 'checkbox-pill')
    wrap.htmlFor = id
    const box = document.createElement('input')
    box.id = id
    box.type = 'checkbox'
    box.checked = checked
    box.addEventListener('change', () => {
      onChange(box.checked)
    })
    wrap.append(box, createEl('span', undefined, labelText))
    return wrap
  }
}
