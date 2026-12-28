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
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { isEmpty, last, orderBy } from 'lodash-es'
import saveAs from 'file-saver'
import * as yaml from 'js-yaml'

import ProjectsView from './ProjectsView'

import {
  generateAlerts,
  generateMonitoringCounters,
  generateProjectActionsMenu,
  onDeleteProject,
  pollDeletingProjects,
  projectDeletionKind,
  projectDeletionWrapperKind,
  projectsSortOptions
} from './projects.util'
import { BG_TASK_RUNNING } from '../../utils/poll.util'
import {
  handleProjectOperationConflict,
  startProjectTransition,
  trackProjectMutation
} from '../../utils/projectOperation.util'
import { getOrcaErrorMessage } from '../../utils/orcaError.util'
import {
  IS_MF_MODE,
  PROJECT_ARCHIVED_STATE,
  PROJECT_CREATING_STATE,
  PROJECT_ONLINE_STATUS
} from '../../constants'
import { ConfirmDialog } from 'igz-controls/components'
import { openPopUp } from 'igz-controls/utils/common.util'
import {
  FORBIDDEN_ERROR_STATUS_CODE,
  NOTFOUND_ERROR_STATUS_CODE,
  PRIMARY_BUTTON
} from 'igz-controls/constants'
import { fetchBackgroundTasks } from '../../reducers/tasksReducer'
import { setNotification } from 'igz-controls/reducers/notificationReducer'
import { showErrorNotification } from 'igz-controls/utils/notification.util'
import { useMode } from '../../hooks/mode.hook'
import { isNuclioModeDisabled as checkNuclioModeDisabled } from '../../utils/helper'
import {
  changeProjectState,
  createNewProject,
  fetchProject,
  fetchProjects,
  fetchProjectsNames,
  fetchProjectsSummary,
  removeNewProjectError,
  removeProjects,
  setDeletingProjects,
  upsertProject,
  setPendingProjectState,
  clearPendingProjectState
} from '../../reducers/projectReducer'
import { fetchAllNuclioFunctions } from '../../reducers/nuclioReducer'
import { parseProjects } from '../../utils/parseProjects'

const PROJECTS_LIST_POLL_INTERVAL = 60 * 1000

const PENDING_PROJECT_STATE_TTL = 30 * 1000

