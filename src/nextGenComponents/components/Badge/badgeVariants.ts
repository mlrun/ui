import { cva } from 'class-variance-authority'

import { getBadgeColor } from './badge.utils'

const defaultColor = getBadgeColor()

export const badgeVariants = cva(
  'inline-flex items-center gap-1 rounded px-2 py-0.5 text-xs font-medium whitespace-nowrap leading-normal [&_svg]:size-3.5 [&_svg]:shrink-0',
  {
    variants: {
      variant: {
        default: [defaultColor.bg, defaultColor.text],
        // a value chip in the running text size
        neutral: 'bg-igz-gray-light text-igz-primary text-[15px] font-normal py-1',
        warning:
          'bg-igz-warning-bg text-igz-warning-text text-[15px] font-normal py-1 pl-1.5 pr-2 [&_svg]:size-4'
      }
    },
    defaultVariants: {
      variant: 'default'
    }
  }
)
