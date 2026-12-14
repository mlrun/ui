import { FC } from 'react'

import { ActionMenuItem } from '../../types/table/rowAction'
import ActionMenu from './ActionMenu/ActionMenu'
import InlineActions from './InlineActions/InlineActions'
import SingleActionButton from './SingleActionButton/SingleActionButton'

export type RowActionsDisplay = 'menu' | 'inline'

type RowActionsProps = {
  actions: ActionMenuItem[]
  /** `menu` - the "⋮" menu (one icon for a single action, see `singleActionAsIcon`), `inline` - an icon per action */
  display?: RowActionsDisplay
}

const RowActions: FC<RowActionsProps> = ({ actions, display = 'menu' }) => {
  if (display === 'inline') {
    return <InlineActions actions={actions} />
  }

  const visible = actions.filter(a => !a.hidden)
  const enabled = visible.filter(a => !a.disabled)

  if (actions[0]?.singleActionAsIcon && enabled.length === 1) {
    return (
      <SingleActionButton
        icon={enabled[0].icon}
        onClick={enabled[0].onClick}
        tooltip={enabled[0].tooltip}
      />
    )
  }

  return <ActionMenu items={actions} />
}

export default RowActions
