import { type ReactNode } from 'react'
import { cva, type VariantProps } from 'class-variance-authority'
import { CircleAlert, Info, TriangleAlert } from 'lucide-react'

import { cn } from '../../lib/utils'

// An inline message: a tinted block with no border
const alertVariants = cva(
  'flex items-center gap-2 min-h-9 rounded px-2 py-1 text-[15px] text-igz-primary [&_svg]:size-4 [&_svg]:shrink-0',
  {
    variants: {
      variant: {
        // a filled triangle: the orange fill, the "!" drawn by the white stroke
        warning: 'bg-status-error/15 [&_svg]:fill-status-error [&_svg]:text-white',
        // the app's danger red (igz-controls `$amaranth`), e.g. a request that failed
        error: 'bg-igz-danger/10 [&_svg]:text-igz-danger',
        info: 'bg-igz-tab-active-bg [&_svg]:text-igz-purple'
      }
    },
    defaultVariants: {
      variant: 'info'
    }
  }
)

const ICONS = {
  warning: TriangleAlert,
  error: CircleAlert,
  info: Info
} as const

export type AlertProps = VariantProps<typeof alertVariants> & {
  children: ReactNode
  className?: string
  'data-testid'?: string
}

const Alert = ({ children, className, variant, 'data-testid': testId = 'alert' }: AlertProps) => {
  const Icon = ICONS[variant ?? 'info']

  return (
    <div
      // announced at once, for a failure only: a warning or an info is a part of the page
      role={variant === 'error' ? 'alert' : undefined}
      data-testid={testId}
      className={cn(alertVariants({ variant }), className)}
    >
      <Icon aria-hidden="true" />
      <div className="min-w-0 wrap-break-word">{children}</div>
    </div>
  )
}

export default Alert
