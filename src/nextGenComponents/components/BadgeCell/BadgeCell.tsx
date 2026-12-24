import { useCallback, useEffect, useRef, useState } from 'react'

import Badge, { badgeVariants, type BadgeProps } from '../Badge'
import { Popover, PopoverContent, PopoverTrigger } from '../../ui/popover'
import { cn, FOCUS_RING_CLASSES } from '../../lib/utils'

export type BadgeItem = {
  key: string
  value?: string
}

export type BadgeCellProps = {
  badges: BadgeItem[]
  delimiter?: string
  maxVisible?: number
  className?: string
  /** The look of the badges, see Badge (`default` - colored, `neutral` - gray) */
  variant?: BadgeVariant
}

type BadgeVariant = Extract<BadgeProps['variant'], 'default' | 'neutral'>

// the room kept for the "+N" button, as wide as its font makes it (up to "+99")
const OVERFLOW_BADGE_WIDTH: Record<NonNullable<BadgeVariant>, number> = {
  default: 36,
  neutral: 44
}
const BADGE_GAP: Record<NonNullable<BadgeVariant>, number> = {
  default: 4,
  neutral: 8
}

const formatLabel = (badge: BadgeItem, delimiter: string) => {
  if (!badge.value) return badge.key
  return `${badge.key}${delimiter}${badge.value}`
}

const BadgeCell = ({
  badges,
  delimiter = ':',
  maxVisible,
  className,
  variant = 'default'
}: BadgeCellProps) => {
  const containerRef = useRef<HTMLDivElement>(null)
  const measureRef = useRef<HTMLDivElement>(null)
  const lastThrottleCallRef = useRef(0)
  const throttleTimeoutIdRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const [visibleCount, setVisibleCount] = useState(badges.length)

  const isNeutral = variant === 'neutral'

  const calculateVisibleCount = useCallback(() => {
    const container = containerRef.current
    const measure = measureRef.current
    if (!container || !measure) return

    const containerWidth = container.offsetWidth

    if (maxVisible !== undefined) {
      setVisibleCount(Math.min(maxVisible, badges.length))
      return
    }

    const gap = BADGE_GAP[variant]
    const badgeElements = measure.children
    let totalWidth = 0
    let count = 0

    for (let i = 0; i < badgeElements.length; i++) {
      const badgeWidth = (badgeElements[i] as HTMLElement).offsetWidth + gap
      const needsOverflow = i < badges.length - 1
      const availableWidth = needsOverflow
        ? containerWidth - OVERFLOW_BADGE_WIDTH[variant] - gap
        : containerWidth

      if (totalWidth + badgeWidth <= availableWidth) {
        totalWidth += badgeWidth
        count++
      } else {
        break
      }
    }

    // a neutral badge can be cut, so the first one is always shown: "+1" alone would tell nothing
    setVisibleCount(variant === 'neutral' ? Math.max(count, 1) : count)
  }, [badges.length, maxVisible, variant])

  const cancelThrottledCalculate = useCallback(() => {
    if (throttleTimeoutIdRef.current) {
      clearTimeout(throttleTimeoutIdRef.current)
      throttleTimeoutIdRef.current = null
    }
  }, [])

  const throttledCalculate = useCallback(() => {
    const now = Date.now()
    const remaining = 150 - (now - lastThrottleCallRef.current)

    if (remaining <= 0) {
      lastThrottleCallRef.current = now
      calculateVisibleCount()
    } else if (!throttleTimeoutIdRef.current) {
      throttleTimeoutIdRef.current = setTimeout(() => {
        lastThrottleCallRef.current = Date.now()
        throttleTimeoutIdRef.current = null
        calculateVisibleCount()
      }, remaining)
    }
  }, [calculateVisibleCount])

  // the observer measures when it starts: it starts again when the labels change in a container that kept its width
  // (e.g. an edited row)
  const badgesKey = badges.map(badge => formatLabel(badge, delimiter)).join('\n')

  useEffect(() => {
    const observer = new ResizeObserver(throttledCalculate)
    if (containerRef.current) {
      observer.observe(containerRef.current)
    }

    return () => {
      observer.disconnect()
      cancelThrottledCalculate()
    }
  }, [badgesKey, calculateVisibleCount, throttledCalculate, cancelThrottledCalculate])

  if (badges.length === 0) {
    return null
  }

  const visibleBadges = badges.slice(0, visibleCount)
  const hiddenBadges = badges.slice(visibleCount)
  const hiddenCount = hiddenBadges.length

  return (
    <div
      ref={containerRef}
      data-testid="badge-cell"
      className={cn(
        'relative flex items-center min-w-0 overflow-hidden',
        isNeutral ? 'gap-2' : 'gap-1',
        className
      )}
    >
      <div
        ref={measureRef}
        aria-hidden
        className="absolute top-0 left-0 flex items-center gap-1 invisible pointer-events-none whitespace-nowrap"
      >
        {badges.map((badge, index) => (
          <Badge
            key={`measure-${badge.key}-${index}`}
            label={formatLabel(badge, delimiter)}
            variant={variant}
          />
        ))}
      </div>

      {visibleBadges.map((badge, index) => (
        <Badge
          key={`${badge.key}-${index}`}
          label={formatLabel(badge, delimiter)}
          variant={variant}
          className={isNeutral ? 'min-w-0' : undefined}
        >
          {isNeutral ? (
            <span className="truncate" title={formatLabel(badge, delimiter)}>
              {formatLabel(badge, delimiter)}
            </span>
          ) : undefined}
        </Badge>
      ))}

      {hiddenCount > 0 && (
        <Popover>
          <PopoverTrigger asChild>
            <button
              type="button"
              // the accessible name keeps the visible text (the `default` one is unchanged: no label)
              aria-label={isNeutral ? `+${hiddenCount} more` : undefined}
              data-testid="badge-cell-overflow"
              className={cn(
                badgeVariants({ variant }),
                'justify-center cursor-pointer border-0',
                isNeutral && ['shrink-0', FOCUS_RING_CLASSES]
              )}
            >
              +{hiddenCount}
            </button>
          </PopoverTrigger>
          <PopoverContent
            side="top"
            align="start"
            className={cn(
              'w-auto max-h-[200px] overflow-y-auto p-2 bg-white text-igz-primary border border-igz-gray-light',
              isNeutral && 'max-w-[min(360px,90vw)]'
            )}
            data-testid="badge-cell-hidden-badges"
          >
            <div className={cn('flex flex-col gap-1.5', isNeutral && 'items-start')}>
              {hiddenBadges.map((badge, index) => (
                <span
                  key={`hidden-${badge.key}-${index}`}
                  // the neutral chips are truncated: the title shows the whole value
                  title={isNeutral ? formatLabel(badge, delimiter) : undefined}
                  className={cn(
                    badgeVariants({ variant }),
                    isNeutral && 'block max-w-full truncate'
                  )}
                  data-testid="badge-cell-hidden-badge"
                >
                  {formatLabel(badge, delimiter)}
                </span>
              ))}
            </div>
          </PopoverContent>
        </Popover>
      )}
    </div>
  )
}

export default BadgeCell
