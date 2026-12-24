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
import { createForm, FORM_ERROR } from 'final-form'
import { Form } from 'react-final-form'
import {
  Alert,
  APP_OVERLAY_CLASSES,
  Button,
  ConfirmDialog,
  Dialog,
  DialogBody,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  FormInputField,
  FormTagsInput,
  getValidationRules,
  Loader
} from 'nextGenComponents'

import CollapsibleSection from '../../../../shared/CollapsibleSection/CollapsibleSection'

import {
  DEFAULT_IDENTITY_CLAIM,
  TRUSTED_ISSUER_DIALOG_TEXTS as TEXTS
} from './trustedIssuerDialog.constants'
import { TRUSTED_ISSUER } from '../trustedIssuers.propTypes'
import {
  buildIssuerBody,
  getIssuerFormInitialValues,
  hasIssuerChanges
} from './trustedIssuerDialog.util'
import { useStoreTrustedIssuer } from '../hooks/useStoreTrustedIssuer.hook'
import { useUnsavedChangesConfirm } from '../hooks/useUnsavedChangesConfirm.hook'

// Mounted while open: every opening starts from the issuer's current values. In edit mode the name and the issuer URL
// are locked
const TrustedIssuerDialog = ({ issuer, existingNames, projectName, onClose, onSaved }) => {
  const isEditMode = Boolean(issuer)
  const [initialValues] = useState(() => getIssuerFormInitialValues(issuer))
  // an audience typed but not added yet: it is added when the field loses the focus (e.g. to the Save button)
  const [audienceDraft, setAudienceDraft] = useState('')
  const [isAdvancedOpen, setIsAdvancedOpen] = useState(Boolean(issuer?.jwks_url))
  const storeIssuer = useStoreTrustedIssuer(projectName, isEditMode)

  const nameValidationRules = useMemo(
    () =>
      getValidationRules('project.trustedIssuer.name', {
        name: 'uniqueName',
        label: TEXTS.NAME_UNIQUE,
        pattern: value => !existingNames.includes(value.trim())
      }),
    [existingNames]
  )
  const urlValidationRules = useMemo(() => getValidationRules('project.trustedIssuer.url'), [])

  // A rejected save (e.g. a failed IdP check) stays in the dialog to be fixed: the notifications are under its overlay
  const submitIssuer = values =>
    storeIssuer(buildIssuerBody(values)).then(({ isSaved, error }) => {
      if (error) return { [FORM_ERROR]: error }

      if (isSaved) {
        onSaved()
        onClose()
      }
    })

  const [form] = useState(() => createForm({ initialValues, onSubmit: submitIssuer }))
  const { isConfirmOpen, requestClose, keepEditing, discardChanges } = useUnsavedChangesConfirm(
    () => Boolean(audienceDraft) || hasIssuerChanges(initialValues, form.getState().values),
    onClose
  )

  return (
    <Form form={form} onSubmit={submitIssuer}>
      {({ errors, handleSubmit, hasValidationErrors, submitError, submitting, values }) => (
        // a save in progress belongs to this dialog: it can't be closed meanwhile
        <Dialog open onOpenChange={isOpen => !isOpen && !submitting && requestClose()}>
          <DialogContent
            // a fixed height: Save stays in place when a hint or a section changes its height
            className="h-[880px] w-[700px] max-w-[90vw] [&_[data-slot=dialog-close]_svg]:size-6"
            overlayClassName={APP_OVERLAY_CLASSES}
            data-testid="trusted-issuer-dialog"
            aria-describedby={undefined}
          >
            <DialogHeader className="min-h-[92px] shrink-0 items-center justify-center px-12 py-0">
              <DialogTitle className="text-center text-2xl font-bold leading-normal">
                {isEditMode ? TEXTS.EDIT_TITLE : TEXTS.ADD_TITLE}
              </DialogTitle>
            </DialogHeader>
            <form className="flex min-h-0 flex-1 flex-col" noValidate onSubmit={handleSubmit}>
              <DialogBody
                className="my-0 gap-6 overflow-y-auto px-8 pt-6 pb-4"
                // a change made while it saves would be lost
                inert={submitting}
              >
                <FormInputField
                  name="name"
                  label={TEXTS.NAME_LABEL}
                  placeholder={TEXTS.NAME_LABEL}
                  hint={TEXTS.NAME_HINT}
                  disabled={isEditMode}
                  // a locked long value is cut: its title has it in full
                  title={isEditMode ? issuer.name : undefined}
                  required
                  validationRules={nameValidationRules}
                />
                <FormInputField
                  name="issuer_url"
                  label={TEXTS.ISSUER_URL_LABEL}
                  placeholder={TEXTS.ISSUER_URL_LABEL}
                  hint={TEXTS.ISSUER_URL_HINT}
                  disabled={isEditMode}
                  title={isEditMode ? issuer.issuer_url : undefined}
                  required
                  validationRules={urlValidationRules}
                />
                <FormTagsInput
                  name="audiences"
                  label={TEXTS.AUDIENCE_LABEL}
                  placeholder={TEXTS.AUDIENCE_PLACEHOLDER}
                  onDraftChange={setAudienceDraft}
                  hint={
                    values.audiences?.length || audienceDraft ? (
                      TEXTS.AUDIENCE_HINT
                    ) : (
                      <Alert variant="warning" className="mt-1" data-testid="no-audience-warning">
                        {TEXTS.NO_AUDIENCE_WARNING}
                      </Alert>
                    )
                  }
                />
                <FormInputField
                  name="identity_claim"
                  label={TEXTS.IDENTITY_CLAIM_LABEL}
                  placeholder={DEFAULT_IDENTITY_CLAIM}
                  hint={TEXTS.IDENTITY_CLAIM_HINT}
                />
                {/* an invalid JWKS URL blocks the save, so Advanced can't be collapsed while it is invalid */}
                <CollapsibleSection
                  title={TEXTS.ADVANCED}
                  open={isAdvancedOpen}
                  onOpenChange={open => setIsAdvancedOpen(open || Boolean(errors?.jwks_url))}
                  keepMounted
                  variant="plain"
                >
                  <FormInputField
                    name="jwks_url"
                    label={TEXTS.JWKS_URL_LABEL}
                    placeholder={TEXTS.JWKS_URL_LABEL}
                    hint={TEXTS.JWKS_URL_HINT}
                    validationRules={urlValidationRules}
                  />
                </CollapsibleSection>
              </DialogBody>
              {/* out of the scrolled fields: always in sight */}
              {submitError && (
                <div className="max-h-32 shrink-0 overflow-y-auto px-8 pt-4">
                  <Alert variant="error" data-testid="trusted-issuer-save-error">
                    {submitError}
                  </Alert>
                </div>
              )}
              <DialogFooter className="shrink-0 gap-4 px-8 pt-4 pb-8 sm:space-x-0">
                <Button
                  type="button"
                  variant="secondary"
                  disabled={submitting}
                  onClick={requestClose}
                  data-testid="trusted-issuer-cancel"
                >
                  {TEXTS.CANCEL}
                </Button>
                <Button
                  type="submit"
                  disabled={
                    // not `invalid`, which also counts the last save's error: a rejected save can be tried again
                    submitting ||
                    hasValidationErrors ||
                    (isEditMode && !hasIssuerChanges(initialValues, values) && !audienceDraft)
                  }
                  data-testid="trusted-issuer-save"
                >
                  {TEXTS.SAVE}
                </Button>
              </DialogFooter>
            </form>
            {submitting && <Loader mode="section" />}
            <ConfirmDialog
              open={isConfirmOpen}
              title={TEXTS.UNSAVED_TITLE}
              message={TEXTS.UNSAVED_MESSAGE}
              confirmLabel={TEXTS.UNSAVED_CONFIRM}
              onCancel={keepEditing}
              onConfirm={discardChanges}
            />
          </DialogContent>
        </Dialog>
      )}
    </Form>
  )
}

TrustedIssuerDialog.propTypes = {
  // the issuer to edit, null to add one
  issuer: TRUSTED_ISSUER,
  existingNames: PropTypes.arrayOf(PropTypes.string).isRequired,
  projectName: PropTypes.string.isRequired,
  onClose: PropTypes.func.isRequired,
  // called after a successful save, before the dialog closes
  onSaved: PropTypes.func.isRequired
}

export default TrustedIssuerDialog
