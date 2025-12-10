import { actions, afterMount, kea, listeners, path, reducers, selectors } from 'kea'
import { loaders } from 'kea-loaders'

import api from 'lib/api'

import {
    ChangelogAction,
    ChangelogEntriestatus,
    ChangelogType,
    ProductAreaType,
    ProductItemType,
    RoleType,
} from '~/types'

import type { changelogEntriesLogicType } from './changelogEntriesLogicType'

export interface ChangelogFilters {
    product_area_id?: string
    team_id?: string
    date_from?: string
    date_to?: string
    status?: string
    action?: string
}

export const changelogEntriesLogic = kea<changelogEntriesLogicType>([
    path(['products', 'ship', 'frontend', 'changelogEntriesLogic']),

    actions({
        openModal: (changelog?: ChangelogType) => ({ changelog }),
        closeModal: true,
        setModalName: (name: string) => ({ name }),
        setModalDescription: (description: string) => ({ description }),
        setModalDate: (date: string | null) => ({ date }),
        setModalAction: (action: ChangelogAction) => ({ action }),
        setModalStatus: (status: ChangelogEntriestatus) => ({ status }),
        setModalProductItemId: (productItemId: string) => ({ productItemId }),
        saveChangelog: true,
        setFilterProductAreaId: (productAreaId: string | null) => ({ productAreaId }),
        setFilterTeamId: (teamId: string | null) => ({ teamId }),
        setFilterDateFrom: (dateFrom: string | null) => ({ dateFrom }),
        setFilterDateTo: (dateTo: string | null) => ({ dateTo }),
        setFilterStatus: (status: ChangelogEntriestatus | null) => ({ status }),
        setFilterAction: (action: ChangelogAction | null) => ({ action }),
        clearFilters: true,
    }),

    loaders(({ values }) => ({
        changelogEntries: {
            __default: [] as ChangelogType[],
            loadChangelogEntries: async () => {
                const filters: ChangelogFilters = {}
                if (values.filterProductAreaId) {
                    filters.product_area_id = values.filterProductAreaId
                }
                if (values.filterTeamId) {
                    filters.team_id = values.filterTeamId
                }
                if (values.filterDateFrom) {
                    filters.date_from = values.filterDateFrom
                }
                if (values.filterDateTo) {
                    filters.date_to = values.filterDateTo
                }
                if (values.filterStatus) {
                    filters.status = values.filterStatus
                }
                if (values.filterAction) {
                    filters.action = values.filterAction
                }
                const response = await api.changelog_entries.list(filters)
                return response.results
            },
            deleteChangelog: async (id: string) => {
                await api.changelog_entries.delete(id)
                const filters: ChangelogFilters = {}
                if (values.filterProductAreaId) {
                    filters.product_area_id = values.filterProductAreaId
                }
                if (values.filterTeamId) {
                    filters.team_id = values.filterTeamId
                }
                if (values.filterDateFrom) {
                    filters.date_from = values.filterDateFrom
                }
                if (values.filterDateTo) {
                    filters.date_to = values.filterDateTo
                }
                if (values.filterStatus) {
                    filters.status = values.filterStatus
                }
                if (values.filterAction) {
                    filters.action = values.filterAction
                }
                const response = await api.changelog_entries.list(filters)
                return response.results
            },
        },
        productItems: {
            __default: [] as ProductItemType[],
            loadProductItems: async () => {
                const response = await api.productItems.list()
                return response.results
            },
        },
        productAreas: {
            __default: [] as ProductAreaType[],
            loadProductAreas: async () => {
                const response = await api.productAreas.list()
                return response.results
            },
        },
        teams: {
            __default: [] as RoleType[],
            loadTeams: async () => {
                const response = await api.roles.list()
                return response.results
            },
        },
    })),

    reducers({
        isModalOpen: [
            false,
            {
                openModal: () => true,
                closeModal: () => false,
            },
        ],
        editingChangelog: [
            null as ChangelogType | null,
            {
                openModal: (_, { changelog }) => changelog ?? null,
                closeModal: () => null,
            },
        ],
        modalName: [
            '',
            {
                openModal: (_, { changelog }) => changelog?.name ?? '',
                closeModal: () => '',
                setModalName: (_, { name }) => name,
            },
        ],
        modalDescription: [
            '',
            {
                openModal: (_, { changelog }) => changelog?.description ?? '',
                closeModal: () => '',
                setModalDescription: (_, { description }) => description,
            },
        ],
        modalDate: [
            null as string | null,
            {
                openModal: (_, { changelog }) => changelog?.date ?? null,
                closeModal: () => null,
                setModalDate: (_, { date }) => date,
            },
        ],
        modalAction: [
            'create' as ChangelogAction,
            {
                openModal: (_, { changelog }) => changelog?.action ?? 'create',
                closeModal: () => 'create',
                setModalAction: (_, { action }) => action,
            },
        ],
        modalStatus: [
            'draft' as ChangelogEntriestatus,
            {
                openModal: (_, { changelog }) => changelog?.status ?? 'draft',
                closeModal: () => 'draft',
                setModalStatus: (_, { status }) => status,
            },
        ],
        modalProductItemId: [
            '' as string,
            {
                openModal: (_, { changelog }) => changelog?.product_item?.id ?? '',
                closeModal: () => '',
                setModalProductItemId: (_, { productItemId }) => productItemId,
            },
        ],
        isSaving: [
            false,
            {
                saveChangelog: () => true,
                closeModal: () => false,
            },
        ],
        filterProductAreaId: [
            null as string | null,
            {
                setFilterProductAreaId: (_, { productAreaId }) => productAreaId,
                clearFilters: () => null,
            },
        ],
        filterTeamId: [
            null as string | null,
            {
                setFilterTeamId: (_, { teamId }) => teamId,
                clearFilters: () => null,
            },
        ],
        filterDateFrom: [
            null as string | null,
            {
                setFilterDateFrom: (_, { dateFrom }) => dateFrom,
                clearFilters: () => null,
            },
        ],
        filterDateTo: [
            null as string | null,
            {
                setFilterDateTo: (_, { dateTo }) => dateTo,
                clearFilters: () => null,
            },
        ],
        filterStatus: [
            null as ChangelogEntriestatus | null,
            {
                setFilterStatus: (_, { status }) => status,
                clearFilters: () => null,
            },
        ],
        filterAction: [
            null as ChangelogAction | null,
            {
                setFilterAction: (_, { action }) => action,
                clearFilters: () => null,
            },
        ],
    }),

    selectors({
        hasActiveFilters: [
            (s) => [
                s.filterProductAreaId,
                s.filterTeamId,
                s.filterDateFrom,
                s.filterDateTo,
                s.filterStatus,
                s.filterAction,
            ],
            (productAreaId, teamId, dateFrom, dateTo, status, action): boolean => {
                return !!(productAreaId || teamId || dateFrom || dateTo || status || action)
            },
        ],
        availableProductItems: [
            (s) => [s.productItems, s.changelogEntries, s.editingChangelog],
            (productItems, changelogEntries, editingChangelog): ProductItemType[] => {
                const usedProductItemIds = new Set(
                    changelogEntries.map((entry) => entry.product_item?.id).filter(Boolean)
                )
                return productItems.filter((item) => {
                    // Always include the product item of the currently editing changelog
                    if (editingChangelog?.product_item?.id === item.id) {
                        return true
                    }
                    // Exclude product items that already have a changelog
                    return !usedProductItemIds.has(item.id)
                })
            },
        ],
    }),

    listeners(({ actions, values }) => ({
        openModal: () => {
            actions.loadProductItems()
        },
        saveChangelog: async () => {
            const {
                editingChangelog,
                modalName,
                modalDescription,
                modalDate,
                modalAction,
                modalStatus,
                modalProductItemId,
            } = values
            const data = {
                name: modalName,
                description: modalDescription,
                date: modalDate,
                action: modalAction,
                status: modalStatus,
                product_item_id: modalProductItemId,
            }
            if (editingChangelog) {
                await api.changelog_entries.update(editingChangelog.id, data)
            } else {
                await api.changelog_entries.create(data)
            }
            actions.loadChangelogEntries()
            actions.loadProductItems()
            actions.closeModal()
        },
        setModalProductItemId: ({ productItemId }) => {
            // Auto-fill name and description from product item when creating new entry
            if (!values.editingChangelog && productItemId) {
                const productItem = values.productItems.find((item) => item.id === productItemId)
                if (productItem) {
                    // Only auto-fill if fields are empty
                    if (!values.modalName.trim()) {
                        actions.setModalName(productItem.name)
                    }
                    if (!values.modalDescription.trim()) {
                        actions.setModalDescription(productItem.description || '')
                    }
                }
            }
        },
        setFilterProductAreaId: () => {
            actions.loadChangelogEntries()
        },
        setFilterTeamId: () => {
            actions.loadChangelogEntries()
        },
        setFilterDateFrom: () => {
            actions.loadChangelogEntries()
        },
        setFilterDateTo: () => {
            actions.loadChangelogEntries()
        },
        setFilterStatus: () => {
            actions.loadChangelogEntries()
        },
        setFilterAction: () => {
            actions.loadChangelogEntries()
        },
        clearFilters: () => {
            actions.loadChangelogEntries()
        },
        deleteChangelogSuccess: () => {
            // Reload product items so the dropdown updates (deleted changelog's product item becomes available again)
            actions.loadProductItems()
        },
    })),

    afterMount(({ actions }) => {
        actions.loadChangelogEntries()
        actions.loadProductItems()
        actions.loadProductAreas()
        actions.loadTeams()
    }),
])
