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

/* Mock of the ORIS leader (Orca) project lifecycle, kept apart from mock.js so the main handlers
 * stay readable. mock.js only calls `registerOrcaMock(app, deps)`.
 *
 * Failure scenarios are selected by project name:
 *   - "stuck" / "retry": every operation's execution keeps reporting `failed`, which exercises the
 *     UI's "issues detected, retrying" wording. The project stays on the leader when deleted.
 *   - "cas-conflict" (ORIS-4811): a project whose earlier update never converged. A delete is
 *     accepted (202) but its execution fails with a raw `op_id mismatch`; the project stays
 *     `deleting`, so a second delete is refused with a raw CAS conflict (409).
 * Other behaviour: creating a project whose name is `deleting` returns 412 (ORIS-4776), and
 * updates reject fields the leader does not know.
 * A few ready-made test projects are seeded (see below).
 *
 * The MLRun trusted issuers routes (NUC-1061) are here too: who may manage them depends on the ORIS project roles.
 */

import crypto from 'node:crypto'
import { cloneDeep, isEmpty, isEqual, isPlainObject, random, remove } from 'lodash-es'

import { boundArray, capCollectionSize } from './security.js'

const DEFAULT_FAILURE_ERROR = 'simulated sync failure, retrying'

const isStuckProject = name => /stuck|retry/.test(name ?? '')
const isCasConflictProject = name => /cas-conflict/.test(name ?? '')

/**
 * Describes how the sync execution of an operation on the named project should end.
 * @param {string} name - the project name.
 * @param {function} generateOpId - produces op ids used in the simulated mismatch text.
 * @returns {{shouldFail: boolean, lastError?: string}}
 */
function getOperationFailure(name, generateOpId) {
  if (isCasConflictProject(name)) {
    return {
      shouldFail: true,
      lastError: `op_id mismatch; requested:("${generateOpId()}"), stored:("${generateOpId()}")`
    }
  }

  return isStuckProject(name)
    ? { shouldFail: true, lastError: DEFAULT_FAILURE_ERROR }
    : { shouldFail: false }
}

/**
 * A project whose sync keeps failing stays on the leader (in `deleting`) instead of disappearing.
 * @param {string} name - the project name.
 * @returns {boolean}
 */
const staysAfterDelete = name => isStuckProject(name) || isCasConflictProject(name)

/**
 * The body of the 409 a repeated delete gets while the previous one is still unresolved, or `null`
 * when the delete should go through.
 * @param {Object} project - the leader's copy of the project.
 * @returns {Object|null}
 */
function getDeleteConflictBody(project) {
  if (isCasConflictProject(project.metadata.name) && project.status.state === 'deleting') {
    return {
      status: {
        errorMessage: `MLRunConflictError('CAS mismatch: stored op_id ${project.status.opId} does not match prev_op_id')`
      }
    }
  }

  return null
}

/**
 * Registers the leader's project and trackable-action routes on the mock server, and the MLRun trusted issuers routes,
 * which depend on the ORIS project roles.
 * @param {Object} app - the express app.
 * @param {Object} deps - the mock's in-memory state and templates, shared with the MLRun routes.
 */
