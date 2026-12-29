import { type MouseEvent, type PointerEvent, useCallback, useEffect, useLayoutEffect, useRef } from 'react'
import { useMediaQuery } from '../../lib/useMediaQuery'

// The dark shape behind the selected item of the phone menu. Its left and right
// edges move on their own springs: the leading edge runs ahead, the trailing
// edge follows, and the middle narrows like an hourglass while they are apart.

// How far the shape's box reaches past the items. Same as .indicator in the CSS.
const BLEED = 4
const RADIUS = 22
const DRAG_START = 6

// Speed and damping. Damping 1 never bounces, 0.8 bounces a little.
const springs = {
  dragLead: { speed: 55, damping: 1 },
  dragTrail: { speed: 26, damping: 1 },
  settleLead: { speed: 24, damping: 0.8 },
  settleTrail: { speed: 15, damping: 0.8 },
}

type Edge = { at: number; velocity: number }
type Drag = {
  id: number
  startX: number
  startY: number
  // Distance from the finger to the middle of the shape, so it doesn't jump.
  grip: number
  moving: boolean
  middle: number
  lastX: number
  lastTime: number
  velocity: number
}

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))

function move(edge: Edge, target: number, { speed, damping }: { speed: number; damping: number }, seconds: number) {
  edge.velocity += (speed * speed * (target - edge.at) - 2 * damping * speed * edge.velocity) * seconds
  edge.at += edge.velocity * seconds
}

function hourglass(left: number, right: number, height: number, itemWidth: number) {
  const width = right - left
  const stretch = clamp((width - itemWidth) / itemWidth, 0, 1)
  const eased = stretch * (2 - stretch)
  const top = BLEED + 2 * eased
  const bottom = BLEED + height - 2 * eased
  const waist = height * 0.3 * eased
  const r = Math.min(RADIUS, width / 2, (bottom - top) / 2)
  const middle = (left + right) / 2
  const bend = (width / 2 - r) * 0.55
  const n = (value: number) => value.toFixed(2)
  return (
    `M${n(left + r)} ${n(top)}` +
    `C${n(left + r + bend)} ${n(top)} ${n(middle - bend)} ${n(top + waist)} ${n(middle)} ${n(top + waist)}` +
    `S${n(right - r - bend)} ${n(top)} ${n(right - r)} ${n(top)}` +
    `A${n(r)} ${n(r)} 0 0 1 ${n(right)} ${n(top + r)}V${n(bottom - r)}` +
    `A${n(r)} ${n(r)} 0 0 1 ${n(right - r)} ${n(bottom)}` +
    `C${n(right - r - bend)} ${n(bottom)} ${n(middle + bend)} ${n(bottom - waist)} ${n(middle)} ${n(bottom - waist)}` +
    `S${n(left + r + bend)} ${n(bottom)} ${n(left + r)} ${n(bottom)}` +
    `A${n(r)} ${n(r)} 0 0 1 ${n(left)} ${n(bottom - r)}V${n(top + r)}` +
    `A${n(r)} ${n(r)} 0 0 1 ${n(left + r)} ${n(top)}Z`
  )
}

