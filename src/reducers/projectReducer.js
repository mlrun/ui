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
import { createAsyncThunk, createSlice } from '@reduxjs/toolkit'

import orcaProjectsApi from '../api/projects-orca-api'
import projectsApi from '../api/projects-api'
import { hideLoading, showLoading } from './redux.util'
import {
  CONFLICT_ERROR_STATUS_CODE,
  FORBIDDEN_ERROR_STATUS_CODE,
  INTERNAL_SERVER_ERROR_STATUS_CODE
} from 'igz-controls/constants'
import {
  DEFAULT_ABORT_MSG,
  IS_MF_MODE,
  MLRUN_UNHEALTHY_ERRORS,
  PROJECT_ONLINE_STATUS,
  REQUEST_CANCELED
} from '../constants'
import { parseProjects } from '../utils/parseProjects'
import { getOrcaErrorMessage } from '../utils/orcaError.util'
import { getReportedTransition } from '../utils/projectTransition.util'
import { showErrorNotification } from 'igz-controls/utils/notification.util'
import { parseSummaryData } from '../utils/parseSummaryData'
import { getLeaderWitness, withLeaderWitness } from '../utils/orcaProjectPayload.util'
import {
  aggregateApplicationStatuses,
  filterNuclioAppFunctions,
  splitApplicationsContent
} from '../utils/applications.utils'
import { fetchNuclioFunctions } from './nuclioReducer'

/**
 * Takes the fetched list as-is. A still-polling entry is left in `projectsInTransition` so the
 * card stays dimmed. A stored project that the leader has not listed yet is appended back.
 */
const applyPendingProjectStates = (projects, pendingProjectStates) =>
  projects.map(project => {
    const pending = pendingProjectStates[project?.metadata?.name]

    if (!pending) return project

    if (pending.expiresAt <= Date.now()) {
      delete pendingProjectStates[project.metadata.name]

      return project
    }

    return { ...project, status: { ...project.status, state: pending.projectState } }
  })

const mergeIncomingProjects = (state, incomingProjects = []) => {
  if (!IS_MF_MODE) return incomingProjects

  const incomingNames = new Set()
  const projects = []

  incomingProjects.forEach(project => {
    const name = project?.metadata?.name

    if (name) {
      incomingNames.add(name)
    }

    const transition = state.projectsInTransition[name]

    if (transition && !transition.polling && !getReportedTransition(project)) {
      delete state.projectsInTransition[name]
    }

    projects.push(project)
  })

  Object.entries(state.projectsInTransition).forEach(([name, transition]) => {
    if (incomingNames.has(name)) return

    if (transition.project) {
      projects.push(transition.project)
    } else if (!transition.polling) {
      delete state.projectsInTransition[name]
    }
  })

  return projects
}

const initialState = {
  deletingProjects: {},
  pendingProjectStates: {},
  projectsToDelete: [],
  error: null,
  jobsMonitoringData: {
    jobs: {},
    workflows: {},
    scheduled: {},
    alerts: {}
  },
  loading: false,
  newProject: {
    error: null
  },
  mlrunUnhealthy: {
    isUnhealthy: false,
    retrying: false
  },
  accessibleProjectsMap: {},
  project: {
    data: null,
    error: null,
    isDeletingBegun: false,
    dataSets: {
      data: null,
      loading: false,
      error: null
    },
    failedJobs: {
      data: [],
      error: null,
      loading: false
    },
    featureSets: {
      data: null,
      loading: false,
      error: null
    },
    files: {
      data: null,
      loading: false,
      error: null
    },
    functions: {
      data: [],
      loading: false,
      error: null
    },
    jobs: {
      data: [],
      error: null,
      loading: false
    },
    loading: false,
    models: {
      data: [],
      loading: false,
      error: null
    },
    runningJobs: {
      data: [],
      error: null,
      loading: false
    },
    scheduledJobs: {
      data: [],
      error: null,
      loading: false
    },
    secrets: {
      data: {},
      error: null,
      loading: false
    },
    workflows: {
      data: [],
      error: null,
      loading: false
    }
  },
  projectTotalAlerts: {},
  projects: [],
  projectsInTransition: {},
  projectsNames: {
    error: null,
    loading: false,
    data: []
  },
  projectSummary: {
    error: null,
    loading: true,
    data: []
  },
  projectsSummary: {
    error: null,
    loading: true,
    data: []
  }
}

