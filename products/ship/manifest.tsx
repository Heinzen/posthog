import { urls } from 'scenes/urls'

import { FileSystemIconType, ProductKey } from '~/queries/schema/schema-general'

import { FileSystemIconColor, ProductManifest } from '../../frontend/src/types'

export const manifest: ProductManifest = {
    name: 'Ship',
    scenes: {
        Ship: {
            name: 'Ship',
            import: () => import('./frontend/Ship'),
            projectBased: true,
            description: 'Build your roadmap and changelog.',
            iconType: 'ship_task',
        },
        ShipTask: {
            name: 'Task',
            import: () => import('./frontend/Task'),
            projectBased: true,
        },
    },
    routes: {
        '/ship': ['Ship', 'ship'],
        '/ship/:id': ['ShipTask', 'shipTask'],
    },
    redirects: {},
    urls: {
        ship: (): string => '/ship',
        shipTask: (id: string): string => `/ship/${id}`,
    },
    fileSystemTypes: {
        ship: {
            name: 'Ship task',
            iconType: 'ship_task' as FileSystemIconType,
            href: (ref: string) => urls.shipTask(ref),
            iconColor: [
                'var(--color-product-early-access-features-light)',
                'var(--color-product-early-access-features-dark)',
            ],
            filterKey: 'ship_task',
        },
    },
    treeItemsNew: [
        {
            path: `Ship task`,
            type: 'ship_task',
            href: urls.shipTask('new'),
            iconType: 'ship_task' as FileSystemIconType,
            iconColor: [
                'var(--color-product-early-access-features-light)',
                'var(--color-product-early-access-features-dark)',
            ] as FileSystemIconColor,
        },
    ],
    treeItemsProducts: [
        {
            path: 'Ship',
            intents: [ProductKey.SHIP],
            category: 'Features',
            type: 'ship',
            href: urls.ship(),
            iconType: 'ship_task' as FileSystemIconType,
            iconColor: [
                'var(--color-product-early-access-features-light)',
                'var(--color-product-early-access-features-dark)',
            ] as FileSystemIconColor,
            sceneKey: 'Ship',
        },
    ],
}
