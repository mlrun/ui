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
import { PROJECT_ARCHIVED_STATE, PROJECT_ONLINE_STATUS } from '../constants'
import {
  getLeaderWitness,
  toOrcaCreatePayload,
  toOrcaStatePayload,
  toOrcaUpdatePayload,
  withLeaderWitness
} from './orcaProjectPayload.util'

// ── Helpers ───────────────────────────────────────────────────────────────────

const makeProject = ({ metadata = {}, spec = {}, status } = {}) => ({
  metadata: { name: 'my-project', ...metadata },
  spec: { owner: 'alice', ...spec },
  ...(status && { status })
})

const makeWitnessProject = (name = 'my-project', status = {}) => ({
  metadata: { name },
  spec: { owner: 'alice' },
  status
})

// ── Tests ─────────────────────────────────────────────────────────────────────

describe('orcaProjectPayload.util', () => {
  // ── toOrcaCreatePayload ─────────────────────────────────────────────────────

  describe('toOrcaCreatePayload', () => {
    it('sends the metadata and spec sections as they are, MLRun-only fields included', () => {
      const project = makeProject({
        metadata: { labels: { env: 'dev' } },
        spec: { description: 'd', artifact_path: 'a', default_image: 'img', params: { a: 1 } }
      })

      expect(toOrcaCreatePayload(project)).toEqual({
        metadata: project.metadata,
        spec: project.spec
      })
    })

    it('drops the status section', () => {
      expect(toOrcaCreatePayload(makeProject({ status: { opId: 'op-1' } }))).not.toHaveProperty(
        'status'
      )
    })

    it('returns empty sections for an undefined, empty or null-section project', () => {
      expect(toOrcaCreatePayload()).toEqual({ metadata: {}, spec: {} })
      expect(toOrcaCreatePayload({})).toEqual({ metadata: {}, spec: {} })
      expect(toOrcaCreatePayload({ metadata: null, spec: null })).toEqual({
        metadata: {},
        spec: {}
      })
    })
  })

  // ── toOrcaUpdatePayload (unused until ORIS-5417) ────────────────────────────

  describe('toOrcaUpdatePayload', () => {
    it('sends the project as it is, MLRun-only fields included', () => {
      const project = makeProject({
        metadata: { labels: { env: 'dev' }, annotations: { a: 'b' } },
        spec: { description: 'd', artifact_path: 'a', goals: 'g', default_image: 'img' }
      })

      expect(toOrcaUpdatePayload(project)).toEqual({
        metadata: project.metadata,
        spec: project.spec
      })
    })

    it('reduces status to opId', () => {
      const payload = toOrcaUpdatePayload(
        makeProject({ status: { state: 'online', phase: null, opId: 'op-1' } })
      )

      expect(payload.status).toEqual({ opId: 'op-1' })
    })

    it('reads the snake_case status.op_id', () => {
      const payload = toOrcaUpdatePayload(makeProject({ status: { op_id: 'op-2' } }))

      expect(payload.status).toEqual({ opId: 'op-2' })
    })

    it('prefers the camelCase opId over the snake_case op_id', () => {
      const payload = toOrcaUpdatePayload(
        makeProject({ status: { opId: 'camel-op', op_id: 'snake-op' } })
      )

      expect(payload.status).toEqual({ opId: 'camel-op' })
    })

    it.each([
      ['there is no status', undefined],
      ['the opId is an empty string', { opId: '' }],
      ['the opId is null', { opId: null }]
    ])('omits the status section when %s', (_, status) => {
      expect(toOrcaUpdatePayload(makeProject({ status }))).not.toHaveProperty('status')
    })

    it('does not throw for an undefined or empty project', () => {
      expect(toOrcaUpdatePayload()).toEqual({ metadata: {}, spec: {} })
      expect(toOrcaUpdatePayload({})).toEqual({ metadata: {}, spec: {} })
    })
  })

  // ── toOrcaStatePayload ──────────────────────────────────────────────────────

  describe('toOrcaStatePayload', () => {
    it('maps the online state to spec.desiredState online', () => {
      expect(toOrcaStatePayload(PROJECT_ONLINE_STATUS, makeProject()).spec.desiredState).toBe(
        'online'
      )
    })

    it('maps the archived state to spec.desiredState archived', () => {
      expect(toOrcaStatePayload(PROJECT_ARCHIVED_STATE, makeProject()).spec.desiredState).toBe(
        'archived'
      )
    })

    it('yields an undefined desiredState for an unrecognised or missing state', () => {
      expect(toOrcaStatePayload('creating', makeProject()).spec.desiredState).toBeUndefined()
      expect(toOrcaStatePayload(undefined, makeProject()).spec.desiredState).toBeUndefined()
    })

    it('sends the identity and the desired state', () => {
      expect(toOrcaStatePayload(PROJECT_ONLINE_STATUS, makeProject())).toEqual({
        metadata: { name: 'my-project' },
        spec: { owner: 'alice', desiredState: 'online' }
      })
    })

    it('sends status.opId when the project carries an opId', () => {
      expect(
        toOrcaStatePayload(PROJECT_ARCHIVED_STATE, makeProject({ status: { opId: 'op-1' } }))
      ).toEqual({
        metadata: { name: 'my-project' },
        spec: { owner: 'alice', desiredState: 'archived' },
        status: { opId: 'op-1' }
      })
    })

    it('does not send the other fields along with the state', () => {
      const payload = toOrcaStatePayload(
        PROJECT_ONLINE_STATUS,
        makeProject({ metadata: { labels: { a: 'b' } }, spec: { description: 'my description' } })
      )

      expect(payload.spec).not.toHaveProperty('description')
      expect(payload.metadata).not.toHaveProperty('labels')
    })

    it('does not throw when no project is given', () => {
      expect(toOrcaStatePayload(PROJECT_ONLINE_STATUS)).toEqual({
        metadata: {},
        spec: { desiredState: 'online' }
      })
    })
  })

  // ── getLeaderWitness ────────────────────────────────────────────────────────

  describe('getLeaderWitness', () => {
    it('reads the owner and op id of a leader project', () => {
      expect(getLeaderWitness({ spec: { owner: 'bob' }, status: { opId: 'op-1' } })).toEqual({
        owner: 'bob',
        opId: 'op-1'
      })
    })

    it('reads an axios response and a snake_case op id', () => {
      expect(
        getLeaderWitness({ data: { spec: { owner: 'bob' }, status: { op_id: 'op-1' } } })
      ).toEqual({ owner: 'bob', opId: 'op-1' })
    })

    it('returns undefined fields for an empty read', () => {
      expect(getLeaderWitness(undefined)).toEqual({ owner: undefined, opId: undefined })
    })
  })

  // ── withLeaderWitness ───────────────────────────────────────────────────────

  describe('withLeaderWitness', () => {
    const witness = { owner: 'bob', opId: 'fresh-op' }

    it('takes the owner and op id from the witness and keeps the rest', () => {
      const project = {
        metadata: { name: 'my-project' },
        spec: { owner: 'alice', description: 'kept' },
        status: { state: 'online', opId: 'stale-op' }
      }

      expect(withLeaderWitness(project, witness)).toEqual({
        metadata: { name: 'my-project' },
        spec: { owner: 'bob', description: 'kept' },
        status: { state: 'online', opId: 'fresh-op', op_id: 'fresh-op' }
      })
    })

    it('does not mutate the project it was given', () => {
      const project = makeWitnessProject('my-project', { opId: 'stale-op' })

      withLeaderWitness(project, witness)

      expect(project).toEqual(makeWitnessProject('my-project', { opId: 'stale-op' }))
    })

    it('replaces the stale snake_case op_id MLRun reads for its CAS check', () => {
      const project = makeWitnessProject('my-project', { op_id: 'stale-op' })

      expect(withLeaderWitness(project, witness).status).toEqual({
        opId: 'fresh-op',
        op_id: 'fresh-op'
      })
    })
  })
})
