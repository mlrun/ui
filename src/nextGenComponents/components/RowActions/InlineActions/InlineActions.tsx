import { FC } from 'react'

import { Button } from '../../../ui/button'
import { cn } from '../../../lib/utils'
import { ActionMenuItem } from '../../../types/table/rowAction'

type InlineActionsProps = {
  actions: ActionMenuItem[]
}

// The row's actions as icon buttons side by side, shown when the row is hovered (always on a touch screen).
// A disabled action with a tooltip (the reason it is disabled) is `aria-disabled`, not `disabled`: a disabled button
// gets no hover, so its tooltip would never show. Its click does nothing.
const InlineActions: FC<InlineActionsProps> = ({ actions }) => {
  const visible = actions.filter(action => !action.hidden)

  if (!visible.length) return null

  return (
    <div
      className="flex items-center justify-end gap-2 pr-4 opacity-0 transition-opacity group-hover:opacity-100 focus-within:opacity-100 [@media(hover:none)]:opacity-100"
      data-testid="row-actions-inline"
    >
      {visible.map(({ label, icon: Icon, onClick, disabled, tooltip, variant, className }) => (
        <Button
          key={label}
          type="button"
          variant="rounded"
          size="icon"
          aria-label={label}
          aria-disabled={disabled || undefined}
          tooltip={tooltip ?? label}
          disabled={disabled && !tooltip}
          data-testid={`row-action-${label}`}
          className={cn(
            // the icon takes the button's color: gray, the danger red on hover, light gray when disabled
            'h-8 w-8 min-w-0 p-0 text-igz-secondary [&_svg]:size-6 [&_path[fill]]:fill-current disabled:border-0 disabled:bg-transparent disabled:[&_svg]:text-igz-gray',
            'aria-disabled:text-igz-gray aria-disabled:hover:bg-transparent',
            variant === 'danger' && !disabled && 'hover:text-igz-danger',
            className
          )}
          onClick={event => {
            event.stopPropagation()
            if (!disabled) onClick()
          }}
        >
          {Icon && <Icon aria-hidden="true" />}
        </Button>
      ))}
    </div>
  )
}

export default InlineActions
