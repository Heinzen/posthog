import { useActions } from 'kea'

import { LemonButton } from '@posthog/lemon-ui'

import { SceneExport } from 'scenes/sceneTypes'

import { SceneContent } from '~/layout/scenes/components/SceneContent'
import { SceneTitleSection } from '~/layout/scenes/components/SceneTitleSection'

import { ProductAreaModal } from './ProductAreaModal'
import { ProductAreas } from './ProductAreas'
import { ProductItemModal } from './ProductItemModal'
import { productAreasLogic } from './productAreasLogic'
import { productItemsLogic } from './productItemsLogic'

export const scene: SceneExport = {
    component: Ship,
}

export function Ship(): JSX.Element {
    const { openModal: openProductAreaModal } = useActions(productAreasLogic)
    const { openModal: openProductItemModal } = useActions(productItemsLogic)

    return (
        <SceneContent>
            <SceneTitleSection
                name="Ship"
                description="Track features and bugs through their development lifecycle"
                resourceType={{
                    type: 'ship',
                }}
                actions={
                    <LemonButton
                        size="small"
                        type="primary"
                        onClick={() => openProductItemModal()}
                        sideAction={{
                            dropdown: {
                                placement: 'bottom-end',
                                overlay: (
                                    <div className="">
                                        <LemonButton size="small" onClick={() => openProductAreaModal()}>
                                            New product area
                                        </LemonButton>
                                    </div>
                                ),
                            },
                        }}
                    >
                        New item
                    </LemonButton>
                }
            />
            <ProductAreas />
            <ProductAreaModal />
            <ProductItemModal />
        </SceneContent>
    )
}
