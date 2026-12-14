import { type ReactNode } from 'react'
import { type VariantProps } from 'class-variance-authority'

import { cn } from '../../lib/utils'
import { badgeVariants } from './badgeVariants'

export type BadgeProps = VariantProps<typeof badgeVariants> & {
  label: string
  className?: string
  children?: ReactNode
  'data-testid'?: string
}

const Badge = ({
  label,
  className,
  children,
  variant,
  'data-testid': testId = 'badge'
}: BadgeProps) => (
  <span data-testid={testId} className={cn(badgeVariants({ variant }), className)}>
    {children ?? label}
  </span>
)

export default Badge