// In ORIS every update needs the leader's current owner and op id, and the MLRun copy of the project
// can be behind on both, e.g. after an earlier save or an owner change.
const withCurrentLeaderWitness = (project, projectName) => {
  if (!IS_MF_MODE) return Promise.resolve(project)

  return orcaProjectsApi
    .getProject(projectName)
    .then(latest => withLeaderWitness(project, getLeaderWitness(latest)))
}

export const changeProjectState = createAsyncThunk(
  'changeProjectState',
  ({ project, status }, thunkAPI) => {
    return withCurrentLeaderWitness(project, project.metadata.name)
      .then(projectToSend => projectsApi.changeProjectState(projectToSend, status))
      .catch(error => thunkAPI.rejectWithValue(error))
  }
)
export const editProject = createAsyncThunk('editProject', ({ projectName, project }, thunkAPI) => {
  return withCurrentLeaderWitness(project, projectName)
    .then(projectToSend => projectsApi.editProject(projectName, projectToSend))
    .catch(error => thunkAPI.rejectWithValue(error))
})
const getCreateProjectErrorMessage = (error, projectName) => {
  switch (error.response?.status) {
    case CONFLICT_ERROR_STATUS_CODE:
      return `A project named "${projectName}" already exists.`
    case FORBIDDEN_ERROR_STATUS_CODE:
      return 'Permission denied: Unable to create a project. Contact your system administrator to review user policy and data access permissions.'
    case INTERNAL_SERVER_ERROR_STATUS_CODE:
      return (
        error.response.data?.detail ||
        getOrcaErrorMessage(error) ||
        'The system already has the maximum number of projects. An existing project must be deleted before you can create another.'
      )
    default:
      return getOrcaErrorMessage(error) || error.message
  }
}

export const createNewProject = createAsyncThunk('createNewProject', ({ postData }, thunkAPI) => {
  return projectsApi
    .createProject(postData)
    .then(result => {
      return result.data
    })
    .catch(error => {
      return thunkAPI.rejectWithValue(getCreateProjectErrorMessage(error, postData.metadata.name))
    })
})
export const deleteProject = createAsyncThunk(
  'deleteProject',
  ({ projectName, deleteNonEmpty }, thunkAPI) => {
    return projectsApi
      .deleteProject(projectName, deleteNonEmpty)
      .then(response => {
        return { response, projectName }
      })
      .catch(error => thunkAPI.rejectWithValue({ error, projectName }))
  }
)

