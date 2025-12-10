import { useActions } from 'kea'
import { useState } from 'react'

import { LemonButton } from '@posthog/lemon-ui'

import { LemonTab, LemonTabs } from 'lib/lemon-ui/LemonTabs'
import { SceneExport } from 'scenes/sceneTypes'

import { SceneContent } from '~/layout/scenes/components/SceneContent'
import { SceneTitleSection } from '~/layout/scenes/components/SceneTitleSection'

import { ProductAreaModal } from './ProductAreaModal'
import { ProductAreas } from './ProductAreas'
import { productAreasLogic } from './productAreasLogic'

export const scene: SceneExport = {
    component: Ship,
}

type ShipTab = 'items' | 'product_areas'

export function Ship(): JSX.Element {
    const [activeTab, setActiveTab] = useState<ShipTab>('product_areas')
    const { openModal } = useActions(productAreasLogic)

    const tabs: LemonTab<ShipTab>[] = [
        {
            key: 'product_areas',
            label: 'Product areas',
            content: <ProductAreas />,
        },
        {
            key: 'items',
            label: 'Items',
            content: (
                <div className="border border-dashed rounded p-6 text-center">
                    <h3 className="mt-0">Coming soon</h3>
                    <p className="text-muted">Track features and bugs through their development lifecycle.</p>
                </div>
            ),
        },
    ]

    return (
        <SceneContent>
            <SceneTitleSection
                name="Ship"
                description="Track features and bugs through their development lifecycle"
                resourceType={{
                    type: 'ship',
                }}
                actions={
                    activeTab === 'product_areas' ? (
                        <LemonButton size="small" type="primary" onClick={() => openModal()}>
                            New product area
                        </LemonButton>
                    ) : null
                }
            />
            <LemonTabs activeKey={activeTab} onChange={setActiveTab} tabs={tabs} />
            <ProductAreaModal />
        </SceneContent>
    )
}
