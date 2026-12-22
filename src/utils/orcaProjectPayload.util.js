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

/*
 * Orca accepts the same `{ metadata, spec, status }` project resource its reads return (ORIS-4572),
 * so the bodies below keep that shape rather than flattening it. Orca owns only the common project
 * fields and rejects any other with a 400, which is why the settings save goes through MLRun (see
 * `orcaProjectMutations`).
 */

import { PROJECT_ARCHIVED_STATE, PROJECT_ONLINE_STATUS } from '../constants'

// The leader's ProjectState enum is sent by name: its numbers differ between Orca branches, the
// names don't. Only online and archived may be requested; the leader refuses creating and deleting
// with a 400.
const ORCA_DESIRED_STATE_BY_MLRUN_STATE = {
  [PROJECT_ONLINE_STATUS]: 'online',
  [PROJECT_ARCHIVED_STATE]: 'archived'
}

const readOpId = project => project?.status?.opId ?? project?.status?.op_id

/**
 * Reads the CAS witness (owner and op id) from a leader project. They are read together: an old
 * owner sent with a new op id would transfer ownership back.
 * @param {Object} [latest] - a leader project body or axios response.
 * @returns {{owner: (string|undefined), opId: (string|undefined)}}
 */
export const getLeaderWitness = latest => {
  const project = latest?.data ?? latest

  return { owner: project?.spec?.owner, opId: readOpId(project) }
}

/**
 * Puts a leader witness onto `project` without mutating either: `spec.owner`, `status.opId` and
 * `status.op_id` come from the witness, everything else from the project. Orca reads `opId`, while
 * MLRun reads `op_id` for its CAS check, and the MLRun copy of the project may carry a stale one.
 * @param {Object} project
 * @param {{owner: string, opId: string}} witness - see `getLeaderWitness`.
 * @returns {Object} a new project object.
 */
export const withLeaderWitness = (project, { owner, opId }) => ({
  ...project,
  spec: { ...project?.spec, owner },
  status: { ...project?.status, opId, op_id: opId }
})

/**
 * Body for `POST /v1/projects/projects`. Create does not take a CAS witness.
 * @param {Object} project - MLRun-shaped `{ metadata, spec }` project.
 * @returns {{metadata: Object, spec: Object}}
 */
export const toOrcaCreatePayload = (project = {}) => ({
  metadata: project.metadata ?? {},
  spec: project.spec ?? {}
})

/**
 * Body for `PUT`/`PATCH /v1/projects/projects/{name}`: the project as it is, nested. `status.opId`
 * is sent when the project carries one so the leader can reject a stale write with 409.
 *
 * Not used until ORIS-5417: the settings save goes through MLRun for now (ML-13217), because Orca
 * still rejects the MLRun-only fields this body carries. See `orcaProjectMutations`.
 * @param {Object} project - MLRun-shaped `{ metadata, spec, status }` project.
 * @returns {Object}
 */
export const toOrcaUpdatePayload = (project = {}) => {
  const opId = readOpId(project)

  return {
    ...toOrcaCreatePayload(project),
    ...(opId && { status: { opId } })
  }
}

/**
 * Body for archive/unarchive (`PATCH` with `spec.desiredState`). Maps MLRun's `'online'`/`'archived'`
 * strings onto the leader's enum names. An unrecognised state yields `desiredState: undefined`.
 * Only the identity and the CAS witness are sent besides the state.
 * @param {string} state - MLRun desired state (`'online'` or `'archived'`).
 * @param {Object} project - MLRun-shaped `{ metadata, spec, status }` project.
 * @returns {Object}
 */
export const toOrcaStatePayload = (state, project = {}) => {
  const opId = readOpId(project)

  return {
    metadata: { name: project.metadata?.name },
    spec: {
      owner: project.spec?.owner,
      desiredState: ORCA_DESIRED_STATE_BY_MLRUN_STATE[state]
    },
    ...(opId && { status: { opId } })
  }
}
