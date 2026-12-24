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
export const TRUSTED_ISSUERS_TEXTS = {
  TITLE: 'Trusted issuers',
  SUBTITLE: 'Identity providers whose tokens functions in this project can accept.',
  ADD: 'Add issuer',
  EMPTY_TITLE: 'No trusted issuers yet',
  EMPTY_DESCRIPTION:
    "Add your organization's identity provider so functions in this project can accept your users' login tokens.",
  EMPTY_READ_ONLY_DESCRIPTION: 'Only project owners and admins can add trusted issuers.',
  EDIT_ACTION: 'Edit',
  DELETE_ACTION: 'Delete',
  NOT_SET: 'Not set',
  FETCH_ERROR: 'Failed to fetch trusted issuers',
  PERMISSION_DENIED: 'Permission denied',
  DELETE_TITLE: 'Delete trusted issuer?',
  getDeleteMessage: name =>
    `You are trying to delete the trusted issuer "${name}". Deleted issuers cannot be restored.`,
  ADD_SUCCESS: 'Issuer created successfully',
  EDIT_SUCCESS: 'Issuer edited successfully',
  ADD_ERROR: 'Failed to create issuer',
  EDIT_ERROR: 'Failed to edit issuer',
  DELETE_SUCCESS: 'Issuer deleted successfully',
  DELETE_ERROR: 'Failed to delete issuer',
  USED_BY_CHECKING: 'Checking whether functions use this issuer…',
  USED_BY_ERROR: "Couldn't load the number of functions. Click to try again."
}

// The state of a request: the issuers list, or the number of the functions that use an issuer
export const REQUEST_STATUS = {
  LOADING: 'loading',
  LOADED: 'loaded',
  ERROR: 'error'
}

// What the table shows instead of a value it doesn't have
export const NO_VALUE = '–'

export const DEFAULT_SORTING = [{ id: 'name', desc: false }]
