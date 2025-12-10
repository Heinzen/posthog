import { useActions, useValues } from 'kea'

import { LemonButton, LemonInput, LemonModal, LemonSelect, LemonTextArea } from '@posthog/lemon-ui'

import { ProductAreaType, ProductItemStageType } from '~/types'

import { productItemsLogic } from './productItemsLogic'

export function ProductItemModal(): JSX.Element {
    const {
        isModalOpen,
        editingProductItem,
        modalName,
        modalDescription,
        modalProductAreaId,
        modalStageId,
        modalItemType,
        productAreas,
        stagesForCurrentType,
        isSaving,
    } = useValues(productItemsLogic)
    const {
        closeModal,
        setModalName,
        setModalDescription,
        setModalProductAreaId,
        setModalStageId,
        setModalItemType,
        saveProductItem,
    } = useActions(productItemsLogic)

    const isEditing = !!editingProductItem

    const productAreaOptions = [
        { value: null, label: 'No product area' },
        ...productAreas.map((area: ProductAreaType) => ({ value: area.id, label: area.name })),
    ]

    const stageOptions = stagesForCurrentType.map((stage: ProductItemStageType) => ({
        value: stage.id,
        label: stage.name,
    }))

    const itemTypeOptions = [
        { value: 'feature' as const, label: 'Feature' },
        { value: 'bug' as const, label: 'Bug' },
    ]

    return (
        <LemonModal
            isOpen={isModalOpen}
            onClose={closeModal}
            title={isEditing ? 'Edit item' : 'New item'}
            footer={
                <>
                    <LemonButton type="secondary" onClick={closeModal}>
                        Cancel
                    </LemonButton>
                    <LemonButton
                        type="primary"
                        onClick={saveProductItem}
                        loading={isSaving}
                        disabledReason={!modalName.trim() ? 'Name is required' : undefined}
                    >
                        Save
                    </LemonButton>
                </>
            }
        >
            <div className="space-y-4">
                <div>
                    <label className="font-semibold">Name</label>
                    <LemonInput
                        placeholder="e.g. Add dark mode support"
                        value={modalName}
                        onChange={setModalName}
                        autoFocus
                    />
                </div>
                <div>
                    <label className="font-semibold">Description</label>
                    <LemonTextArea
                        placeholder="Describe the feature or bug..."
                        value={modalDescription}
                        onChange={setModalDescription}
                        minRows={3}
                    />
                </div>
                <div>
                    <label className="font-semibold">Type</label>
                    <LemonSelect
                        options={itemTypeOptions}
                        value={modalItemType}
                        onChange={(value) => value && setModalItemType(value)}
                        fullWidth
                    />
                </div>
                <div>
                    <label className="font-semibold">Stage</label>
                    <LemonSelect
                        options={stageOptions}
                        value={modalStageId}
                        onChange={(value) => value && setModalStageId(value)}
                        placeholder="Select a stage"
                        fullWidth
                    />
                </div>
                <div>
                    <label className="font-semibold">Product area</label>
                    <LemonSelect
                        options={productAreaOptions}
                        value={modalProductAreaId}
                        onChange={setModalProductAreaId}
                        placeholder="Select a product area"
                        fullWidth
                    />
                </div>
            </div>
        </LemonModal>
    )
}
