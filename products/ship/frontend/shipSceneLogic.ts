import { actions, afterMount, connect, kea, path, reducers, selectors } from 'kea'
import { actionToUrl, urlToAction } from 'kea-router'

import { urls } from 'scenes/urls'

import { ChangelogAction, ChangelogStatus } from '~/types'

import { changelogEntriesLogic } from './changelogEntriesLogic'
import { productItemsLogic } from './productItemsLogic'
import type { shipSceneLogicType } from './shipSceneLogicType'

export type ShipTab = 'ownership' | 'changelog'

export interface ShipFilters {
    tab?: ShipTab
    status?: ChangelogStatus
    action?: ChangelogAction
    product_area_id?: string
    date_from?: string
    date_to?: string
    changelog_id?: string
}

export const shipSceneLogic = kea<shipSceneLogicType>([
    path(['products', 'ship', 'frontend', 'shipSceneLogic']),

    connect({
        actions: [
            changelogEntriesLogic,
            [
                'setFilterStatus',
                'setFilterAction',
                'setFilterProductAreaId',
                'setFilterDateFrom',
                'setFilterDateTo',
                'openModal as openChangelogModal',
            ],
            productItemsLogic,
            ['loadProductItems'],
        ],
        values: [
            changelogEntriesLogic,
            [
                'filterStatus',
                'filterAction',
                'filterProductAreaId',
                'filterDateFrom',
                'filterDateTo',
                'changelogEntries',
            ],
        ],
    }),

    actions({
        setActiveTab: (tab: ShipTab) => ({ tab }),
        setFiltersFromUrl: (filters: ShipFilters) => ({ filters }),
        openChangelogById: (changelogId: string) => ({ changelogId }),
    }),

    reducers({
        activeTab: [
            'ownership' as ShipTab,
            {
                setActiveTab: (_, { tab }) => tab,
                setFiltersFromUrl: (state, { filters }) => filters.tab ?? state,
            },
        ],
    }),

    selectors({
        urlFilters: [
            (s) => [
                s.activeTab,
                s.filterStatus,
                s.filterAction,
                s.filterProductAreaId,
                s.filterDateFrom,
                s.filterDateTo,
            ],
            (tab, status, action, productAreaId, dateFrom, dateTo): ShipFilters => {
                const filters: ShipFilters = {}
                if (tab && tab !== 'ownership') {
                    filters.tab = tab
                }
                if (status) {
                    filters.status = status
                }
                if (action) {
                    filters.action = action
                }
                if (productAreaId) {
                    filters.product_area_id = productAreaId
                }
                if (dateFrom) {
                    filters.date_from = dateFrom
                }
                if (dateTo) {
                    filters.date_to = dateTo
                }
                return filters
            },
        ],
    }),

    actionToUrl(({ values }) => ({
        setActiveTab: () => {
            return [urls.ship(), values.urlFilters]
        },
        setFilterStatus: () => {
            return [urls.ship(), values.urlFilters]
        },
        setFilterAction: () => {
            return [urls.ship(), values.urlFilters]
        },
        setFilterProductAreaId: () => {
            return [urls.ship(), values.urlFilters]
        },
        setFilterDateFrom: () => {
            return [urls.ship(), values.urlFilters]
        },
        setFilterDateTo: () => {
            return [urls.ship(), values.urlFilters]
        },
    })),

    urlToAction(({ actions, values }) => ({
        [urls.ship()]: (_, searchParams: ShipFilters) => {
            const tab = searchParams.tab || 'ownership'
            if (tab !== values.activeTab) {
                actions.setActiveTab(tab)
            }

            // Sync changelog filters from URL
            if (searchParams.status !== values.filterStatus) {
                actions.setFilterStatus(searchParams.status ?? null)
            }
            if (searchParams.action !== values.filterAction) {
                actions.setFilterAction(searchParams.action ?? null)
            }
            if (searchParams.product_area_id !== values.filterProductAreaId) {
                actions.setFilterProductAreaId(searchParams.product_area_id ?? null)
            }
            if (searchParams.date_from !== values.filterDateFrom) {
                actions.setFilterDateFrom(searchParams.date_from ?? null)
            }
            if (searchParams.date_to !== values.filterDateTo) {
                actions.setFilterDateTo(searchParams.date_to ?? null)
            }

            // Open changelog modal if ID is provided
            if (searchParams.changelog_id) {
                const changelog = values.changelogEntries.find((c) => c.id === searchParams.changelog_id)
                if (changelog) {
                    actions.openChangelogModal(changelog)
                }
            }
        },
    })),

    afterMount(({ actions }) => {
        // Ensure product items are loaded for cross-tab sync
        actions.loadProductItems()
    }),
])