function registerOrcaMock(
  app,
  {
    iguazioApiUrl,
    mlrunAPIIngress,
    projects,
    projectsSummary,
    secretKeys,
    trustedIssuers,
    projectTemplate,
    summuryTemplate,
    secretKeyTemplate
  }
) {
  /* ============================ ORIS project lifecycle (Orca) ============================
   *
   * In ORIS the leader (Orca) owns project mutations while reads stay on MLRun, so these handlers
   * sit alongside the MLRun ones above rather than replacing them (ORIS-3384). They mirror the
   * live leader's contract as verified against it:
   *
   *   - Every mutation answers 202 with the project body, whose `status.opId` identifies the
   *     operation. The outcome is then polled from the trackable-actions endpoint (ML-12907).
   *   - Writes take the nested `{metadata, spec, status}` resource the reads return (ORIS-4572),
   *     which `normalizeProjectWriteBody` maps onto the flat options message. A field Orca does
   *     not own, e.g. MLRun-only `spec.artifact_path`, is a 400 naming it. `desiredState` is a
   *     protobuf enum, sent by name (ORIS-5710): its numbers differ between Orca branches.
   *   - PATCH and PUT require `owner`. Existing projects also need a compare-and-swap witness
   *     holding the leader's current op id, sent as `status.opId` (or the flat `prevOpId`); a
   *     stale witness is 409. PUT upserts when the project is absent and ignores the witness;
   *     PATCH returns 404.
   */

  // The leader's ProjectState enum, by name (ORIS-5710)
  const ORCA_ONLINE_STATE = 'online'
  const ORCA_ARCHIVED_STATE = 'archived'

  // Keyed by op id, mirroring the real `sync-project` execution ({status: {state, lastError}}).
  const trackableActionExecutions = {}

  const nextOpId = () => crypto.randomBytes(18).toString('hex')

  function createSyncExecution(
    opId,
    { shouldFail = false, settleAfter = random(1000, 3000), lastError = DEFAULT_FAILURE_ERROR } = {}
  ) {
    trackableActionExecutions[opId] = { status: { state: 'running' } }

    setTimeout(() => {
      trackableActionExecutions[opId] = shouldFail
        ? { status: { state: 'failed', lastError } }
        : { status: { state: 'succeeded' } }
    }, settleAfter)
  }

  const findProject = name => projects.projects.find(project => project.metadata.name === name)

  // Records an operation against a project. The leader's own copy is updated at once - what takes
  // time, and what the UI actually tracks, is the trackable-action execution that syncs the change
  // to MLRun. Keeping the record itself immediate is also what makes the e2e suite deterministic:
  // tests drive settling through the execution endpoint (see ui-browser-tests/lib/orcaMode.js), and
  // a project record that changed on a timer of its own would race that.
  function startOperation(project, { shouldFail = false, lastError } = {}) {
    const opId = nextOpId()

    project.status.opId = opId
    project.status.phase = null

    createSyncExecution(opId, { shouldFail, ...(lastError && { lastError }) })

    return opId
  }

  function checkCasWitness(req, res, project) {
    if (!req.body.owner) {
      res.status(400).send({ status: { errorMessage: 'Project owner is required' } })
      return false
    }

    if (!req.body.prevOpId) {
      res.status(400).send({
        status: { errorMessage: 'prevOpId is required (use the current op_id from GET)' }
      })
      return false
    }

    if (project.status.opId && req.body.prevOpId !== project.status.opId) {
      res.status(409).send({
        status: {
          errorMessage: `CAS mismatch: stored op_id ${project.status.opId} does not match prev_op_id ${req.body.prevOpId}`
        }
      })
      return false
    }

    return true
  }

  // Like the leader: only online and archived may be requested.
  function checkDesiredState(req, res) {
    const { desiredState } = req.body

    if (desiredState == null || [ORCA_ONLINE_STATE, ORCA_ARCHIVED_STATE].includes(desiredState)) {
      return true
    }

    res.status(400).send({
      status: {
        errorMessage: `desired_state ${desiredState} is system-managed or not valid; use online or archived`,
        statusCode: 400
      }
    })

    return false
  }

  function applyDesiredState(project, body) {
    if (body.desiredState === ORCA_ARCHIVED_STATE) {
      project.spec.desired_state = 'archived'
      project.status.state = 'archived'
    } else if (body.desiredState === ORCA_ONLINE_STATE) {
      project.spec.desired_state = 'online'
      project.status.state = 'online'
    }
  }

  function applyOrcaFields(project, body) {
    if (body.description != null) project.spec.description = body.description
    if (body.owner != null && body.owner !== project.spec.owner) moveOwnerRole(project, body.owner)
    if (body.labels != null) project.metadata.labels = body.labels
    if (body.annotations != null) project.metadata.annotations = body.annotations
  }

  function listOrcaProjects(req, res) {
    res.send({ items: projects.projects })
  }

  function getOrcaProject(req, res) {
    const project = findProject(req.params.name)

    if (!project) {
      res.status(404).send({ status: { errorMessage: `Project ${req.params.name} not found` } })
      return
    }

    res.send(project)
  }

  // The fields Orca writes in each section of the project resource (see `projectResourceBodyTransform`
  // in Orca). `status.opId` is the CAS witness and maps to `prevOpId`.
  const ORCA_WRITABLE_FIELDS = {
    metadata: ['name', 'labels', 'annotations'],
    spec: ['owner', 'description', 'desiredState', 'desired_state']
  }
  // What a read returns but a write may carry back unchanged: dropped, not rejected.
  const ORCA_READ_ONLY_FIELDS = {
    metadata: ['created'],
    spec: [],
    status: [
      'state',
      'phase',
      'opId',
      'op_id',
      'createdAt',
      'updatedAt',
      'created_at',
      'updated_at'
    ]
  }
  const ORCA_FLAT_FIELDS = [
    'name',
    'owner',
    'prevOpId',
    'description',
    'labels',
    'annotations',
    'desiredState'
  ]

  function sendBadRequest(res, errorMessage) {
    res.status(400).send({ status: { errorMessage, statusCode: 400 } })
  }

  // Mirrors Orca's project body transform: maps the nested resource onto the flat options message
  // (a flat field wins), drops what a read returns, rejects any other field with a 400 naming it and
  // answers 409 when the body names another project than the path. Replaces `req.body` with the
  // flat message and returns false after answering with an error.
  function normalizeProjectWriteBody(req, res) {
    const { metadata, spec, status, ...flat } = req.body ?? {}
    const sections = { metadata, spec, status }
    const nested = {}

    for (const [section, value] of Object.entries(sections)) {
      if (value === undefined) continue

      if (value === null || typeof value !== 'object' || Array.isArray(value)) {
        sendBadRequest(res, `Field must be an object: ${section}`)

        return false
      }

      for (const [field, fieldValue] of Object.entries(value)) {
        if (section === 'status' && field === 'opId') {
          nested.prevOpId = fieldValue
        } else if (ORCA_WRITABLE_FIELDS[section]?.includes(field)) {
          nested[field === 'desired_state' ? 'desiredState' : field] = fieldValue
        } else if (!ORCA_READ_ONLY_FIELDS[section].includes(field)) {
          sendBadRequest(res, `Unsupported field: ${section}.${field}`)

          return false
        }
      }
    }

    const unknownField = Object.keys(flat).find(key => !ORCA_FLAT_FIELDS.includes(key))

    if (unknownField) {
      sendBadRequest(
        res,
        `Failed to convert request body to proto message: unknown field "${unknownField}"`
      )

      return false
    }

    const body = { ...nested, ...flat }

    if (req.params.name && body.name && body.name !== req.params.name) {
      res.status(409).send({
        status: {
          errorMessage: 'Conflict between name in body and name in path',
          statusCode: 409
        }
      })

      return false
    }

    if (req.params.name) body.name = req.params.name

    req.body = body

    return true
  }

  function createOrcaProject(req, res) {
    if (!normalizeProjectWriteBody(req, res)) return

    const existingProject = findProject(req.body.name)

    if (existingProject?.status.state === 'deleting') {
      res.status(412).send({
        status: {
          errorMessage: `Cannot create project while it is deleting (name=${req.body.name})`,
          statusCode: 412
        }
      })
      return
    }

    if (existingProject) {
      res.status(409).send({ status: { errorMessage: `Project ${req.body.name} already exists` } })
      return
    }

    const project = cloneDeep(projectTemplate)

    project.metadata.name = req.body.name
    project.metadata.created = new Date().toISOString()
    // The leader assigns the requesting user as owner even when the body carries none, and every
    // later write requires one.
    project.spec.owner = req.body.owner ?? 'admin'
    projectRoleMembers.delete(project.metadata.name)
    applyOrcaFields(project, req.body)
    projects.projects.push(project)

    const summary = cloneDeep(summuryTemplate)
    summary.name = project.metadata.name
    projectsSummary.project_summaries.push(summary)
    secretKeys.set(project.metadata.name, secretKeyTemplate)

    startOperation(project, getOperationFailure(project.metadata.name, nextOpId))

    res.status(202).send(project)
  }

  function patchOrcaProject(req, res) {
    const project = findProject(req.params.name)

    if (!project) {
      res.status(404).send({ status: { errorMessage: `Project ${req.params.name} not found` } })
      return
    }

    if (
      !normalizeProjectWriteBody(req, res) ||
      !checkDesiredState(req, res) ||
      !checkCasWitness(req, res, project)
    ) {
      return
    }

    applyOrcaFields(project, req.body)
    applyDesiredState(project, req.body)
    startOperation(project, getOperationFailure(project.metadata.name, nextOpId))

    res.status(202).send(project)
  }

  function putOrcaProject(req, res) {
    if (!normalizeProjectWriteBody(req, res) || !checkDesiredState(req, res)) return

    let project = findProject(req.params.name)

    if (!project) {
      project = cloneDeep(projectTemplate)
      project.metadata.name = req.body.name ?? req.params.name
      project.metadata.created = new Date().toISOString()
      project.spec.owner = req.body.owner ?? 'admin'
      projectRoleMembers.delete(project.metadata.name)
      applyOrcaFields(project, req.body)
      applyDesiredState(project, req.body)
      projects.projects.push(project)

      const summary = cloneDeep(summuryTemplate)
      summary.name = project.metadata.name
      projectsSummary.project_summaries.push(summary)
      secretKeys.set(project.metadata.name, secretKeyTemplate)

      startOperation(project, getOperationFailure(project.metadata.name, nextOpId))
      res.status(202).send(project)
      return
    }

    if (!checkCasWitness(req, res, project)) return

    applyOrcaFields(project, req.body)
    applyDesiredState(project, req.body)
    startOperation(project, getOperationFailure(project.metadata.name, nextOpId))

    res.status(202).send(project)
  }

  function deleteOrcaProject(req, res) {
    const project = findProject(req.params.name)

    if (!project) {
      res.status(404).send({ status: { errorMessage: `Project ${req.params.name} not found` } })
      return
    }

    const conflictBody = getDeleteConflictBody(project)

    if (conflictBody) {
      res.status(409).send(conflictBody)
      return
    }

    project.status.state = 'deleting'
    startOperation(project, getOperationFailure(project.metadata.name, nextOpId))

    const body = cloneDeep(project)

    // A project whose sync keeps failing stays on the leader in its `deleting` state; otherwise it
    // is gone, and the UI will see that on the read it does once the operation reports success.
    if (!staysAfterDelete(project.metadata.name)) {
      remove(projects.projects, ({ metadata }) => metadata.name === req.params.name)
      remove(projectsSummary.project_summaries, ({ name }) => name === req.params.name)
      projectRoleMembers.delete(req.params.name)
      trustedIssuers.delete(req.params.name)
    }

    res.status(202).send(body)
  }

  // An empty `items` array means the dispatch is not visible yet, which the UI treats as "still
  // running" rather than as an outcome.
  function getOrcaActionExecution(req, res) {
    const execution = trackableActionExecutions[req.query.correlationId]

    res.send({ items: execution ? [execution] : [] })
  }

  // Test projects for the scenarios below. Each carries an `opId`, which every Orca mutation needs
  // as its CAS witness; the stock projects have none.
  //
  //   - orca-demo:         behaves normally.
  //   - cas-conflict-demo: delete is accepted (202) but its execution fails with a raw `op_id
  //                        mismatch`; the project stays `deleting` (ORIS-4811).
  //   - stuck-demo:        every operation's execution keeps failing ("issues detected, retrying").
  //   - deleting-demo:     already `deleting`; creating a project with this name returns 412
  //                        (ORIS-4776).
  const ORCA_TEST_PROJECTS = [
    { name: 'orca-demo', state: 'online' },
    { name: 'cas-conflict-demo', state: 'online' },
    { name: 'stuck-demo', state: 'online' },
    { name: 'deleting-demo', state: 'deleting' }
  ]

  ORCA_TEST_PROJECTS.forEach(({ name, state }) => {
    if (findProject(name)) return

    const project = cloneDeep(projectTemplate)

    project.metadata.name = name
    project.metadata.created = new Date().toISOString()
    project.metadata.labels = { env: 'test' }
    project.spec.owner = 'admin'
    project.spec.description = `Orca test project (${name})`
    project.status.state = state
    project.status.opId = nextOpId()
    projects.projects.push(project)

    const summary = cloneDeep(summuryTemplate)
    summary.name = name
    projectsSummary.project_summaries.push(summary)
    secretKeys.set(name, secretKeyTemplate)
  })

  /* ======================== ORIS project membership (Orca) ========================
   *
   * The leader's authorization endpoints for project members, as the UI uses them in ORIS mode:
   *
   *   - GET  /v1/authorization/projects/:project/policies - one policy per project role, with the
   *     members assigned to it. A member can hold several roles.
   *   - PUT  /v1/authorization/projects/:project/owner - moves the Owner role. The previous owner
   *     gets Admin and keeps every other role, and the project gets a new op id. A project update
   *     (PUT/PATCH) with another owner does the same.
   *   - PUT  /v1/authorization/projects/:project/roles - `{ membership: { <role>: { values } },
   *     override }`. With `override` every non-owner role is replaced (a role left out is emptied),
   *     without it the members are only added. The Owner role can't be set here.
   *   - GET  /v1/authentication/self, /v1/profile/search-users-metadata and
   *     /v1/profile/search-groups-metadata - the active user (`admin`) and the user search.
   */

  const PROJECT_ROLES = [
    { role: 'owner', displayName: 'Owner' },
    { role: 'admin', displayName: 'Admin' },
    { role: 'editor', displayName: 'Editor' },
    { role: 'builder', displayName: 'Builder' },
    { role: 'curator', displayName: 'Curator' },
    { role: 'viewer', displayName: 'Viewer' }
  ]
  const ORIS_ACTIVE_USER = 'admin'
  const ORIS_USERS = [
    { firstName: 'Admin', lastName: 'User', username: 'admin' },
    { firstName: 'Bob', lastName: 'Smith', username: 'bob' },
    { firstName: 'Carol', lastName: 'Jones', username: 'carol' },
    { firstName: 'Dave', lastName: 'Brown', username: 'dave' }
  ]

  // A Map, so a project name from a request can't reach Object.prototype (e.g. `__proto__`).
  const projectRoleMembers = new Map()

  const getRoleMembers = project => {
    const name = project.metadata.name

    if (!projectRoleMembers.has(name)) {
      projectRoleMembers.set(
        name,
        new Map(
          PROJECT_ROLES.map(({ role }) => [role, role === 'owner' ? [project.spec.owner] : []])
        )
      )
    }

    return projectRoleMembers.get(name)
  }

  function moveOwnerRole(project, owner) {
    const roleMembers = getRoleMembers(project)
    const previousOwner = project.spec.owner

    roleMembers.set('owner', [owner])

    if (previousOwner && !roleMembers.get('admin').includes(previousOwner)) {
      roleMembers.get('admin').push(previousOwner)
    }

    project.spec.owner = owner
  }

  function findProjectOr404(req, res) {
    const project = findProject(req.params.project)

    if (!project) {
      res.status(404).send({ status: { errorMessage: `Project ${req.params.project} not found` } })
    }

    return project
  }

  function getProjectPolicies(req, res) {
    const project = findProjectOr404(req, res)

    if (!project) return

    const roleMembers = getRoleMembers(project)

    if (!['owner', 'admin'].some(role => roleMembers.get(role).includes(ORIS_ACTIVE_USER))) {
      res.status(403).send({
        status: { errorMessage: 'Not allowed to read the project policies', statusCode: 403 }
      })
      return
    }

    res.send({
      items: PROJECT_ROLES.map(({ role, displayName }) => ({
        spec: { displayName, role, projectName: project.metadata.name },
        status: {
          assignedMembers: roleMembers.get(role).map(id => ({ id, name: id, kind: 'user' }))
        }
      }))
    })
  }

  function updateProjectOwner(req, res) {
    const project = findProjectOr404(req, res)

    if (!project) return

    const { owner } = req.body

    if (!owner) {
      res.status(400).send({ status: { errorMessage: 'Project owner is required' } })
      return
    }

    if (owner !== project.spec.owner) {
      moveOwnerRole(project, owner)
      startOperation(project, getOperationFailure(project.metadata.name, nextOpId))
    }

    res.send({ status: { statusCode: 200 } })
  }

  function setProjectMembership(req, res) {
    const project = findProjectOr404(req, res)

    if (!project) return

    const { membership = {}, override = false } = req.body

    if (membership.owner) {
      res.status(400).send({
        status: { errorMessage: 'The owner role cannot be set, use UpdateProjectOwner instead' }
      })
      return
    }

    const roleMembers = getRoleMembers(project)

    PROJECT_ROLES.filter(({ role }) => role !== 'owner').forEach(({ role }) => {
      const values = membership[role]?.values

      if (override) {
        roleMembers.set(role, [...(values ?? [])])
      } else if (values) {
        roleMembers.set(role, [...new Set([...roleMembers.get(role), ...values])])
      }
    })

    res.send({ status: { statusCode: 200 } })
  }

  function getOrisActiveUser(req, res) {
    res.send({
      metadata: { id: `${ORIS_ACTIVE_USER}-id`, username: ORIS_ACTIVE_USER },
      relationships: []
    })
  }

  function searchUsersMetadata(req, res) {
    const searchTerm = String(req.query.searchTerm ?? '').toLowerCase()

    res.send({
      items: ORIS_USERS.filter(user =>
        [user.username, user.firstName, user.lastName].some(value =>
          value.toLowerCase().includes(searchTerm)
        )
      )
    })
  }

  function searchGroupsMetadata(req, res) {
    res.send({ items: [] })
  }

  /* ====================== end ORIS project membership (Orca) ====================== */

  /* ============== ORIS settings save through MLRun (ML-13217, until ORIS-5417) ==============
   *
   * Orca owns only the common project fields, so the settings save goes to MLRun's
   * `PUT /projects/:project` with the whole project. MLRun stores it and forwards a change of the
   * common fields to the leader, with the CAS check on `status.op_id`: a stale one is 409, and an
   * update of MLRun-only fields alone is not forwarded. It answers 200 once done, so there is no
   * operation for the UI to track. Only the ORIS UI sends `status.op_id` (the leader's op id, read
   * right before the save). A body without it, from the app outside ORIS, simply replaces the
   * project, as MLRun does, even for the seeded leader projects that have an op id.
   */

  const ORCA_COMMON_FIELDS = [
    ['metadata', 'labels'],
    ['metadata', 'annotations'],
    ['spec', 'owner'],
    ['spec', 'description']
  ]

  // null, undefined and an empty map all mean "none"
  const normalizeCommonValue = value =>
    value == null || (isPlainObject(value) && isEmpty(value)) ? undefined : value

  const haveCommonFieldsChanged = (stored, body) =>
    ORCA_COMMON_FIELDS.some(
      ([section, field]) =>
        !isEqual(
          normalizeCommonValue(stored[section]?.[field]),
          normalizeCommonValue(body[section]?.[field])
        )
    )

  function storeMlrunProject(req, res) {
    const index = projects.projects.findIndex(
      project => project.metadata.name === req.params.project
    )

    if (index === -1) {
      res
        .status(404)
        .send({ detail: `MLRunNotFoundError('Project ${req.params.project} not found')` })
      return
    }

    const stored = projects.projects[index]
    const project = cloneDeep(req.body)

    const witness = project.status?.op_id

    if (witness != null && haveCommonFieldsChanged(stored, project)) {
      if (witness !== stored.status?.opId) {
        res.status(409).send({
          detail: `MLRunConflictError('CAS mismatch: stored op_id ${stored.status?.opId} does not match prev_op_id ${witness}')`
        })
        return
      }

      if (project.spec?.owner && project.spec.owner !== stored.spec.owner) {
        moveOwnerRole(stored, project.spec.owner)
      }

      startOperation(stored)
    }

    // the status is the server's: the op id is the leader's current one
    project.status = stored.status
    projects.projects[index] = project

    // res.json always answers application/json, so the request body is never rendered as HTML
    res.json(project)
  }

  /* ====================== end ORIS project lifecycle (Orca) ====================== */

  // Served under the platform prefix (what `/iguazio/api` is proxied to) and under `/oris`, the
  // base `iguazioHttpClient` uses in ORIS mode.
  ;[iguazioApiUrl, '/oris'].forEach(prefix => {
    app.get(`${prefix}/api/v1/projects/projects`, listOrcaProjects)
    app.get(`${prefix}/api/v1/projects/projects/:name`, getOrcaProject)
    app.post(`${prefix}/api/v1/projects/projects`, createOrcaProject)
    app.patch(`${prefix}/api/v1/projects/projects/:name`, patchOrcaProject)
    app.put(`${prefix}/api/v1/projects/projects/:name`, putOrcaProject)
    app.delete(`${prefix}/api/v1/projects/projects/:name`, deleteOrcaProject)
    app.get(`${prefix}/api/v1/trackable-actions/executions`, getOrcaActionExecution)
    app.get(`${prefix}/api/v1/authorization/projects/:project/policies`, getProjectPolicies)
    app.put(`${prefix}/api/v1/authorization/projects/:project/owner`, updateProjectOwner)
    app.put(`${prefix}/api/v1/authorization/projects/:project/roles`, setProjectMembership)
    app.get(`${prefix}/api/v1/authentication/self`, getOrisActiveUser)
    app.get(`${prefix}/api/v1/profile/search-users-metadata`, searchUsersMetadata)
    app.get(`${prefix}/api/v1/profile/search-groups-metadata`, searchGroupsMetadata)
  })

  app.put(`${mlrunAPIIngress}/projects/:project`, storeMlrunProject)

  // The trusted-issuers permission of the MLRun API (NUC-1057): only an Owner or an Admin of the project, here
  // the active user's role in it. Anyone else gets the issuers' names only.
  const canManageTrustedIssuers = projectName => {
    const project = findProject(projectName)

    if (!project) return false

    const roleMembers = getRoleMembers(project)

    return ['owner', 'admin'].some(role => roleMembers.get(role).includes(ORIS_ACTIVE_USER))
  }

  /* ====================== ORIS trusted issuers (MLRun API) ====================== */

  // The trusted issuers of the MLRun API (NUC-1061): stored per project, `POST` creates an issuer or replaces the one
  // with the same name (there is no PATCH), the list is an array. A caller who is not an Owner or an Admin of the project
  // gets the names only. `used_by` is not part of the API: the mock keeps the functions that use an issuer here, and the
  // Nuclio dashboard's counter answers from it (see getNuclioFunctions).
  // The live IdP check is simulated: an issuer or JWKS URL containing this marker "can't be reached".
  const UNREACHABLE_ISSUER_MARKER = 'unreachable'
  // a Kubernetes DNS-1123 subdomain: the name is a ConfigMap key
  const TRUSTED_ISSUER_NAME_PATTERN =
    /^[a-z0-9]([-a-z0-9]*[a-z0-9])?(\.[a-z0-9]([-a-z0-9]*[a-z0-9])?)*$/
  const TRUSTED_ISSUER_FIELDS = ['name', 'issuer_url', 'jwks_url', 'audiences', 'identity_claim']

  const isHttpsUrl = value => {
    try {
      const url = new URL(value)

      return url.protocol === 'https:' && Boolean(url.hostname)
    } catch {
      return false
    }
  }

  const getTrustedIssuerUrlError = (field, value) => {
    if (!isHttpsUrl(value)) {
      return `MLRunInvalidArgumentError('Trusted issuer ${field} must be an https URL: ${field}=${value}')`
    }

    if (value.includes(UNREACHABLE_ISSUER_MARKER)) {
      return `MLRunBadRequestError('Live issuer check failed: ${value} is unreachable')`
    }

    return null
  }

  // what the API returns of a stored issuer: the unset optional fields are null
  const toTrustedIssuerResponse = (issuer, fullAccess) =>
    fullAccess
      ? {
          name: issuer.name,
          issuer_url: issuer.issuer_url,
          jwks_url: issuer.jwks_url ?? null,
          audiences: issuer.audiences?.length ? issuer.audiences : null,
          identity_claim: issuer.identity_claim ?? null
        }
      : {
          name: issuer.name,
          issuer_url: null,
          jwks_url: null,
          audiences: null,
          identity_claim: null
        }

  // The mock has no users but the active one. A test that plays another user, e.g. the owner who added the issuers
  // that a member then reads, sends this header on the store and delete calls.
  const ACT_AS_ISSUERS_MANAGER_HEADER = 'x-mock-act-as-trusted-issuers-manager'

  const canChangeTrustedIssuers = req =>
    req.get(ACT_AS_ISSUERS_MANAGER_HEADER) === 'true' || canManageTrustedIssuers(req.params.project)

  const sendTrustedIssuersForbidden = res =>
    res.status(403).send({
      detail: "MLRunAccessDeniedError('Not allowed to change the trusted issuers of the project')"
    })

  function getTrustedIssuers(req, res) {
    const fullAccess = canManageTrustedIssuers(req.params.project)

    res.send(
      (trustedIssuers.get(req.params.project) ?? [])
        .toSorted((first, second) => first.name.localeCompare(second.name))
        .map(issuer => toTrustedIssuerResponse(issuer, fullAccess))
    )
  }

  function storeTrustedIssuer(req, res) {
    if (!canChangeTrustedIssuers(req)) {
      return sendTrustedIssuersForbidden(res)
    }

    const { name, issuer_url: issuerUrl, jwks_url: jwksUrl } = req.body ?? {}
    const projectIssuers = trustedIssuers.get(req.params.project) ?? []
    const detail =
      typeof name !== 'string' || !TRUSTED_ISSUER_NAME_PATTERN.test(name) || name.length > 253
        ? `MLRunInvalidArgumentError('Field "trusted_issuer.name" is malformed. ${name} does not match required pattern')`
        : !issuerUrl
          ? "MLRunInvalidArgumentError('Trusted issuer issuer_url is required')"
          : getTrustedIssuerUrlError('issuer_url', issuerUrl) ||
            (jwksUrl ? getTrustedIssuerUrlError('jwks_url', jwksUrl) : null)

    if (detail) {
      return res.status(400).send({ detail })
    }

    const issuer = {
      ...Object.fromEntries(TRUSTED_ISSUER_FIELDS.map(field => [field, req.body[field]])),
      audiences: Array.isArray(req.body.audiences) ? boundArray(req.body.audiences) : [],
      // not part of the API, kept when the issuer is replaced
      used_by: projectIssuers.find(projectIssuer => projectIssuer.name === name)?.used_by ?? []
    }

    remove(projectIssuers, projectIssuer => projectIssuer.name === name)
    projectIssuers.push(issuer)
    capCollectionSize(projectIssuers)
    trustedIssuers.set(req.params.project, projectIssuers)

    res.status(201).send('')
  }

  function deleteTrustedIssuer(req, res) {
    if (!canChangeTrustedIssuers(req)) {
      return sendTrustedIssuersForbidden(res)
    }

    const projectIssuers = trustedIssuers.get(req.params.project) ?? []
    const issuer = projectIssuers.find(projectIssuer => projectIssuer.name === req.params.name)

    if (!issuer) {
      return res.status(404).send({
        detail: `MLRunNotFoundError('Trusted issuer not found: project=${req.params.project}, name=${req.params.name}')`
      })
    }

    // the check of the real API asks the Nuclio dashboard for the number of the functions that use the issuer
    if (issuer.used_by.length > 0) {
      return res.status(409).send({
        detail: `MLRunConflictError('Trusted issuer "${issuer.name}" is used by ${issuer.used_by.length} function${issuer.used_by.length === 1 ? '' : 's'}')`
      })
    }

    remove(projectIssuers, projectIssuer => projectIssuer.name === req.params.name)
    res.status(204).send('')
  }

  app.get(`${mlrunAPIIngress}/projects/:project/trusted-issuers`, getTrustedIssuers)
  app.post(`${mlrunAPIIngress}/projects/:project/trusted-issuers`, storeTrustedIssuer)
  app.delete(`${mlrunAPIIngress}/projects/:project/trusted-issuers/:name`, deleteTrustedIssuer)

  /* ==================== end ORIS trusted issuers (MLRun API) ==================== */
}

export { registerOrcaMock }
