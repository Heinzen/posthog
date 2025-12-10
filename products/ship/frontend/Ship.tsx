import { useActions, useValues } from 'kea'

import { LemonButton } from '@posthog/lemon-ui'

import { LemonTab, LemonTabs } from 'lib/lemon-ui/LemonTabs'
import { SceneExport } from 'scenes/sceneTypes'

import { SceneContent } from '~/layout/scenes/components/SceneContent'
import { SceneTitleSection } from '~/layout/scenes/components/SceneTitleSection'

import { ChangelogEntries } from './ChangelogEntries'
import { ChangelogModal } from './ChangelogModal'
import { ProductAreaModal } from './ProductAreaModal'
import { ProductItemModal } from './ProductItemModal'
import { ProductItems } from './ProductItems'
import { changelogEntriesLogic } from './changelogEntriesLogic'
import { productAreasLogic } from './productAreasLogic'
import { productItemsLogic } from './productItemsLogic'
import { ShipTab, shipSceneLogic } from './shipSceneLogic'

export const scene: SceneExport = {
    component: Ship,
    logic: shipSceneLogic,
}

export function Ship(): JSX.Element {
    const { activeTab } = useValues(shipSceneLogic)
    const { setActiveTab } = useActions(shipSceneLogic)
    const { openModal: openProductAreaModal } = useActions(productAreasLogic)
    const { openModal: openProductItemModal } = useActions(productItemsLogic)
    const { openModal: openChangelogModal } = useActions(changelogEntriesLogic)

    const tabs: LemonTab<ShipTab>[] = [
        {
            key: 'ownership',
            label: 'Ownership',
            content: <ProductItems />,
        },
        {
            key: 'changelog',
            label: 'Changelog',
            content: <ChangelogEntries />,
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
