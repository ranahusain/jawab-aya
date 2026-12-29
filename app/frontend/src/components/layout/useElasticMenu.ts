import { type MouseEvent, type PointerEvent, useCallback, useEffect, useLayoutEffect, useRef } from 'react'
import { useMediaQuery } from '../../lib/useMediaQuery'

// The dark shape behind the selected menu item. Its left and right edges move on
// their own springs: the leading edge runs ahead, the trailing edge follows, and
// the middle narrows like an hourglass while they are apart. The glass bar around
// the menu narrows at the same place and its ends move out a little.

// How far the shape's box reaches past the items. Same as .indicator in the CSS.
const BLEED = 4
// How far the glass box reaches past the bar. Same as .glass in the CSS.
const ROOM = 8
const BAR_WAIST = 9
const BAR_STRETCH = 5
const DRAG_START = 6

// Speed and damping. Damping 1 never bounces, 0.8 bounces a little.
const springs = {
  dragLead: { speed: 55, damping: 1 },
  dragTrail: { speed: 26, damping: 1 },
  settleLead: { speed: 24, damping: 0.8 },
  settleTrail: { speed: 15, damping: 0.8 },
}

type Item = { left: number; right: number }
type Size = {
  items: Item[]
  height: number
  radius: number
  bar: { width: number; height: number; radius: number; menuLeft: number }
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

const mix = (from: number, to: number, part: number) => from + (to - from) * part
const center = (item: Item) => (item.left + item.right) / 2

type Box = { left: number; right: number; top: number; bottom: number; radius: number }

// A rounded box whose top and bottom edges bend inwards between two points.
function hourglass(box: Box, from: number, to: number, waist: number) {
  const { left, right, top, bottom, radius: r } = box
  const middle = (from + to) / 2
  const bend = ((to - from) / 2) * 0.55
  const n = (value: number) => value.toFixed(2)
  const corner = `A${n(r)} ${n(r)} 0 0 1`
  return (
    `M${n(left + r)} ${n(top)}H${n(from)}` +
    `C${n(from + bend)} ${n(top)} ${n(middle - bend)} ${n(top + waist)} ${n(middle)} ${n(top + waist)}` +
    `S${n(to - bend)} ${n(top)} ${n(to)} ${n(top)}H${n(right - r)}` +
    `${corner} ${n(right)} ${n(top + r)}V${n(bottom - r)}` +
    `${corner} ${n(right - r)} ${n(bottom)}H${n(to)}` +
    `C${n(to - bend)} ${n(bottom)} ${n(middle + bend)} ${n(bottom - waist)} ${n(middle)} ${n(bottom - waist)}` +
    `S${n(from + bend)} ${n(bottom)} ${n(from)} ${n(bottom)}H${n(left + r)}` +
    `${corner} ${n(left)} ${n(bottom - r)}V${n(top + r)}` +
    `${corner} ${n(left + r)} ${n(top)}Z`
  )
}

const nowhere: Item = { left: 0, right: 0 }

// The two items beside a position such as 1.4.
function around(items: Item[], position: number) {
  const first = items[Math.floor(position)] ?? nowhere
  return { first, second: items[Math.floor(position) + 1] ?? first, part: position - Math.floor(position) }
}

function widthAt(items: Item[], position: number) {
  const { first, second, part } = around(items, position)
  return mix(first.right - first.left, second.right - second.left, part)
}

// The other way round: 1.4 for a point between the middles of items 1 and 2.
function positionOf(items: Item[], x: number) {
  for (let i = 0; i < items.length - 1; i++) {
    const here = center(items[i] ?? nowhere)
    const next = center(items[i + 1] ?? nowhere)
    if (x < next) return i + clamp((x - here) / (next - here), 0, 1)
  }
  return items.length - 1
}

// `current` is the selected item, or -1 when the open page is not in the menu.
export function useElasticMenu(current: number, onChoose: (index: number) => void) {
  const lessMotion = useMediaQuery('(prefers-reduced-motion: reduce)')
  const barRef = useRef<HTMLElement>(null)
  const glassRef = useRef<HTMLDivElement>(null)
  const shadowRef = useRef<HTMLDivElement>(null)
  const indicatorRef = useRef<HTMLDivElement>(null)
  const size = useRef<Size | null>(null)
  const edges = useRef<{ left: Edge; right: Edge } | null>(null)
  const chosen = useRef(current)
  const drag = useRef<Drag | null>(null)
  const ignoreClick = useRef(false)
  const direction = useRef(1)
  const frame = useRef(0)

  const draw = useCallback(() => {
    const indicator = indicatorRef.current
    const glass = glassRef.current
    const shadow = shadowRef.current
    const now = size.current
    if (!indicator || !glass || !shadow || !now) return
    const { items, height, radius, bar } = now

    let stretch = 0
    let from = bar.width / 2
    let to = from
    if (edges.current) {
      const end = items.at(-1)?.right ?? 0
      const left = clamp(edges.current.left.at, 0, end)
      const right = clamp(edges.current.right.at, left + 2 * radius, end + BLEED)
      // Items can have different widths, so compare with the width at this place.
      const restWidth = widthAt(items, positionOf(items, (left + right) / 2))
      const part = clamp((right - left - restWidth) / restWidth, 0, 1)
      stretch = part * (2 - part)
      const top = BLEED + 2 * stretch
      const bottom = BLEED + height - 2 * stretch
      const r = Math.min(radius, (right - left) / 2, (bottom - top) / 2)
      indicator.style.clipPath = `path("${hourglass({ left, right, top, bottom, radius: r }, left + r, right - r, height * 0.3 * stretch)}")`
      from = bar.menuLeft - BLEED + left + r
      to = bar.menuLeft - BLEED + right - r
    } else {
      indicator.style.clipPath = 'inset(50%)'
    }

    const box = {
      left: ROOM - BAR_STRETCH * stretch,
      right: ROOM + bar.width + BAR_STRETCH * stretch,
      top: ROOM,
      bottom: ROOM + bar.height,
      radius: bar.radius,
    }
    const outline = hourglass(
      box,
      Math.max(ROOM + from, box.left + bar.radius),
      Math.min(ROOM + to, box.right - bar.radius),
      BAR_WAIST * stretch,
    )
    glass.style.clipPath = `path("${outline}")`
    for (const line of glass.querySelectorAll('path')) line.setAttribute('d', outline)
    // The shadow shows only outside the glass, as with a normal box-shadow.
    shadow.style.clipPath = `path(evenodd, "M-60 -60H${bar.width + 80}V${bar.height + 80}H-60Z${outline}")`
  }, [])

  // Where both edges want to be for a position such as 1.4, between two items.
  // One edge moves early and the other late, so the shape is widest halfway.
  const targets = useCallback((position: number) => {
    const { first, second, part } = around(size.current?.items ?? [], position)
    return {
      left: mix(first.left, second.left, part ** 2.4),
      right: mix(first.right, second.right, 1 - (1 - part) ** 2.4),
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
      const items = size.current?.items ?? []
      const finger = drag.current?.moving ? drag.current : null
      const target = targets(finger ? positionOf(items, finger.middle) : chosen.current)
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
  }, [draw, targets])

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

  // Measures the menu, now and when the screen turns or changes size.
  useLayoutEffect(() => {
    const bar = barRef.current
    const indicator = indicatorRef.current
    if (!bar || !indicator) return
    let before = ''
    const measure = () => {
      const labels = [...indicator.children] as HTMLElement[]
      const [first] = labels
      if (!first) return
      const menuLeft = indicator.getBoundingClientRect().left + BLEED - bar.getBoundingClientRect().left
      const next: Size = {
        items: labels.map((label) => ({ left: label.offsetLeft, right: label.offsetLeft + label.offsetWidth })),
        height: first.offsetHeight,
        radius: parseFloat(getComputedStyle(first).borderTopLeftRadius),
        bar: {
          width: bar.offsetWidth,
          height: bar.offsetHeight,
          radius: parseFloat(getComputedStyle(bar).borderTopLeftRadius),
          menuLeft,
        },
      }
      const text = JSON.stringify(next)
      if (text === before) return
      before = text
      size.current = next
      jump(chosen.current)
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(bar)
    observer.observe(indicator)
    return () => observer.disconnect()
  }, [jump])

  useEffect(
    () => () => {
      cancelAnimationFrame(frame.current)
      frame.current = 0
    },
    [],
  )

  // Measured like the items, from the left side of the shape's box.
  const fingerX = (event: PointerEvent<HTMLElement>) =>
    event.clientX - event.currentTarget.getBoundingClientRect().left + BLEED
  const nearest = (x: number) => Math.round(positionOf(size.current?.items ?? [], x))

  const onPointerDown = (event: PointerEvent<HTMLElement>) => {
    ignoreClick.current = false
    if (!event.isPrimary || event.button !== 0) return
    const x = fingerX(event)
    const item = size.current?.items[chosen.current]
    drag.current = {
      id: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      grip: item && x >= item.left && x <= item.right ? center(item) - x : 0,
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
      if (!edges.current) jump(nearest(fingerX(event)))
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

  const onPointerUp = (event: PointerEvent<HTMLElement>) => {
    const now = drag.current
    if (!now || now.id !== event.pointerId) return
    drag.current = null
    if (!now.moving) return
    // A quick flick carries on a little. A finger that has stopped doesn't.
    const flick = event.timeStamp - now.lastTime < 60 ? now.velocity * 0.08 : 0
    const reach = widthAt(size.current?.items ?? [], nearest(now.middle)) / 2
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
    barRef,
    glassRef,
    shadowRef,
    indicatorRef,
    touch: {
      onPointerDown,
      onPointerMove,
      onPointerUp,
      onPointerCancel,
      onClickCapture,
      onDragStart: (event: { preventDefault: () => void }) => event.preventDefault(),
    },
  }
}