const Projects = () => {
  const [actionsMenu, setActionsMenu] = useState({})
  const [confirmData, setConfirmData] = useState(null)
  const [convertedYaml, setConvertedYaml] = useState('')
  const [createProject, setCreateProject] = useState(false)
  const [filterByName, setFilterByName] = useState('')
  const [filterMatches, setFilterMatches] = useState([])
  const [isDescendingOrder, setIsDescendingOrder] = useState(false)
  const [selectedProjectsState, setSelectedProjectsState] = useState('active')
  const [sortProjectId, setSortProjectId] = useState('byName')
  const [projectsRequestErrorMessage, setProjectsRequestErrorMessage] = useState('')

  const abortControllerRef = useRef(new AbortController())
  const terminatePollRef = useRef(null)
  const deletingProjectsRef = useRef({})
  const projectsAreRefreshedOnSearchRef = useRef(false)

  const dispatch = useDispatch()
  const { isDemoMode } = useMode()
  const isNuclioModeDisabled = checkNuclioModeDisabled()
  const alertStore = useSelector(store => store.projectStore.projectTotalAlerts)
  const projectStore = useSelector(store => store.projectStore)
  const tasksStore = useSelector(store => store.tasksStore)

  useEffect(() => {
    deletingProjectsRef.current = projectStore.deletingProjects
  }, [projectStore.deletingProjects])

  const fetchMinimalProjects = useCallback(
    (silent = false) => {
      dispatch(
        fetchProjects({
          params: { format: 'minimal' },
          setRequestErrorMessage: setProjectsRequestErrorMessage,
          silent: silent === true
        })
      )
    },
    [dispatch]
  )

  const isValidProjectState = useCallback(
    project => {
      return (
        (selectedProjectsState === 'active' && project.status.state !== 'archived') ||
        project.status.state === selectedProjectsState
      )
    },
    [selectedProjectsState]
  )

  const handleFilterProject = useCallback(
    project => {
      return filterByName.length > 0
        ? project.metadata.name.toLocaleLowerCase().includes(filterByName.toLocaleLowerCase()) &&
            isValidProjectState(project)
        : isValidProjectState(project)
    },
    [filterByName, isValidProjectState]
  )

  const handleSortProjects = useCallback(
    projects => {
      const sortPath = projectsSortOptions.find(option => option.id === sortProjectId).path

      return orderBy(projects, [sortPath], [isDescendingOrder ? 'desc' : 'asc'])
    },
    [isDescendingOrder, sortProjectId]
  )

  const refreshProjects = useCallback(
    (silent = false) => {
      const isSilent = silent === true
      abortControllerRef.current = new AbortController()

      if (!isNuclioModeDisabled) {
        dispatch(fetchAllNuclioFunctions())
      }

      // Clearing the list first makes the page flash empty behind a loader, which is right for a
      // deliberate refresh but not for one that merely reports a finished lifecycle operation.
      if (!isSilent) {
        dispatch(removeProjects())
      }

      fetchMinimalProjects(isSilent)
      dispatch(
        fetchProjectsSummary({
          signal: abortControllerRef.current.signal,
          refresh: refreshProjects
        })
      )
        .unwrap()
        .then(result => {
          if (result) {
            generateMonitoringCounters(result, dispatch)
            generateAlerts(result, dispatch)
          }
        })
        .catch(() => {})

      if (!isEmpty(deletingProjectsRef.current)) {
        dispatch(fetchBackgroundTasks({}))
          .unwrap()
          .then(backgroundTasks => {
            const wrapperIsUsed = backgroundTasks.some(backgroundTask =>
              backgroundTask.metadata.kind.startsWith(projectDeletionWrapperKind)
            )

            const newDeletingProjects = backgroundTasks
              .filter(
                backgroundTask =>
                  backgroundTask.metadata.kind.startsWith(
                    wrapperIsUsed ? projectDeletionWrapperKind : projectDeletionKind
                  ) &&
                  backgroundTask?.status?.state === BG_TASK_RUNNING &&
                  deletingProjectsRef.current[backgroundTask.metadata.name]
              )
              .reduce((acc, backgroundTask) => {
                acc[backgroundTask.metadata.name] = last(backgroundTask.metadata.kind.split('.'))

                return acc
              }, {})

            if (!isEmpty(newDeletingProjects)) {
              pollDeletingProjects(terminatePollRef, newDeletingProjects, refreshProjects, dispatch)
            } else {
              dispatch(setDeletingProjects({}))
            }
          })
          .catch(error => {
            showErrorNotification(dispatch, error, '')
          })
      }
    },
    [isNuclioModeDisabled, dispatch, fetchMinimalProjects]
  )

  // Reports the outcome of a finished lifecycle operation without disturbing the list on screen.
  const refreshProjectsInPlace = useCallback(() => refreshProjects(true), [refreshProjects])

  // While this page is open, re-read the project list on a fixed interval so a create/delete that
  // outlived its execution poll still undims (or disappears) once the leader reports it settled.
  useEffect(() => {
    if (!IS_MF_MODE) return

    const intervalId = setInterval(() => {
      dispatch(
        fetchProjects({
          params: { format: 'minimal' },
          silent: true,
          showNotification: false
        })
      )
    }, PROJECTS_LIST_POLL_INTERVAL)

    return () => clearInterval(intervalId)
  }, [dispatch])

  const handleSearchOnChange = useCallback(
    name => {
      setFilterByName(name)

      if (!projectsAreRefreshedOnSearchRef.current && name.length >= 1) {
        refreshProjects()
        projectsAreRefreshedOnSearchRef.current = true
      }
    },
    [refreshProjects, setFilterByName]
  )

  const handleSelectSortOption = option => {
    setSortProjectId(option)

    if (option === 'byDate' && sortProjectId !== 'byDate') {
      setIsDescendingOrder(true)
    }
  }

  // The leader answers 202 before the new state is applied, so the list read right away can still
  // hold the old state. Hold the requested state locally so that read cannot move the card back,
  // and re-read the list once the tracked operation settles.
  const changeStateAndRefresh = useCallback(
    (project, status) =>
      dispatch(changeProjectState({ project, status }))
        .unwrap()
        .then(response => {
          const projectName = project.metadata.name

          dispatch(
            setPendingProjectState({
              projectName,
              projectState: status,
              expiresAt: Date.now() + PENDING_PROJECT_STATE_TTL
            })
          )
          fetchMinimalProjects()

          // If the operation never reports, the pending state expires on its own; read the list
          // then so the page shows the server's state without waiting for the next interval read.
          setTimeout(() => {
            dispatch(
              fetchProjects({
                params: { format: 'minimal' },
                silent: true,
                showNotification: false
              })
            )
          }, PENDING_PROJECT_STATE_TTL + 1000)

          const isTracked = trackProjectMutation(response, {
            projectName,
            dispatch,
            onSettled: () => {
              dispatch(clearPendingProjectState(projectName))
              refreshProjectsInPlace()
            }
          })

          if (!isTracked) {
            dispatch(clearPendingProjectState(projectName))
          }
        }),
    [dispatch, fetchMinimalProjects, refreshProjectsInPlace]
  )

  const handleArchiveProject = useCallback(
    function handleArchiveProject(project) {
      changeStateAndRefresh(project, PROJECT_ARCHIVED_STATE).catch(error => {
        if (
          handleProjectOperationConflict(error, project.metadata.name, dispatch, () =>
            handleArchiveProject(project)
          )
        ) {
          return
        }

        const customErrorMsg =
          error.response?.status === FORBIDDEN_ERROR_STATUS_CODE
            ? `You do not have permission to archive project ${project.metadata.name}`
            : getOrcaErrorMessage(error) || `Failed to archive project ${project.metadata.name}`

        showErrorNotification(dispatch, error, '', customErrorMsg, () =>
          handleArchiveProject(project)
        )
      })
      setConfirmData(null)
    },
    [changeStateAndRefresh, dispatch]
  )

  const handleUnarchiveProject = useCallback(
    function handleUnarchiveProject(project) {
      changeStateAndRefresh(project, PROJECT_ONLINE_STATUS).catch(error => {
        if (
          handleProjectOperationConflict(error, project.metadata.name, dispatch, () =>
            handleUnarchiveProject(project)
          )
        ) {
          return
        }

        const customErrorMsg =
          error.response?.status === NOTFOUND_ERROR_STATUS_CODE
            ? `Failed to unarchive project ${project.metadata.name}. The project was not found.`
            : error.response?.status === FORBIDDEN_ERROR_STATUS_CODE
              ? `You do not have permission to unarchive project ${project.metadata.name}`
              : getOrcaErrorMessage(error) || `Failed to unarchive project ${project.metadata.name}`

        showErrorNotification(dispatch, error, '', customErrorMsg, () =>
          handleUnarchiveProject(project)
        )
      })
    },
    [changeStateAndRefresh, dispatch]
  )

  const convertToYaml = useCallback(
    project => {
      if (convertedYaml.length > 0) {
        return setConvertedYaml('')
      }

      setConvertedYaml(yaml.dump(project, { lineWidth: -1 }))
    },
    [convertedYaml.length]
  )

  const onArchiveProject = useCallback(
    project => {
      setConfirmData({
        item: project.metadata.name,
        header: 'Archive project',
        message:
          'Archived projects continue to consume resources.' +
          'To stop the project from consuming resources, delete its scheduled jobs and suspend its Nuclio functions.',
        btnConfirmLabel: 'Archive',
        btnConfirmType: PRIMARY_BUTTON,
        rejectHandler: () => {
          setConfirmData(null)
        },
        confirmHandler: () => handleArchiveProject(project)
      })
    },
    [handleArchiveProject]
  )

  const exportYaml = useCallback(
    function exportYaml(projectMinimal) {
      if (projectMinimal?.metadata?.name) {
        dispatch(fetchProject({ project: projectMinimal.metadata.name }))
          .unwrap()
          .then(response => {
            var blob = new Blob([yaml.dump(response?.data, { lineWidth: -1 })])

            saveAs(blob, `${projectMinimal.metadata.name}.yaml`)
          })
          .catch(error => {
            showErrorNotification(dispatch, error, '', "Failed to fetch project's YAML", () =>
              exportYaml(projectMinimal)
            )
          })
      }
    },
    [dispatch]
  )

  const viewYaml = useCallback(
    function viewYaml(projectMinimal) {
      const yamlByteSizeLimit = 2000000
      if (projectMinimal?.metadata?.name) {
        dispatch(fetchProject({ project: projectMinimal.metadata.name }))
          .unwrap()
          .then(response => {
            if (response.headers.get('content-length') > yamlByteSizeLimit) {
              openPopUp(ConfirmDialog, {
                header: "The project YAML can't be displayed",
                message: "The file is too large to display. Press 'Export YAML' to download it.",
                confirmButton: {
                  handler: () => exportYaml(projectMinimal),
                  label: 'Export YAML'
                }
              })
            } else {
              convertToYaml(response?.data)
            }
          })
          .catch(error => {
            setConvertedYaml('')

            showErrorNotification(dispatch, error, '', "Failed to fetch project's YAML", () =>
              viewYaml(projectMinimal)
            )
          })
      } else {
        setConvertedYaml('')
      }
    },
    [convertToYaml, dispatch, exportYaml]
  )

  const handleOnDeleteProject = useCallback(
    project =>
      onDeleteProject(
        project.metadata.name,
        setConfirmData,
        dispatch,
        deletingProjectsRef,
        terminatePollRef,
        fetchMinimalProjects,
        null,
        refreshProjectsInPlace
      ),
    [dispatch, fetchMinimalProjects, refreshProjectsInPlace]
  )

  useEffect(() => {
    setActionsMenu(
      generateProjectActionsMenu(
        projectStore.projects,
        projectStore.deletingProjects,
        projectStore.projectsInTransition,
        exportYaml,
        viewYaml,
        onArchiveProject,
        handleUnarchiveProject,
        handleOnDeleteProject
      )
    )
  }, [
    convertToYaml,
    handleOnDeleteProject,
    projectStore.deletingProjects,
    projectStore.projectsInTransition,
    exportYaml,
    handleUnarchiveProject,
    isDemoMode,
    onArchiveProject,
    projectStore.projects,
    viewYaml
  ])

  useEffect(() => {
    refreshProjects()
  }, [refreshProjects])

  useEffect(() => {
    return () => {
      abortControllerRef.current.abort()
    }
  }, [])

  const filteredProjects = useMemo(
    () => handleSortProjects(projectStore.projects.filter(handleFilterProject)),
    [handleFilterProject, handleSortProjects, projectStore.projects]
  )

  const [prevFilterMatchKey, setPrevFilterMatchKey] = useState({ filterByName, filteredProjects })

  if (
    prevFilterMatchKey.filterByName !== filterByName ||
    prevFilterMatchKey.filteredProjects !== filteredProjects
  ) {
    setPrevFilterMatchKey({ filterByName, filteredProjects })

    if (filterByName.length > 0) {
      setFilterMatches(filteredProjects.map(func => func.metadata.name))
    }
  }

  const closeNewProjectPopUp = useCallback(() => {
    if (projectStore.newProject.error) {
      dispatch(removeNewProjectError())
    }

    setCreateProject(false)
  }, [dispatch, projectStore.newProject.error])

  const handleCreateProject = values => {
    dispatch(
      createNewProject({
        postData: {
          metadata: {
            name: values.name,
            labels:
              values.labels?.reduce((acc, labelData) => {
                acc[labelData.key] = labelData.value
                return acc
              }, {}) ?? {}
          },
          spec: {
            description: values.description
          }
        }
      })
    )
      .unwrap()
      .then(result => {
        if (result) {
          const projectName = result.metadata?.name
          const successMessage = `Project "${projectName}" was created successfully`

          setCreateProject(false)

          if (IS_MF_MODE) {
            const project = {
              ...result,
              status: { ...result.status, state: PROJECT_CREATING_STATE }
            }

            startProjectTransition(
              dispatch,
              projectName,
              PROJECT_CREATING_STATE,
              parseProjects([project])[0]
            )
            dispatch(upsertProject(project))

            trackProjectMutation(result, {
              projectName,
              dispatch,
              successMessage,
              operation: PROJECT_CREATING_STATE,
              onSettled: () => {
                refreshProjectsInPlace()
                dispatch(fetchProjectsNames())
              }
            })
          } else {
            refreshProjects()
            dispatch(fetchProjectsNames())
          }

          dispatch(
            setNotification({
              status: 200,
              id: Math.random(),
              message: IS_MF_MODE ? `Project "${projectName}" is being created` : successMessage
            })
          )
        }
      })
      .catch(() => {})
  }

  return (
    <ProjectsView
      actionsMenu={actionsMenu}
      alertStore={alertStore}
      closeNewProjectPopUp={closeNewProjectPopUp}
      confirmData={confirmData}
      convertedYaml={convertedYaml}
      convertToYaml={convertToYaml}
      createProject={createProject}
      filterByName={filterByName}
      filteredProjects={filteredProjects}
      filterMatches={filterMatches}
      handleCreateProject={handleCreateProject}
      handleSearchOnChange={handleSearchOnChange}
      handleSelectSortOption={handleSelectSortOption}
      isDescendingOrder={isDescendingOrder}
      projectsRequestErrorMessage={projectsRequestErrorMessage}
      projectStore={projectStore}
      refreshProjects={refreshProjects}
      selectedProjectsState={selectedProjectsState}
      setCreateProject={setCreateProject}
      setFilterMatches={setFilterMatches}
      setIsDescendingOrder={setIsDescendingOrder}
      setSelectedProjectsState={setSelectedProjectsState}
      sortProjectId={sortProjectId}
      tasksStore={tasksStore}
    />
  )
}

export default Projects
