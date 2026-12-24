/*
Copyright 2019 Iguazio Systems Ltd.

Licensed under the Apache License, Version 2.0 (the "License") with
an addition restriction as set forth herein. You may not use this
file except in compliance with the License. You may obtain a copy of
the License at http://www.apache.org/licenses/LICENSE-2.0.

Unless required by applicable law or agreed to in writing, software
distributed under the License is distributed on an "AS IS" BASIS,
WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or
implied. See the License for the specific language governing
permissions and limitations under the License.

In addition, you may not use the software for any purposes that are
illegal under applicable law, and the grant of the foregoing license
under the Apache 2.0 license is conditioned upon your compliance with
such restriction.
*/
import React, { useCallback, useState } from 'react'
import PropTypes from 'prop-types'
import { ChevronRight } from 'lucide-react'
import {
  Collapsible,
  CollapsibleTrigger,
  CollapsibleContent,
  cn,
  FOCUS_RING_CLASSES
} from 'nextGenComponents'

// `boxed` - a bordered box, `plain` - no box: a bold title and the content under it, e.g. a section of a form.
// `keepMounted` - the collapsed content is hidden, not unmounted, e.g. form fields that keep validating their values.
// `open` and `onOpenChange` make it controlled, e.g. kept open while a field in it is invalid
const CollapsibleSection = ({
  title,
  defaultOpen = false,
  children,
  className = '',
  keepMounted = false,
  onOpenChange,
  open,
  variant = 'boxed'
}) => {
  const [uncontrolledIsOpen, setUncontrolledIsOpen] = useState(defaultOpen)
  const isOpen = open ?? uncontrolledIsOpen
  const isPlain = variant === 'plain'

  const handleOpenChange = useCallback(
    nextOpen => {
      setUncontrolledIsOpen(nextOpen)
      onOpenChange?.(nextOpen)
    },
    [onOpenChange]
  )

  return (
    <Collapsible
      open={isOpen}
      onOpenChange={handleOpenChange}
      className={cn(
        !isPlain && 'bg-background border border-igz-gray-light rounded overflow-hidden',
        className
      )}
    >
      <CollapsibleTrigger
        className={cn(
          'flex items-center gap-0.5 w-full text-left cursor-pointer',
          isPlain
            ? 'h-12 pl-0.5 bg-transparent border-0 rounded'
            : 'h-14 pl-2 hover:bg-igz-accent-hover',
          isPlain && FOCUS_RING_CLASSES
        )}
        data-testid={`collapsible-trigger-${title}`}
      >
        <div className="flex items-center p-1 rounded-full shrink-0">
          <ChevronRight
            className={cn(
              'w-4 h-4 text-igz-primary transition-transform duration-200',
              isOpen && 'rotate-90'
            )}
          />
        </div>
        <span
          className={cn(
            isPlain ? 'text-base font-bold' : 'text-body',
            // after the size: `cn` takes `text-body` for a color, and the last color wins
            'text-igz-primary',
            !isPlain && (isOpen ? 'font-semibold' : 'font-normal')
          )}
        >
          {title}
        </span>
      </CollapsibleTrigger>
      <CollapsibleContent
        // Radix keeps a force-mounted content visible: closed, it is hidden here
        {...(keepMounted && { forceMount: true, hidden: !isOpen })}
        data-testid={`collapsible-content-${title}`}
      >
        <div className={isPlain ? 'pt-2' : 'pl-6 pr-5 pb-6'}>{children}</div>
      </CollapsibleContent>
    </Collapsible>
  )
}

CollapsibleSection.propTypes = {
  children: PropTypes.node.isRequired,
  className: PropTypes.string,
  defaultOpen: PropTypes.bool,
  keepMounted: PropTypes.bool,
  onOpenChange: PropTypes.func,
  open: PropTypes.bool,
  title: PropTypes.string.isRequired,
  variant: PropTypes.oneOf(['boxed', 'plain'])
}

export default CollapsibleSection
