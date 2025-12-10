import { useActions, useValues } from 'kea'
import { useState } from 'react'

import { LemonButton } from '@posthog/lemon-ui'

import { LemonTab, LemonTabs } from 'lib/lemon-ui/LemonTabs'
import { SceneExport } from 'scenes/sceneTypes'

import { SceneContent } from '~/layout/scenes/components/SceneContent'
import { SceneTitleSection } from '~/layout/scenes/components/SceneTitleSection'

import { ChangelogModal } from './ChangelogModal'
import { Changelogs } from './Changelogs'
import { ProductAreaModal } from './ProductAreaModal'
import { ProductAreas } from './ProductAreas'
import { ProductItemModal } from './ProductItemModal'
import { ProductItems } from './ProductItems'
import { changelogsLogic } from './changelogsLogic'
import { productAreasLogic } from './productAreasLogic'
import { productItemsLogic } from './productItemsLogic'

export const scene: SceneExport = {
    component: Ship,
}

type ShipTab = 'items' | 'product_areas' | 'changelog'

export function Ship(): JSX.Element {
    const [activeTab, setActiveTab] = useState<ShipTab>('items')
    const { openModal: openProductAreaModal } = useActions(productAreasLogic)
    const { openModal: openProductItemModal } = useActions(productItemsLogic)
    const { openModal: openChangelogModal } = useActions(changelogsLogic)
    const { productItems, productItemsLoading } = useValues(productItemsLogic)

    const tabs: LemonTab<ShipTab>[] = [
        {
            key: 'items',
            label: 'Items',
            content: <ProductItems items={productItems} loading={productItemsLoading} />,
        },
        {
            key: 'product_areas',
            label: 'Product areas',
            content: <ProductAreas />,
        },
        {
            key: 'changelog',
            label: 'Changelog',
            content: <Changelogs />,
        },
    ]

    const getActions = (): JSX.Element | undefined => {
        if (activeTab === 'items') {
            return (
                <LemonButton size="small" type="primary" onClick={() => openProductItemModal()}>
                    New item
                </LemonButton>
            )
        }
        if (activeTab === 'product_areas') {
            return (
                <LemonButton size="small" type="primary" onClick={() => openProductAreaModal()}>
                    New product area
                </LemonButton>
            )
        }
        if (activeTab === 'changelog') {
            return (
                <LemonButton size="small" type="primary" onClick={() => openChangelogModal()}>
                    New changelog entry
                </LemonButton>
            )
        }
        return undefined
    }

    return (
        <SceneContent>
            <SceneTitleSection
                name="Ship"
                description="Track features and bugs through their development lifecycle"
                resourceType={{
                    type: 'ship',
                }}
                actions={getActions()}
            />
            <LemonTabs activeKey={activeTab} onChange={setActiveTab} tabs={tabs} />
            <ProductAreaModal />
            <ProductItemModal />
            <ChangelogModal />
        </SceneContent>
    )
}
