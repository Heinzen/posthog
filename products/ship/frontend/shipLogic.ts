import FuseClass from 'fuse.js'
import { actions, afterMount, kea, path, reducers, selectors } from 'kea'
import { loaders } from 'kea-loaders'
import { subscriptions } from 'kea-subscriptions'

import api from 'lib/api'
import { urls } from 'scenes/urls'

import { Breadcrumb, ShipTask } from '~/types'

import type { shipLogicType } from './shipLogicType'

export const shipTasksFuse = new FuseClass<ShipTask>([], {
    keys: ['name', 'description', 'stage'],
    threshold: 0.3,
})

export const shipLogic = kea<shipLogicType>([
    path(['products', 'ship', 'frontend', 'shipLogic']),

    actions({
        setSearchTerm: (searchTerm: string) => ({ searchTerm }),
    }),

    loaders({
        shipTasks: {
            __default: [] as ShipTask[],
            loadShipTasks: async () => {
                const response = await api.shipTasks.list()
                return response.results
            },
        },
    }),

    reducers({
        searchTerm: [
            '',
            {
                setSearchTerm: (_, { searchTerm }) => searchTerm,
            },
        ],
    }),

    selectors({
        breadcrumbs: [
            () => [],
            (): Breadcrumb[] => [
                {
                    key: 'Ship',
                    name: 'Ship',
                    path: urls.ship(),
                    iconType: 'ship_task',
                },
            ],
        ],

        filteredShipTasks: [
            (s) => [s.shipTasks, s.searchTerm],
            (shipTasks: ShipTask[], searchTerm: string): ShipTask[] => {
                if (!searchTerm.trim()) {
                    return shipTasks
                }

                const results = shipTasksFuse.search(searchTerm)
                return results.map((result) => result.item)
            },
        ],
    }),

    subscriptions({
        shipTasks: (shipTasks: ShipTask[]) => {
            shipTasksFuse.setCollection(shipTasks || [])
        },
    }),

    afterMount(({ actions }) => {
        actions.loadShipTasks()
    }),
])
