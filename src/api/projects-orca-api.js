/*
Copyright 2019 Iguazio Systems Ltd.

Licensed under the Apache License, Version 2.0 (the "License") with
an addition restriction as set forth herein. You may not use this
file except in compliance with the License. You may obtain a copy of
the License at http://www.apache.org/licenses/LICENSE-2.0.

Unless required by applicable law or agreed to in writing, software
    10|distributed under the License is distributed on an "AS IS" BASIS,
WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or
implied. See the License for the specific language governing
permissions and limitations under the License.

In addition, you may not use the software for any purposes that are
illegal under applicable law, and the grant of the foregoing license
under the Apache 2.0 license is conditioned upon your compliance with
such restriction.
*/
import { iguazioHttpClient, mainHttpClientV2 } from '../httpClient'
import {
  toOrcaCreatePayload,
  toOrcaStatePayload
  // TODO (ORIS-5417): uncomment together with `editProject` and `updateProject` below
  // toOrcaUpdatePayload
} from '../utils/orcaProjectPayload.util'

const PROJECTS_URL = '/v1/projects/projects'
const EXECUTIONS_URL = '/v1/trackable-actions/executions'

const readLeaderProject = project =>
  iguazioHttpClient.get(`${PROJECTS_URL}/${project}`).then(({ data }) => data)

// TEMPORARY WORKAROUND (ML-13226): Orca ignores the deletion strategy and always cascades, so it never
// answers 412 for a non-empty project. MLRun's `check` strategy only verifies that the project is
// empty (without deleting it) and rejects with 412 otherwise, which triggers the confirmation dialog.
// Delete this function together with its usage in `deleteProject` once Orca supports the strategy.
const checkProjectIsEmptyInMlrun = project =>
  mainHttpClientV2.delete(`/projects/${project}`, {
    headers: { 'x-mlrun-deletion-strategy': 'check' }
  })

// Project mutations are served by the leader (Orca) rather than by MLRun. Each one answers 202 with
// the project body, whose `status.opId` identifies the operation to track. Reads deliberately stay
// on MLRun, so only these keys override the MLRun api.
//
// TEMPORARY WORKAROUND (ML-13217): `editProject` and `updateProject` are commented out below, so
// the MLRun api serves them. Orca owns only the common project fields and rejects MLRun-only ones
// (artifact path, source, params, ...), so MLRun saves the whole project itself and forwards a
// change of the common fields to Orca, with the CAS check on `status.op_id`. It answers 200, so
// there is no operation to track.
// TODO (ORIS-5417): uncomment them once Orca manages follower-specific settings in phase 2.
export const orcaProjectMutations = {
  changeProjectState: (project, state) =>
    iguazioHttpClient.patch(
      `${PROJECTS_URL}/${project.metadata.name}`,
      toOrcaStatePayload(state, project)
    ),
  createProject: postData => iguazioHttpClient.post(PROJECTS_URL, toOrcaCreatePayload(postData)),
  // TODO (ORIS-5417): uncomment once Orca manages follower-specific settings (see above)
  // editProject: (projectName, data) =>
  //   iguazioHttpClient.put(`${PROJECTS_URL}/${projectName}`, toOrcaUpdatePayload(data)),
  // updateProject: (projectName, data) =>
  //   iguazioHttpClient.patch(`${PROJECTS_URL}/${projectName}`, toOrcaUpdatePayload(data)),
  // TODO: Orca does not honour `x-mlrun-deletion-strategy` yet, so a non-empty project cannot be
  // refused and re-confirmed the way MLRun does. The header is sent already so that the existing
  // confirmation flow starts working unchanged once the leader adds support.
  // (ML-13226) Remove `checkProjectIsEmptyInMlrun` and the `.then` below once Orca supports it.
  deleteProject: (project, deleteNonEmpty) =>
    (deleteNonEmpty ? Promise.resolve() : checkProjectIsEmptyInMlrun(project)).then(() =>
      iguazioHttpClient.delete(`${PROJECTS_URL}/${project}`, {
        headers: {
          'x-mlrun-deletion-strategy': deleteNonEmpty ? 'cascade' : 'restricted'
        }
      })
    )
}

const orcaProjectsApi = {
  ...orcaProjectMutations,
  getActionExecutions: params => iguazioHttpClient.get(EXECUTIONS_URL, { params }),
  getProject: readLeaderProject
}

export default orcaProjectsApi
