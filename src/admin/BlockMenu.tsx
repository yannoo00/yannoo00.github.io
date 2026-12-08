import { useEffect, useRef, useState } from 'react'
import { BLOCK_GROUPS, type BlockKey } from './blockItems'

interface BlockMenuProps {
  left: number
  top: number
  /** 선택 영역 위쪽에 띄울 때. top이 메뉴의 아래 끝이 된다. */
  above?: boolean
  /**
   * 방향키·Enter로 메뉴 항목을 고를지. 끄면(글을 드래그로 선택해 띄운 경우) 이동 키는
   * 편집기로 넘어가 선택 영역을 늘리거나 옮기고, 메뉴는 마우스로만 고른다.
   */
  keyboard?: boolean
  onPick: (key: BlockKey) => void
  onClose: () => void
}

const ITEMS = BLOCK_GROUPS.flatMap((g) => g.items)

/** 커서·선택 영역을 옮기는 키. 키보드로 고르지 않는 메뉴에서는 편집기가 받는다. */
const NAV_KEYS = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Home', 'End', 'PageUp', 'PageDown'])

/**
 * 블록 손잡이(::)를 누르거나 글을 선택했을 때 띄우는 메뉴.
 * '/' 메뉴와 똑같이 보이도록 Crepe 메뉴의 마크업과 클래스를 그대로 쓴다.
 */
export default function BlockMenu({ left, top, above, keyboard = true, onPick, onClose }: BlockMenuProps) {
  const [hover, setHover] = useState(keyboard ? 0 : -1)
  const keyboardRef = useRef(keyboard)
  keyboardRef.current = keyboard
  const hoverRef = useRef(0)
  hoverRef.current = hover
  const groupsRef = useRef<HTMLDivElement>(null)
  const pickRef = useRef(onPick)
  const closeRef = useRef(onClose)
  pickRef.current = onPick
  closeRef.current = onClose

  const scrollTo = (index: number) => {
    const box = groupsRef.current
    const target = box?.querySelector<HTMLElement>(`[data-index="${index}"]`)
    if (box && target) box.scrollTop = target.offsetTop - box.offsetTop
  }

  useEffect(() => {
    const keydown = (e: KeyboardEvent) => {
      // 메뉴가 받은 키는 편집기까지 가지 않게 막는다
      const consume = () => {
        e.preventDefault()
        e.stopPropagation()
      }
      if (e.key === 'Escape') {
        consume()
        closeRef.current()
      } else if (!keyboardRef.current) {
        // 이동 키는 편집기가 처리하고, 선택이 풀리면 편집기 쪽에서 메뉴를 닫는다
        if (!NAV_KEYS.has(e.key) && !['Shift', 'Control', 'Alt', 'Meta'].includes(e.key)) closeRef.current()
      } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        consume()
        const next = Math.max(0, Math.min(ITEMS.length - 1, hoverRef.current + (e.key === 'ArrowDown' ? 1 : -1)))
        setHover(next)
        scrollTo(next)
      } else if (e.key === 'Enter') {
        consume()
        pickRef.current(ITEMS[hoverRef.current].key)
      } else if (!['Shift', 'Control', 'Alt', 'Meta'].includes(e.key)) {
        closeRef.current()
      }
    }
    window.addEventListener('keydown', keydown, { capture: true })
    return () => window.removeEventListener('keydown', keydown, { capture: true })
  }, [])

  let index = 0
  const ranges = BLOCK_GROUPS.map((g) => {
    const start = index
    index += g.items.length
    return [start, index] as const
  })

  return (
    <div className={`milkdown block-menu-host${above ? ' above' : ''}`} style={{ left, top }}>
      {/* 누르는 순간 편집기의 선택이 풀리지 않도록 포커스를 옮기지 않는다 */}
      <div className="milkdown-slash-menu" data-show="true" onMouseDown={(e) => e.preventDefault()}>
        <nav className="tab-group">
          <ul>
            {BLOCK_GROUPS.map((group, g) => (
              <li
                key={group.key}
                className={hover >= ranges[g][0] && hover < ranges[g][1] ? 'selected' : ''}
                onClick={() => {
                  setHover(ranges[g][0])
                  scrollTo(ranges[g][0])
                }}
              >
                {group.label}
              </li>
            ))}
          </ul>
        </nav>
        <div className="menu-groups" ref={groupsRef}>
          {BLOCK_GROUPS.map((group, g) => (
            <div key={group.key} className="menu-group">
              <h6>{group.label}</h6>
              <ul role="menu" aria-label={group.label}>
                {group.items.map((item, i) => {
                  const at = ranges[g][0] + i
                  return (
                    <li
                      key={item.key}
                      role="menuitem"
                      data-index={at}
                      className={hover === at ? 'hover' : ''}
                      onMouseEnter={() => setHover(at)}
                      onClick={() => onPick(item.key)}
                    >
                      <span className="milkdown-icon" dangerouslySetInnerHTML={{ __html: item.icon }} />
                      <span>{item.label}</span>
                    </li>
                  )
                })}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
