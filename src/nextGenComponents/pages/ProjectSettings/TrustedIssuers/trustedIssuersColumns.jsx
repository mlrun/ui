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
import { TriangleAlert } from 'lucide-react'
import { Badge, BadgeCell } from 'nextGenComponents'

import UsedByCell from './UsedByCell/UsedByCell'
import { NO_VALUE, TRUSTED_ISSUERS_TEXTS as TEXTS } from './trustedIssuers.constants'
import { isNamesOnlyIssuer } from './trustedIssuers.util'

// The accessors are the sort values, the cells show the issuer. DataTable gives every column but the first its size's
// share of the sizes' total: with a total of 1400, Issuer URL, Audience and Used by get their design widths in the
// 1400px table, and the name takes the rest.
// A row is an issuer with its `usage`. The columns must not depend on the counts: DataTable renders a cell function as a
// component, so new columns would mount every cell again (an open popover closes, the focus is lost)
export const getTrustedIssuersColumns = ({ onRetryUsage }) => [
  {
    id: 'name',
    header: 'Name',
    size: 604,
    accessorFn: issuer => issuer.name.toLowerCase(),
    cell: ({ row }) => (
      <span className="font-bold text-igz-primary" data-testid="issuer-name">
        {row.original.name}
      </span>
    )
  },
  {
    id: 'issuer_url',
    header: 'Issuer URL',
    size: 300,
    enableSorting: false,
    accessorFn: issuer => issuer.issuer_url,
    cell: ({ row }) => <span data-testid="issuer-url">{row.original.issuer_url ?? NO_VALUE}</span>
  },
  {
    id: 'audiences',
    header: 'Audience',
    size: 360,
    meta: { skipEllipsisTooltip: true },
    accessorFn: issuer => (issuer.audiences?.[0] ?? '').toLowerCase(),
    cell: ({ row }) => {
      const audiences = row.original.audiences ?? []

      return (
        <div className="min-w-0 max-w-[340px]" data-testid="issuer-audiences">
          {isNamesOnlyIssuer(row.original) ? (
            NO_VALUE
          ) : audiences.length > 0 ? (
            <BadgeCell badges={audiences.map(audience => ({ key: audience }))} variant="neutral" />
          ) : (
            <Badge variant="warning" label={TEXTS.NOT_SET} data-testid="audience-not-set">
              <TriangleAlert aria-hidden="true" />
              {TEXTS.NOT_SET}
            </Badge>
          )}
        </div>
      )
    }
  },
  {
    id: 'used_by',
    header: 'Used by',
    size: 136,
    // a count that is not known yet sorts below the unused issuers
    accessorFn: issuer => issuer.usage?.count ?? -1,
    cell: ({ row }) => (
      <UsedByCell usage={row.original.usage} onRetry={() => onRetryUsage(row.original.name)} />
    )
  }
]