// `current` is the selected item, or -1 when the open page is not in the menu.
export function useElasticMenu(count: number, current: number, onChoose: (index: number) => void) {
  const isPhone = useMediaQuery('(max-width: 767.98px)')
  const lessMotion = useMediaQuery('(prefers-reduced-motion: reduce)')
  const indicatorRef = useRef<HTMLDivElement>(null)
  const size = useRef({ item: 0, height: 0 })
  const edges = useRef<{ left: Edge; right: Edge } | null>(null)
  const chosen = useRef(current)
  const drag = useRef<Drag | null>(null)
  const ignoreClick = useRef(false)
  const direction = useRef(1)
  const frame = useRef(0)

  const draw = useCallback(() => {
    const indicator = indicatorRef.current
    if (!indicator) return
    const { item, height } = size.current
    if (!edges.current || !item) {
      indicator.style.clipPath = 'inset(50%)'
      return
    }
    const left = clamp(edges.current.left.at, 0, item * count + BLEED)
    const right = clamp(edges.current.right.at, left + item * 0.6, item * count + 2 * BLEED)
    indicator.style.clipPath = `path("${hourglass(left, right, height, item)}")`
  }, [count])

  // Where both edges want to be for a position such as 1.4, between two items.
  // One edge moves early and the other late, so the shape is widest halfway.
  const targets = useCallback((position: number) => {
    const { item } = size.current
    const from = Math.floor(position)
    const part = position - from
    return {
      left: BLEED + item * (from + part ** 2.4),
      right: BLEED + item * (from + 2 - (1 - part) ** 2.4),
    }
  }, [])

  const jump = useCallback(
    (index: number) => {
      cancelAnimationFrame(frame.current)
      frame.current = 0
      const at = targets(index)
      edges.current = index < 0 ? null : { left: { at: at.left, velocity: 0 }, right: { at: at.right, velocity: 0 } }
      draw()
    },
    [draw, targets],
  )

  const animate = useCallback(() => {
    if (frame.current) return
    let before = performance.now()
    const step = (now: number) => {
      frame.current = 0
      const shape = edges.current
      if (!shape) return
      const { item } = size.current
      const finger = drag.current?.moving ? drag.current : null
      const target = targets(finger ? clamp(finger.middle / item - 0.5, 0, count - 1) : chosen.current)
      if (finger) {
        const distance = target.left + target.right - shape.left.at - shape.right.at
        if (Math.abs(distance) > 2) direction.current = Math.sign(distance)
      }
      const lead = finger ? springs.dragLead : springs.settleLead
      const trail = finger ? springs.dragTrail : springs.settleTrail

      // Small equal steps keep the springs stable when a frame comes late.
      const seconds = clamp((now - before) / 1000, 0, 0.034)
      before = now
      const steps = Math.max(1, Math.ceil(seconds / 0.004))
      for (let i = 0; i < steps; i++) {
        move(shape.left, target.left, direction.current < 0 ? lead : trail, seconds / steps)
        move(shape.right, target.right, direction.current > 0 ? lead : trail, seconds / steps)
      }

      const resting = [
        [shape.left, target.left] as const,
        [shape.right, target.right] as const,
      ].every(([edge, to]) => Math.abs(edge.at - to) < 0.1 && Math.abs(edge.velocity) < 4)
      if (resting) {
        shape.left = { at: target.left, velocity: 0 }
        shape.right = { at: target.right, velocity: 0 }
      }
      draw()
      if (!resting) frame.current = requestAnimationFrame(step)
    }
    frame.current = requestAnimationFrame(step)
  }, [count, draw, targets])

  const settle = useCallback(
    (index: number) => {
      chosen.current = index
      const shape = edges.current
      if (index < 0 || !shape || lessMotion) return jump(index)
      const to = targets(index)
      const distance = to.left + to.right - shape.left.at - shape.right.at
      if (Math.abs(distance) > 2) direction.current = Math.sign(distance)
      animate()
    },
    [animate, jump, lessMotion, targets],
  )

  // Follows the page, also after a tap or the phone's Back button.
  const settleRef = useRef(settle)
  useLayoutEffect(() => {
    settleRef.current = settle
  }, [settle])
  useLayoutEffect(() => {
    if (!drag.current?.moving) settleRef.current(current)
    else chosen.current = current
  }, [current])

  // Measures the items, now and when the screen turns or changes size.
  useLayoutEffect(() => {
    const indicator = indicatorRef.current
    if (!isPhone || !indicator) return
    const measure = () => {
      size.current = {
        item: (indicator.offsetWidth - 2 * BLEED) / count,
        height: indicator.offsetHeight - 2 * BLEED,
      }
      jump(chosen.current)
    }
    measure()
    const observer = new ResizeObserver(() => {
      const item = (indicator.offsetWidth - 2 * BLEED) / count
      const height = indicator.offsetHeight - 2 * BLEED
      if (item !== size.current.item || height !== size.current.height) measure()
    })
    observer.observe(indicator)
    return () => observer.disconnect()
  }, [count, isPhone, jump])

  useEffect(
    () => () => {
      cancelAnimationFrame(frame.current)
      frame.current = 0
    },
    [],
  )

  const fingerX = (event: PointerEvent<HTMLElement>) =>
    event.clientX - event.currentTarget.getBoundingClientRect().left

  const onPointerDown = (event: PointerEvent<HTMLElement>) => {
    ignoreClick.current = false
    if (!event.isPrimary || event.button !== 0 || !size.current.item) return
    const x = fingerX(event)
    const { item } = size.current
    const middle = (chosen.current + 0.5) * item
    const onShape = chosen.current >= 0 && Math.abs(x - middle) <= item / 2
    drag.current = {
      id: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      grip: onShape ? middle - x : 0,
      moving: false,
      middle: x,
      lastX: event.clientX,
      lastTime: event.timeStamp,
      velocity: 0,
    }
  }

  const onPointerMove = (event: PointerEvent<HTMLElement>) => {
    const now = drag.current
    if (!now || now.id !== event.pointerId) return
    if (!now.moving) {
      const across = Math.abs(event.clientX - now.startX)
      if (across < DRAG_START || across < Math.abs(event.clientY - now.startY)) return
      now.moving = true
      ignoreClick.current = true
      event.currentTarget.setPointerCapture(event.pointerId)
      if (!edges.current) jump(clamp(Math.floor(fingerX(event) / size.current.item), 0, count - 1))
    }
    const seconds = (event.timeStamp - now.lastTime) / 1000
    if (seconds > 0) {
      now.velocity = 0.6 * now.velocity + 0.4 * ((event.clientX - now.lastX) / seconds)
      now.lastX = event.clientX
      now.lastTime = event.timeStamp
    }
    now.middle = fingerX(event) + now.grip
    if (lessMotion) jump(nearest(now.middle))
    else animate()
  }

  const nearest = (middle: number) => clamp(Math.floor(middle / size.current.item), 0, count - 1)

  const onPointerUp = (event: PointerEvent<HTMLElement>) => {
    const now = drag.current
    if (!now || now.id !== event.pointerId) return
    drag.current = null
    if (!now.moving) return
    // A quick flick carries on a little. A finger that has stopped doesn't.
    const flick = event.timeStamp - now.lastTime < 60 ? now.velocity * 0.08 : 0
    const reach = size.current.item * 0.5
    const index = nearest(now.middle + clamp(flick, -reach, reach))
    const isNew = index !== current
    settle(index)
    if (isNew) onChoose(index)
  }

  // The phone took over the touch, for example to scroll the page.
  const onPointerCancel = (event: PointerEvent<HTMLElement>) => {
    if (drag.current?.id !== event.pointerId) return
    drag.current = null
    settle(current)
  }

  // Lifting the finger after a drag must not also count as a tap on a link.
  const onClickCapture = (event: MouseEvent) => {
    if (!ignoreClick.current) return
    ignoreClick.current = false
    event.preventDefault()
    event.stopPropagation()
  }

  return {
    indicatorRef,
    touch: isPhone
      ? {
          onPointerDown,
          onPointerMove,
          onPointerUp,
          onPointerCancel,
          onClickCapture,
          onDragStart: (event: { preventDefault: () => void }) => event.preventDefault(),
        }
      : {},
  }
}
