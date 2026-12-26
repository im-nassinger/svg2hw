import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { SelectInputOption } from './SelectInputOption'
import './SelectInput.css'

export type SelectOption<T extends string> = {
  value: T
  label: string
  /** A small picture of what the choice does, shown left of its label in the open list. */
  preview?: ReactNode
}

type SelectInputProps<T extends string> = {
  label: string
  value: T
  options: SelectOption<T>[]
  onChange: (value: T) => void
}

const OPENING_KEYS = ['ArrowDown', 'ArrowUp', 'Enter', ' ']

/** The value as plain text with a chevron; clicking it opens a list of the choices below. */
export function SelectInput<T extends string>({ label, value, options, onChange }: SelectInputProps<T>) {
  const [isOpen, setIsOpen] = useState(false)
  const [activeIndex, setActiveIndex] = useState(0)
  const rootRef = useRef<HTMLSpanElement>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)
  const listRef = useRef<HTMLUListElement>(null)
  const listId = useId()

  const selectedIndex = options.findIndex((option) => option.value === value)
  const selectedLabel = options[selectedIndex]?.label ?? ''

  const open = () => {
    setActiveIndex(Math.max(selectedIndex, 0))
    setIsOpen(true)
  }
  const close = () => {
    setIsOpen(false)
    buttonRef.current?.focus()
  }
  const choose = (index: number) => {
    onChange(options[index].value)
    close()
  }

  useEffect(() => {
    if (!isOpen) return
    listRef.current?.focus()

    const closeOnOutsidePress = (event: PointerEvent) => {
      const pressedInside = rootRef.current?.contains(event.target as Node) ?? false
      if (!pressedInside) setIsOpen(false)
    }
    document.addEventListener('pointerdown', closeOnOutsidePress)
    return () => document.removeEventListener('pointerdown', closeOnOutsidePress)
  }, [isOpen])

  const onButtonKeyDown = (event: KeyboardEvent) => {
    if (!OPENING_KEYS.includes(event.key)) return
    event.preventDefault()
    open()
  }

  const onListKeyDown = (event: KeyboardEvent) => {
    const lastIndex = options.length - 1
    if (event.key === 'ArrowDown') setActiveIndex(Math.min(activeIndex + 1, lastIndex))
    else if (event.key === 'ArrowUp') setActiveIndex(Math.max(activeIndex - 1, 0))
    else if (event.key === 'Home') setActiveIndex(0)
    else if (event.key === 'End') setActiveIndex(lastIndex)
    else if (event.key === 'Enter' || event.key === ' ') choose(activeIndex)
    else if (event.key === 'Escape') close()
    else if (event.key === 'Tab') setIsOpen(false)
    else return
    if (event.key !== 'Tab') event.preventDefault()
  }

  const toggle = () => {
    if (isOpen) close()
    else open()
  }

  const activeOptionId = `${listId}-${activeIndex}`

  return (
    <span className="select-input" ref={rootRef}>
      <button
        type="button"
        ref={buttonRef}
        aria-label={label}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-controls={listId}
        onClick={toggle}
        onKeyDown={onButtonKeyDown}
      >
        {selectedLabel}
        <svg viewBox="0 0 10 10" aria-hidden="true">
          <path d="M2 3.5l3 3 3-3" />
        </svg>
      </button>
      {isOpen && (
        <ul id={listId} ref={listRef} role="listbox" aria-label={label} tabIndex={-1} aria-activedescendant={activeOptionId} onKeyDown={onListKeyDown}>
          {options.map((option, index) => (
            <SelectInputOption
              key={option.value}
              id={`${listId}-${index}`}
              label={option.label}
              preview={option.preview}
              selected={index === selectedIndex}
              active={index === activeIndex}
              onHover={() => setActiveIndex(index)}
              onChoose={() => choose(index)}
            />
          ))}
        </ul>
      )}
    </span>
  )
}
