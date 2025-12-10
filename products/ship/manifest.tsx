import { urls } from 'scenes/urls'

import { FileSystemIconType } from '~/queries/schema/schema-general'

import { FileSystemIconColor, ProductManifest } from '../../frontend/src/types'

export const manifest: ProductManifest = {
    name: 'Ship',
    scenes: {
        Ship: {
            name: 'Ship',
            import: () => import('./frontend/Ship'),
            projectBased: true,
            description: 'Track features and bugs through their development lifecycle.',
            iconType: 'ship',
        },
    },
    routes: {
        '/ship': ['Ship', 'ship'],
    },
    redirects: {},
    urls: {
        ship: (): string => '/ship',
    },
    fileSystemTypes: {
        product_item: {
            name: 'Product item',
            iconType: 'ship' as FileSystemIconType,
            href: (ref: string) => `/ship/items/${ref}`,
            iconColor: ['var(--color-product-ship-light)', 'var(--color-product-ship-dark)'] as FileSystemIconColor,
            filterKey: 'product_item',
        },
    },
    treeItemsProducts: [
        {
            path: 'Ship',
            category: 'Tools',
            type: 'product_item',
            href: urls.ship(),
            iconType: 'ship' as FileSystemIconType,
            iconColor: ['var(--color-product-ship-light)', 'var(--color-product-ship-dark)'] as FileSystemIconColor,
            sceneKey: 'Ship',
        },
    ],
}