export const fetchProject = createAsyncThunk(
  'fetchProject',
  ({ project, params, signal }, thunkAPI) => {
    return projectsApi.getProject(project, params, signal).catch(error => {
      if (![REQUEST_CANCELED, DEFAULT_ABORT_MSG].includes(error.message)) {
        return thunkAPI.rejectWithValue(error)
      }
    })
  }
)
export const fetchProjectDataSets = createAsyncThunk(
  'fetchProjectDataSets',
  ({ project }, thunkAPI) => {
    return projectsApi
      .getProjectDataSets(project)
      .then(response => {
        return response?.data.artifacts
      })
      .catch(error => thunkAPI.rejectWithValue(error.message))
  }
)
export const fetchProjectFailedJobs = createAsyncThunk(
  'fetchProjectFailedJobs',
  ({ project, signal }, thunkAPI) => {
    return projectsApi
      .getProjectFailedJobs(project, signal)
      .then(response => {
        return response?.data.runs
      })
      .catch(error => thunkAPI.rejectWithValue(error.message))
  }
)
export const fetchProjectFunctions = createAsyncThunk(
  'fetchProjectFunctions',
  ({ project, signal }, thunkAPI) => {
    return projectsApi
      .getProjectFunctions(project, signal)
      .then(response => {
        return response?.data.funcs
      })
      .catch(error => thunkAPI.rejectWithValue(error.message))
  }
)
export const fetchProjectJobs = createAsyncThunk(
  'fetchProjectJobs',
  ({ project, startTimeFrom, signal }, thunkAPI) => {
    const params = {
      'partition-by': 'name',
      'partition-sort-by': 'updated',
      'rows-per-partition': '5',
      'max-partitions': '5',
      iter: 'false',
      start_time_from: startTimeFrom
    }

    return projectsApi
      .getJobsAndWorkflows(project, params, signal)
      .then(response => {
        return response?.data.runs
      })
      .catch(error => thunkAPI.rejectWithValue(error.message))
  }
)
export const fetchProjectSecrets = createAsyncThunk(
  'fetchProjectSecrets',
  ({ project }, thunkAPI) => {
    return projectsApi.getProjectSecrets(project).catch(error => thunkAPI.rejectWithValue(error))
  }
)
export const fetchProjectSummaryAndNuclioFuncs = createAsyncThunk(
  'fetchProjectSummaryAndNuclioFuncs',
  ({ project, projectSummarySignal, functionsSignal }, thunkAPI) => {
    return Promise.all([
      projectsApi.getProjectSummary(project, projectSummarySignal),
      thunkAPI.dispatch(fetchNuclioFunctions({ project, signal: functionsSignal })).unwrap()
    ])
      .then(([projectSummary, nuclioFunctions]) => {
        const nuclioApplicationFunctions = filterNuclioAppFunctions(nuclioFunctions)
        const parsedProjectSummary = parseSummaryData(projectSummary.data)
        const { ready: runningAppsNumber, error: failedAppsNumber } = aggregateApplicationStatuses(
          splitApplicationsContent(nuclioApplicationFunctions).applications
        )

        return {
          ...parsedProjectSummary,
          running_model_monitoring_functions:
            runningAppsNumber ?? parsedProjectSummary.running_model_monitoring_functions,
          failed_model_monitoring_functions:
            failedAppsNumber ?? parsedProjectSummary.failed_model_monitoring_functions
        }
      })
      .catch(error => {
        if (![REQUEST_CANCELED, DEFAULT_ABORT_MSG].includes(error.message)) {
          return thunkAPI.rejectWithValue(error)
        }
      })
  }
)
export const fetchProjects = createAsyncThunk(
  'fetchProjects',
  ({ params, setRequestErrorMessage = () => {}, showNotification = true }, thunkAPI) => {
    setRequestErrorMessage('')

    return projectsApi
      .getProjects(params)
      .then(response => parseProjects(response.data.projects))
      .catch(error => {
        if (showNotification) {
          showErrorNotification(
            thunkAPI.dispatch,
            error,
            'Failed to fetch projects',
            null,
            null,
            setRequestErrorMessage
          )
        }

        return thunkAPI.rejectWithValue(error)
      })
  }
)
export const fetchProjectsNames = createAsyncThunk('fetchProjectsNames', (_, thunkAPI) => {
  return projectsApi
    .getProjects({ format: 'name_only', state: PROJECT_ONLINE_STATUS })
    .then(({ data: { projects } }) => {
      return projects
    })
    .catch(error => {
      showErrorNotification(thunkAPI.dispatch, error, '', 'Failed to fetch projects')
      return thunkAPI.rejectWithValue(error)
    })
})

let firstServerErrorTimestamp = null

export const fetchProjectsSummary = createAsyncThunk(
  'fetchProjectsSummary',
  ({ signal, refresh }, thunkAPI) => {
    return projectsApi
      .getProjectSummaries(signal)
      .then(({ data: { project_summaries } }) => {
        if (firstServerErrorTimestamp && refresh) {
          firstServerErrorTimestamp = null

          refresh()
        }

        thunkAPI.dispatch(setMlrunIsUnhealthy(false))
        thunkAPI.dispatch(setMlrunUnhealthyRetrying(false))

        return parseSummaryData(project_summaries)
      })
      .catch(err => {
        if (MLRUN_UNHEALTHY_ERRORS.includes(err.response?.status)) {
          if (!firstServerErrorTimestamp) {
            firstServerErrorTimestamp = new Date()

            thunkAPI.dispatch(setMlrunUnhealthyRetrying(true))
          }

          const threeMinutesPassed = (new Date() - firstServerErrorTimestamp) / 1000 > 180

          if (!threeMinutesPassed) {
            setTimeout(() => {
              thunkAPI.dispatch(fetchProjectsSummary({ signal, refresh }))
            }, 3000)
          }

          if (threeMinutesPassed) {
            thunkAPI.dispatch(setMlrunIsUnhealthy(true))
            thunkAPI.dispatch(setMlrunUnhealthyRetrying(true))
          }
        }

        return thunkAPI.rejectWithValue(err)
      })
  }
)

