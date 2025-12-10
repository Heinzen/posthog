import { useActions, useValues } from 'kea'

import { LemonButton, LemonDialog, LemonTable, LemonTag } from '@posthog/lemon-ui'

import { ProductItemType } from '~/types'

import { productItemsLogic } from './productItemsLogic'

export function ProductItems(): JSX.Element {
    const { productItems, productItemsLoading } = useValues(productItemsLogic)
    const { deleteProductItem, openModal } = useActions(productItemsLogic)

    const confirmDelete = (productItem: ProductItemType): void => {
        LemonDialog.open({
            title: 'Delete product item?',
            description: `Are you sure you want to delete "${productItem.name}"? This action cannot be undone.`,
            primaryButton: {
                children: 'Delete',
                type: 'primary',
                status: 'danger',
                onClick: () => deleteProductItem(productItem.id),
            },
            secondaryButton: {
                children: 'Cancel',
                type: 'tertiary',
            },
        })
    }

    const isEmpty = productItems.length === 0 && !productItemsLoading

    return (
        <>
            {isEmpty ? (
                <div className="border border-dashed rounded p-6 text-center">
                    <h3 className="mt-0">No items yet</h3>
                    <p className="text-muted">
                        Track features and bugs through their development lifecycle. Create your first item to get
                        started.
                    </p>
                </div>
            ) : (
                <LemonTable<ProductItemType>
                    loading={productItemsLoading}
                    columns={[
                        {
                            title: 'Name',
                            key: 'name',
                            render(_, productItem) {
                                return (
                                    <span
                                        className="cursor-pointer font-semibold"
                                        onClick={() => openModal(productItem)}
                                    >
                                        {productItem.name}
                                    </span>
                                )
                            },
                            sorter: (a, b) => a.name.localeCompare(b.name),
                        },
                        {
                            title: 'Type',
                            key: 'item_type',
                            render(_, productItem) {
                                return (
                                    <LemonTag type={productItem.item_type === 'bug' ? 'danger' : 'primary'}>
                                        {productItem.item_type === 'bug' ? 'Bug' : 'Feature'}
                                    </LemonTag>
                                )
                            },
                            sorter: (a, b) => a.item_type.localeCompare(b.item_type),
                        },
                        {
                            title: 'Stage',
                            key: 'stage',
                            render(_, productItem) {
                                return productItem.stage?.name ?? '-'
                            },
                        },
                        {
                            title: 'Product area',
                            key: 'product_area',
                            render(_, productItem) {
                                return productItem.product_area?.name ?? '-'
                            },
                        },
                        {
                            title: 'Created',
                            dataIndex: 'created_at',
                            render(_, { created_at }) {
                                return new Date(created_at).toLocaleDateString()
                            },
                            sorter: (a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime(),
                        },
                        {
                            title: '',
                            key: 'actions',
                            width: 0,
                            render(_, productItem) {
                                return (
                                    <LemonButton
                                        size="small"
                                        status="danger"
                                        onClick={() => confirmDelete(productItem)}
                                    >
                                        Delete
                                    </LemonButton>
                                )
                            },
                        },
                    ]}
                    dataSource={productItems}
                />
            )}
        </>
    )
}
