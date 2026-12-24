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
export const TRUSTED_ISSUER_DIALOG_TEXTS = {
  ADD_TITLE: 'Add trusted issuer',
  EDIT_TITLE: 'Edit trusted issuer',
  CANCEL: 'Cancel',
  SAVE: 'Save',
  UNSAVED_TITLE: 'Are you sure?',
  UNSAVED_MESSAGE: 'All changes will be lost',
  UNSAVED_CONFIRM: 'OK',
  NAME_LABEL: 'Name',
  NAME_HINT: 'Short label. Functions refer to the issuer by this name.',
  NAME_UNIQUE: 'Name must be unique',
  ISSUER_URL_LABEL: 'Issuer URL',
  ISSUER_URL_HINT: "The identity provider's address.",
  AUDIENCE_LABEL: 'Audience',
  AUDIENCE_PLACEHOLDER: 'Add a value and press Enter...',
  AUDIENCE_HINT: 'Allowed Audience',
  NO_AUDIENCE_WARNING: 'No audience set. Tokens this IdP issued for any app will be accepted.',
  IDENTITY_CLAIM_LABEL: 'Identity claim',
  IDENTITY_CLAIM_HINT: 'Which token field identifies the caller. Default: sub.',
  ADVANCED: 'Advanced',
  JWKS_URL_LABEL: 'JWKS URL',
  JWKS_URL_HINT: "Only needed if the IdP doesn't publish standard discovery."
}

// The token claim that identifies the caller when the issuer sets none
export const DEFAULT_IDENTITY_CLAIM = 'sub'