const projectStoreSlice = createSlice({
  name: 'projectStore',
  initialState,
  reducers: {
    removeNewProjectError(state) {
      state.newProject.error = null
    },
    removeProjectData(state) {
      state.project = initialState.project
    },
    removeProjectSummary(state) {
      state.projectSummary = {
        error: null,
        loading: false,
        data: []
      }
    },
    removeProjects(state) {
      state.projects = []
    },
    setDeletingProjects(state, action) {
      state.deletingProjects = { ...action.payload }
    },
    setMlrunIsUnhealthy(state, action) {
      state.mlrunUnhealthy.isUnhealthy = action.payload
    },
    setMlrunUnhealthyRetrying(state, action) {
      state.mlrunUnhealthy.retrying = action.payload
    },
    setJobsMonitoringData(state, action) {
      state.jobsMonitoringData = action.payload
    },
    setProjectTotalAlerts(state, action) {
      state.projectTotalAlerts = { ...action.payload }
    },
    setProjectTransition(state, action) {
      const { projectName, ...fields } = action.payload

      if (fields.operation === null) {
        delete state.projectsInTransition[projectName]
        return
      }

      const current = state.projectsInTransition[projectName]

      if (!current) {
        if (!fields.operation) return

        state.projectsInTransition[projectName] = fields
        return
      }

      Object.assign(current, fields)
    },
    setAccessibleProjectsMap(state, action) {
      state.accessibleProjectsMap = {
        ...state.accessibleProjectsMap,
        ...action.payload
      }
    },
    // Only used to surface a just-created project before the leader lists it, so an existing entry
    // is left untouched and the insert position does not matter - the list is sorted for display.
    upsertProject(state, action) {
      if (!action.payload?.metadata?.name) return

      const [project] = parseProjects([action.payload])
      const name = project.metadata.name

      const index = state.projects.findIndex(item => item.metadata.name === name)

      if (index === -1) {
        state.projects.push(project)
      }
    },
    // The leader answers a state change with 202 before it is saved, so a list read right after it
    // can still hold the old state. Hold the requested state locally until the operation settles
    // (or `expiresAt` passes, in case it never reports), and apply it to every list read meanwhile.
    setPendingProjectState(state, action) {
      const { projectName, projectState, expiresAt } = action.payload

      state.pendingProjectStates[projectName] = { projectState, expiresAt }
      state.projects = applyPendingProjectStates(state.projects, state.pendingProjectStates)
    },
    clearPendingProjectState(state, action) {
      delete state.pendingProjectStates[action.payload]
    },
    removeProject(state, action) {
      const projectName = action.payload

      state.projects = state.projects.filter(project => project.metadata.name !== projectName)
      state.projectsNames.data = state.projectsNames.data.filter(name => name !== projectName)
    }
  },
  extraReducers: builder => {
    builder.addCase(changeProjectState.pending, showLoading)
    builder.addCase(changeProjectState.fulfilled, hideLoading)
    builder.addCase(changeProjectState.rejected, hideLoading)
    builder.addCase(createNewProject.pending, showLoading)
    builder.addCase(createNewProject.fulfilled, state => {
      state.newProject.error = null
      state.loading = false
    })
    builder.addCase(createNewProject.rejected, (state, action) => {
      state.newProject.error = action.payload
      state.loading = false
    })
    builder.addCase(deleteProject.fulfilled, (state, action) => {
      state.projectsToDelete = state.projectsToDelete.filter(
        projectName => projectName !== action.payload.projectName
      )
    })
    builder.addCase(deleteProject.rejected, (state, action) => {
      state.projectsToDelete = state.projectsToDelete.filter(
        projectName => projectName !== action.payload.projectName
      )
    })
    builder.addCase(fetchProject.pending, state => {
      state.project.loading = true
    })
    builder.addCase(fetchProject.fulfilled, (state, action) => {
      state.project = {
        ...state.project,
        error: null,
        loading: false,
        data: action.payload?.data
      }
    })
    builder.addCase(fetchProject.rejected, (state, action) => {
      state.project.error = action.payload
      state.project.loading = false
    })
    builder.addCase(fetchProjectDataSets.pending, state => {
      state.project.dataSets.loading = true
    })
    builder.addCase(fetchProjectDataSets.fulfilled, (state, action) => {
      state.project.dataSets = {
        data: action.payload,
        loading: false,
        error: null
      }
    })
    builder.addCase(fetchProjectDataSets.rejected, (state, action) => {
      state.project.dataSets = {
        data: [],
        error: action.payload,
        loading: false
      }
    })
    builder.addCase(fetchProjectFailedJobs.pending, state => {
      state.project.failedJobs.loading = true
    })
    builder.addCase(fetchProjectFailedJobs.fulfilled, (state, action) => {
      state.project.failedJobs = {
        data: action.payload,
        error: null,
        loading: false
      }
    })
    builder.addCase(fetchProjectFailedJobs.rejected, (state, action) => {
      state.project.failedJobs = {
        data: [],
        error: action.payload,
        loading: false
      }
    })
    builder.addCase(fetchProjectFunctions.pending, state => {
      state.project.functions.loading = true
    })
    builder.addCase(fetchProjectFunctions.fulfilled, (state, action) => {
      state.project.functions = {
        data: action.payload,
        error: null,
        loading: false
      }
    })
    builder.addCase(fetchProjectFunctions.rejected, (state, action) => {
      state.project.functions = {
        data: [],
        error: action.payload,
        loading: false
      }
    })
    builder.addCase(fetchProjectJobs.pending, state => {
      state.project.jobs.loading = true
    })
    builder.addCase(fetchProjectJobs.fulfilled, (state, action) => {
      state.project.jobs = {
        data: action.payload.filter(job => job.metadata.iteration === 0),
        error: null,
        loading: false
      }
    })
    builder.addCase(fetchProjectJobs.rejected, (state, action) => {
      state.project.jobs = {
        data: [],
        error: action.payload,
        loading: false
      }
    })
    builder.addCase(fetchProjectSecrets.pending, state => {
      state.project.secrets.loading = true
    })
    builder.addCase(fetchProjectSecrets.fulfilled, (state, action) => {
      state.project.secrets = {
        data: action.payload.data,
        error: null,
        loading: false
      }
    })
    builder.addCase(fetchProjectSecrets.rejected, (state, action) => {
      state.project.secrets = {
        data: [],
        error: action.payload.message,
        loading: false
      }
    })
    builder.addCase(fetchProjectSummaryAndNuclioFuncs.pending, state => {
      state.projectSummary.loading = true
    })
    builder.addCase(fetchProjectSummaryAndNuclioFuncs.fulfilled, (state, action) => {
      state.projectSummary = {
        data: action.payload,
        error: null,
        loading: false
      }
    })
    builder.addCase(fetchProjectSummaryAndNuclioFuncs.rejected, (state, action) => {
      state.projectSummary = {
        data: [],
        error: action.payload.message,
        loading: false
      }
    })
    // A refresh triggered by a finished lifecycle operation asks for `silent`, so the list is
    // replaced in place instead of collapsing behind the page-level loader.
    builder.addCase(fetchProjects.pending, (state, action) => {
      if (!action.meta.arg?.silent) {
        state.loading = true
      }
    })
    builder.addCase(fetchProjects.fulfilled, (state, action) => {
      const incomingProjects = applyPendingProjectStates(action.payload, state.pendingProjectStates)

      state.projects = mergeIncomingProjects(state, incomingProjects)
      state.loading = false
      state.error = null
      state.projectsNames.data = incomingProjects
        .filter(project => project.status.state === PROJECT_ONLINE_STATUS)
        .map(project => project.metadata.name)
    })
    builder.addCase(fetchProjects.rejected, (state, action) => {
      if (!action.meta.arg?.silent) {
        state.projects = []
      }
      state.loading = false
      state.error = action.payload
    })
    builder.addCase(fetchProjectsNames.pending, state => {
      state.projectsNames.loading = true
    })
    builder.addCase(fetchProjectsNames.fulfilled, (state, action) => {
      state.projectsNames = {
        data: action.payload,
        error: null,
        loading: false
      }
    })
    builder.addCase(fetchProjectsNames.rejected, (state, action) => {
      state.projectsNames = {
        data: [],
        error: action.payload,
        loading: false
      }
    })
    builder.addCase(fetchProjectsSummary.pending, state => {
      state.projectsSummary.loading = true
    })
    builder.addCase(fetchProjectsSummary.fulfilled, (state, action) => {
      state.projectsSummary = {
        data: action.payload,
        error: null,
        loading: false
      }
    })
    builder.addCase(fetchProjectsSummary.rejected, (state, action) => {
      state.projectsSummary = {
        data: [],
        error: action.payload,
        loading: false
      }
    })
  }
})

export const {
  removeNewProjectError,
  removeProjectData,
  removeProjectSummary,
  removeProjects,
  setDeletingProjects,
  setMlrunIsUnhealthy,
  setMlrunUnhealthyRetrying,
  setJobsMonitoringData,
  setProjectTotalAlerts,
  setProjectTransition,
  setAccessibleProjectsMap,
  upsertProject,
  setPendingProjectState,
  clearPendingProjectState,
  removeProject
} = projectStoreSlice.actions

export default projectStoreSlice.reducer
