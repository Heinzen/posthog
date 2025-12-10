import { useActions } from 'kea'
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
import { changelogsLogic } from './changelogsLogic'
import { productAreasLogic } from './productAreasLogic'
import { productItemsLogic } from './productItemsLogic'

export const scene: SceneExport = {
    component: Ship,
}

type ShipTab = 'ownership' | 'changelog'

export function Ship(): JSX.Element {
    const [activeTab, setActiveTab] = useState<ShipTab>('ownership')
    const { openModal: openProductAreaModal } = useActions(productAreasLogic)
    const { openModal: openProductItemModal } = useActions(productItemsLogic)
    const { openModal: openChangelogModal } = useActions(changelogsLogic)

    const tabs: LemonTab<ShipTab>[] = [
        {
            key: 'ownership',
            label: 'Ownership',
            content: <ProductAreas />,
        },
        {
            key: 'changelog',
            label: 'Changelog',
            content: <Changelogs />,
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
                    activeTab === 'ownership' ? (
                        <LemonButton
                            size="small"
                            type="primary"
                            onClick={() => openProductItemModal()}
                            sideAction={{
                                dropdown: {
                                    placement: 'bottom-end',
                                    overlay: (
                                        <LemonButton size="small" onClick={() => openProductAreaModal()}>
                                            New product area
                                        </LemonButton>
                                    ),
                                },
                            }}
                        >
                            New feature
                        </LemonButton>
                    ) : (
                        <LemonButton size="small" type="primary" onClick={() => openChangelogModal()}>
                            New changelog entry
                        </LemonButton>
                    )
                }
            />
            <LemonTabs activeKey={activeTab} onChange={setActiveTab} tabs={tabs} />
            <ProductAreaModal />
            <ProductItemModal />
            <ChangelogModal />
        </SceneContent>
    )
}
