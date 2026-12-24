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
import { useMemo, useState } from 'react'
import PropTypes from 'prop-types'
import { useParams } from 'react-router'
import { Plus } from 'lucide-react'
import { Button, ConfirmDialog, DataTable, Loader } from 'nextGenComponents'

import NoData from '../../../shared/NoData/NoData'
import TrustedIssuerDialog from './TrustedIssuerDialog/TrustedIssuerDialog'

import { DEFAULT_SORTING, TRUSTED_ISSUERS_TEXTS as TEXTS } from './trustedIssuers.constants'
import { getIssuerRowActions } from './trustedIssuers.util'
import { getTrustedIssuersColumns } from './trustedIssuersColumns'
import { useDeleteTrustedIssuer } from './hooks/useDeleteTrustedIssuer.hook'
import { useIssuersUsage } from './hooks/useIssuersUsage.hook'
import { useTrustedIssuers } from './hooks/useTrustedIssuers.hook'

const TrustedIssuersTab = ({ canManage, isRoleLoading = false }) => {
  const { projectName = '' } = useParams()
  // undefined: closed, null: adding an issuer, an issuer: editing it
  const [dialogIssuer, setDialogIssuer] = useState(undefined)
  const { issuers, isLoading, error, refetch } = useTrustedIssuers(projectName)
  const issuerNames = useMemo(() => issuers.map(({ name }) => name), [issuers])
  const { usageByName, retryUsage } = useIssuersUsage(projectName, issuerNames)
  // the counts come with the rows, so an arrived count updates the cells instead of mounting them again
  const rows = useMemo(
    () => issuers.map(issuer => ({ ...issuer, usage: usageByName[issuer.name] })),
    [issuers, usageByName]
  )
  const { issuerToDelete, isConfirmOpen, isDeleting, requestDelete, cancelDelete, confirmDelete } =
    useDeleteTrustedIssuer(projectName, {
      onDeleted: refetch,
      // e.g. a 409: a function uses it since its count was read
      onDeleteFailed: issuer => retryUsage(issuer.name)
    })

  const columns = useMemo(
    () => getTrustedIssuersColumns({ onRetryUsage: retryUsage }),
    [retryUsage]
  )

  const getRowActions = ({ usage, ...issuer }) =>
    getIssuerRowActions(issuer, usage, {
      onEdit: setDialogIssuer,
      onDelete: requestDelete
    })

  const addButton = canManage && (
    <Button onClick={() => setDialogIssuer(null)} data-testid="add-trusted-issuer">
      <Plus aria-hidden="true" />
      {TEXTS.ADD}
    </Button>
  )

  return (
    <div
      className="mlrun-tw-scope relative flex min-h-[320px] flex-1 flex-col pt-2 text-igz-primary"
      data-testid="trusted-issuers-tab"
    >
      {/* a reload keeps the table under the loader */}
      {(isLoading || isRoleLoading) && <Loader mode="section" />}
      {issuers.length > 0 && !isRoleLoading && (
        // inert while it reloads: an issuer edited from the old list would overwrite the change just saved
        <div className="flex min-h-0 flex-1 flex-col" inert={isLoading}>
          <h2 className="m-0 text-xl font-black leading-normal">{TEXTS.TITLE}</h2>
          <div className="mb-4 flex min-h-10 shrink-0 items-center justify-between gap-4">
            <p className="m-0 text-[15px]" data-testid="trusted-issuers-description">
              {TEXTS.SUBTITLE}
            </p>
            {addButton}
          </div>
          <div
            className="flex min-h-0 max-w-[1400px] flex-1 flex-col"
            data-testid="trusted-issuers-table"
          >
            <DataTable
              data={rows}
              columns={columns}
              initialSorting={DEFAULT_SORTING}
              rowActions={canManage ? getRowActions : undefined}
              rowActionsDisplay="inline"
              variant="plain"
            />
          </div>
        </div>
      )}
      {issuers.length === 0 && !isLoading && !isRoleLoading && (
        <div
          className="flex flex-col pt-[120px]"
          data-testid={error ? 'trusted-issuers-error' : 'trusted-issuers-empty'}
        >
          {error ? (
            <NoData message={error} />
          ) : (
            <NoData
              message={TEXTS.EMPTY_TITLE}
              description={canManage ? TEXTS.EMPTY_DESCRIPTION : TEXTS.EMPTY_READ_ONLY_DESCRIPTION}
            >
              {addButton}
            </NoData>
          )}
        </div>
      )}

      {dialogIssuer !== undefined && (
        <TrustedIssuerDialog
          issuer={dialogIssuer}
          existingNames={issuerNames}
          projectName={projectName}
          onClose={() => setDialogIssuer(undefined)}
          onSaved={refetch}
        />
      )}
      <ConfirmDialog
        open={isConfirmOpen}
        title={TEXTS.DELETE_TITLE}
        message={issuerToDelete ? TEXTS.getDeleteMessage(issuerToDelete.name) : ''}
        confirmLabel={TEXTS.DELETE_ACTION}
        confirmVariant="destructive"
        loading={isDeleting}
        onCancel={cancelDelete}
        onConfirm={confirmDelete}
      />
    </div>
  )
}

TrustedIssuersTab.propTypes = {
  // Owner or Admin of the project: can add, edit and delete. Otherwise the tab is read-only
  canManage: PropTypes.bool.isRequired,
  // `canManage` is not known yet: the loader is shown instead of a read-only tab
  isRoleLoading: PropTypes.bool
}

export default TrustedIssuersTab
