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
import commonTable from '../components/table.component.js'
import inputGroup from '../components/input-group.component.js'
import { generateInputGroup } from '../../common-tools/common-tools.js'
import checkboxComponent from '../components/checkbox.component.js'

const tabSelector = {
  root: '.content-menu',
  header: {},
  body: {
    root: '.content-menu__tabs',
    row: {
      root: '.content-menu__tab',
      fields: {
        key: ''
      }
    }
  }
}

const labelsTable = {
  root: '.settings__labels',
  header: {},
  body: {
    root: '.chips-wrapper',
    add_row_btn: '[data-testid="labels-add-chip"]',
    row: {
      root: '.chip-block',
      fields: {
        key_input: 'input.input-label-key',
        value_input: 'input.input-label-value',
        key_verify: '.edit-chip-container input.input-label-key',
        value_verify: '.edit-chip-container input.input-label-value',
        remove_btn: '.item-icon-close'
      }
    }
  }
}

const parametersTable = {
  root: '[data-testid="params"]',
  header: {
    root: '.form-table__header-row',
    sorters: {
      key: '.table-cell__key',
      value: '.table-cell__value'
    }
  },
  body: {
    add_row_btn: '[data-testid="params-add-btn"]',
    row: {
      root: '.form-table__row:nth-of-type(2)',
      fields: {
        key: '.form-table__cell_1:nth-of-type(1)',
        value: '.form-table__cell_1:nth-of-type(2)',
        edit_btn: '.form-table__actions-cell [data-testid="edit-btn"]',
        apply_edit_btn: '.form-table__actions-cell [data-testid="apply-btn"]',
        remove_btn: '.form-table__actions-cell [data-testid="delete-btn"]'
      }
    }
  }
}

const parametersTableVerify = {
  root: '[data-testid="params"]',
  header: {},
  body: {
    row: {
      root: '.form-table__row',
      fields: {
        key: '.form-table__cell_1:nth-of-type(1)',
        value: '.form-table__cell_1:nth-of-type(2)',
        remove_btn: '.form-table__actions-cell [data-testid="delete-btn"]'
      }
    }
  }
}

const secretsTable = {
  root: '.settings__card-content',
  header: {
    root: '.table-row__header',
    sorters: {
      key: '.table-cell__key',
      value: '.table-cell__value'
    }
  },
  body: {
    add_row_btn: '[data-testid="secrets-add-btn"]',
    save_row_btn: '[data-testid="apply-btn"]',
    row: {
      root: '.form-table__row:not(.form-table__header-row)',
      fields: {
        key: '.form-table__cell_1:nth-of-type(1)',
        value: '.table-cell__value',
        key_input: '.form-table__cell_1:nth-of-type(1) input',
        value_input: '.form-table__cell_1:nth-of-type(2) input',
        edit_btn: '.form-table__actions-cell [data-testid="edit-btn"]',
        remove_btn: '.form-table__actions-cell [data-testid="delete-btn"]'
      }
    }
  }
}

export default {
  generalTab: {
    // "Project: <name>", a click on it blurs the focused field (the fields are saved on blur)
    Project_Title: '.settings__card-title span',
    Project_Settings_Tab_Selector: commonTable(tabSelector),
    Source_URL_Input: inputGroup(
      generateInputGroup(
        '.settings__card-content .settings__source [data-testid="source-form-field-input"]',
        true,
        true,
        '.form-field__warning svg'
      )
    ),
    Artifact_Path_Input: inputGroup(
      generateInputGroup(
        '.settings__card-content .settings__artifact-path [data-testid="artifact_path-form-field-input"]',
        true,
        false,
        '.form-field__warning svg'
      )
    ),
    Labels_Table: commonTable(labelsTable),
    Parameters_Table: commonTable(parametersTable),
    Parameters_Table_Verify: commonTable(parametersTableVerify),
    Parameters_Table_Key_Input: inputGroup(
      generateInputGroup(
        '.form-key-value-table .form-table__row_active .form-table__cell_1:nth-of-type(1)',
        true,
        false,
        '.form-field__warning svg'
      )
    ),
    Parameters_Table_Value_Input: inputGroup(
      generateInputGroup(
        '.form-key-value-table .form-table__row_active .form-table__cell_1:nth-of-type(2)',
        true,
        false,
        '.form-field__warning svg'
      )
    ),
    Parameters_Table_Add_Row_Button:
      '.form-key-value-table .form-table__row_active .form-table__actions-cell [data-testid="apply-btn"]',
    Parameters_Table_Discard_Row_Button:
      '.form-key-value-table .form-table__row_active .form-table__actions-cell [data-testid="delete-discard-btn"]',
    Add_Label_Button: '.settings__labels .chips__wrapper .chips-wrapper button',
    Labels_Key: inputGroup(
      generateInputGroup(
        '.settings__labels .chips-wrapper .chip-block .edit-chip-container',
        false,
        true,
        false
      )
    ),
    Labels_Value: inputGroup(
      generateInputGroup(
        '.settings__labels .chips-wrapper .chip-block .edit-chip-container',
        false,
        true,
        false,
        '.input-label-value'
      )
    ),
    Pull_At_Runtime_Checkbox: checkboxComponent({
      root: '.settings__source [data-testid="form-field-checkbox"]',
      elements: {
        checkbox: 'input',
        name: '',
        icon: ''
      }
    })
  },
  secretsTab: {
    Secrets_Table: commonTable(secretsTable),
    Add_Secret_Button: '[data-testid="secrets-add-btn"]',
    Secrets_Hint: '.settings__card-subtitle',
    Error_Message: '#overlay_container .notification__body'
  },
  // the nextGen Trusted issuers tab (ORIS mode): its parts by data-testid
  trustedIssuersTab: {
    Add_Issuer_Button: '[data-testid="trusted-issuers-tab"] [data-testid="add-trusted-issuer"]',
    Row_Actions: '[data-testid="trusted-issuers-tab"] [data-testid^="row-action-"]',
    Empty_State: '[data-testid="trusted-issuers-empty"]',
    Issuers_Table: '[data-testid="trusted-issuers-table"]',
    Issuer_Rows: '[data-testid="trusted-issuers-table"] [data-testid^="data-table-row-"]',
    // in a row
    Issuer_Name: '[data-testid="issuer-name"]',
    Issuer_Url: '[data-testid="issuer-url"]',
    Issuer_Audiences: '[data-testid="issuer-audiences"]',
    Audience_Not_Set: '[data-testid="audience-not-set"]',
    Issuer_Used_By: '[data-testid="issuer-used-by"]',
    Issuer_Used_By_Loader: '[data-testid="issuer-used-by-loader"]',
    getRowAction: action => `[data-testid="row-action-${action}"]`,
    // the add / edit dialog
    Issuer_Dialog: '[data-testid="trusted-issuer-dialog"]',
    getDialogInput: field =>
      `[data-testid="trusted-issuer-dialog"] [data-testid="${field}-form-input"]`,
    Audiences_Input:
      '[data-testid="trusted-issuer-dialog"] [data-testid="audiences-form-tags-input"]',
    Advanced_Toggle:
      '[data-testid="trusted-issuer-dialog"] [data-testid="collapsible-trigger-Advanced"]',
    Save_Button: '[data-testid="trusted-issuer-dialog"] [data-testid="trusted-issuer-save"]',
    Save_Error: '[data-testid="trusted-issuer-dialog"] [data-testid="trusted-issuer-save-error"]',
    Confirm_Dialog: '[data-testid="confirm-dialog"]'
  }
}
