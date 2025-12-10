import { actions, afterMount, connect, kea, listeners, path, reducers, selectors } from 'kea'
import { loaders } from 'kea-loaders'
import { router } from 'kea-router'

import api from 'lib/api'
import { lemonToast } from 'lib/lemon-ui/LemonToast/LemonToast'
import { urls } from 'scenes/urls'

import { ChangelogType, ProductAreaType, ProductItemStageType, ProductItemType } from '~/types'

import { changelogEntriesLogic } from './changelogEntriesLogic'
import type { productItemsLogicType } from './productItemsLogicType'

export const productItemsLogic = kea<productItemsLogicType>([
    path(['products', 'ship', 'frontend', 'productItemsLogic']),

    connect({
        actions: [changelogEntriesLogic, ['loadChangelogEntries']],
        values: [changelogEntriesLogic, ['changelogEntries']],
    }),

    actions({
        openModal: (productItem?: ProductItemType) => ({ productItem }),
        closeModal: true,
        setModalName: (name: string) => ({ name }),
        setModalDescription: (description: string) => ({ description }),
        setModalProductAreaId: (productAreaId: string | null) => ({ productAreaId }),
        setModalStageId: (stageId: string) => ({ stageId }),
        setModalItemType: (itemType: 'bug' | 'feature') => ({ itemType }),
        setModalContributors: (contributors: string[]) => ({ contributors }),
        setModalCreateChangelog: (createChangelog: boolean) => ({ createChangelog }),
        saveProductItem: true,
    }),

    loaders({
        productItems: {
            __default: [] as ProductItemType[],
            loadProductItems: async () => {
                const response = await api.productItems.list()
                return response.results
            },
            deleteProductItem: async (id: string) => {
                await api.productItems.delete(id)
                const response = await api.productItems.list()
                return response.results
            },
        },
        productAreas: {
            __default: [] as ProductAreaType[],
            loadProductAreas: async () => {
                const response = await api.productAreas.list()
                return response.results
            },
        },
        productItemStages: {
            __default: [] as ProductItemStageType[],
            loadProductItemStages: async () => {
                const response = await api.productItemStages.list()
                return response.results
            },
        },
    }),

    reducers({
        isModalOpen: [
            false,
            {
                openModal: () => true,
                closeModal: () => false,
            },
        ],
        editingProductItem: [
            null as ProductItemType | null,
            {
                openModal: (_, { productItem }) => productItem ?? null,
                closeModal: () => null,
            },
        ],
        modalName: [
            '',
            {
                openModal: (_, { productItem }) => productItem?.name ?? '',
                closeModal: () => '',
                setModalName: (_, { name }) => name,
            },
        ],
        modalDescription: [
            '',
            {
                openModal: (_, { productItem }) => productItem?.description ?? '',
                closeModal: () => '',
                setModalDescription: (_, { description }) => description,
            },
        ],
        modalProductAreaId: [
            null as string | null,
            {
                openModal: (_, { productItem }) => productItem?.product_area?.id ?? null,
                closeModal: () => null,
                setModalProductAreaId: (_, { productAreaId }) => productAreaId,
            },
        ],
        modalStageId: [
            '' as string,
            {
                openModal: (_, { productItem }) => productItem?.stage?.id ?? '',
                closeModal: () => '',
                setModalStageId: (_, { stageId }) => stageId,
            },
        ],
        modalItemType: [
            'feature' as 'bug' | 'feature',
            {
                openModal: (_, { productItem }) => productItem?.item_type ?? 'feature',
                closeModal: () => 'feature',
                setModalItemType: (_, { itemType }) => itemType,
            },
        ],
        modalContributors: [
            [] as string[],
            {
                openModal: (_, { productItem }) => productItem?.contributors ?? [],
                closeModal: () => [],
                setModalContributors: (_, { contributors }) => contributors,
            },
        ],
        modalCreateChangelog: [
            false,
            {
                openModal: () => false,
                closeModal: () => false,
                setModalCreateChangelog: (_, { createChangelog }) => createChangelog,
            },
        ],
        isSaving: [
            false,
            {
                saveProductItem: () => true,
                closeModal: () => false,
            },
        ],
    }),

    selectors({
        stagesForCurrentType: [
            (s) => [s.productItemStages, s.modalItemType],
            (stages, itemType): ProductItemStageType[] => {
                return stages.filter((stage) => stage.item_type === itemType)
            },
        ],
        isReleasedStageSelected: [
            (s) => [s.productItemStages, s.modalStageId],
            (stages, stageId): boolean => {
                const stage = stages.find((s) => s.id === stageId)
                return stage?.name.toLowerCase() === 'released'
            },
        ],
        productItemHasChangelog: [
            (s) => [s.editingProductItem, s.changelogEntries],
            (editingProductItem, changelogEntries): boolean => {
                if (!editingProductItem) {
                    return false
                }
                return changelogEntries.some((entry) => entry.product_item?.id === editingProductItem.id)
            },
        ],
    }),

    listeners(({ actions, values }) => ({
        saveProductItem: async () => {
            const {
                editingProductItem,
                modalName,
                modalDescription,
                modalProductAreaId,
                modalStageId,
                modalItemType,
                modalContributors,
                modalCreateChangelog,
            } = values
            const data = {
                name: modalName,
                description: modalDescription,
                product_area_id: modalProductAreaId,
                stage_id: modalStageId,
                item_type: modalItemType,
                contributors: modalContributors,
            }
            let productItemId: string
            if (editingProductItem) {
                await api.productItems.update(editingProductItem.id, data)
                productItemId = editingProductItem.id
            } else {
                const newItem = await api.productItems.create(data)
                productItemId = newItem.id
            }

            let createdChangelog: ChangelogType | null = null
            if (modalCreateChangelog) {
                createdChangelog = await api.changelog_entries.create({
                    name: modalName,
                    description: modalDescription,
                    product_item_id: productItemId,
                    status: 'draft',
                    action: modalItemType === 'bug' ? 'fix' : 'create',
                    date: new Date().toISOString().split('T')[0], // Today's date (YYYY-MM-DD)
                })
                // Reload changelog entries to keep the changelog tab in sync
                actions.loadChangelogEntries()
            }

            actions.loadProductItems()
            actions.closeModal()

            if (createdChangelog) {
                lemonToast.success('Changelog draft created', {
                    button: {
                        label: 'Edit',
                        action: () =>
                            router.actions.push(urls.ship(), {
                                tab: 'changelog',
                                changelog_id: createdChangelog.id,
                            }),
                    },
                })
            }
        },
        setModalItemType: ({ itemType }) => {
            const stagesForType = values.productItemStages.filter((stage) => stage.item_type === itemType)
            if (stagesForType.length > 0 && !stagesForType.find((s) => s.id === values.modalStageId)) {
                actions.setModalStageId(stagesForType[0].id)
            }
        },
    })),

    afterMount(({ actions }) => {
        actions.loadProductItems()
        actions.loadProductAreas()
        actions.loadProductItemStages()
    }),
])
