import { useActions } from 'kea'

import { LemonButton, LemonDialog, LemonTable, LemonTag } from '@posthog/lemon-ui'

import { More } from 'lib/lemon-ui/LemonButton/More'

import { ProductItemType } from '~/types'

import { productItemsLogic } from './productItemsLogic'

export function ProductItems({ items, loading }: { items: any; loading: boolean }): JSX.Element {
    const { deleteProductItem, openModal } = useActions(productItemsLogic)

    const confirmDeleteProductItem = (productItem: ProductItemType): void => {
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

    return (
        <LemonTable<ProductItemType>
            loading={loading}
            embedded
            showHeader={false}
            columns={[
                {
                    title: 'Name',
                    key: 'name',
                    render(_, productItem) {
                        return (
                            <span className="cursor-pointer font-semibold" onClick={() => openModal(productItem)}>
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
                                {productItem.stage ? ` - ${productItem.stage.name}` : ''}
                            </LemonTag>
                        )
                    },
                    sorter: (a, b) => a.item_type.localeCompare(b.item_type),
                },
                {
                    title: '',
                    key: 'actions',
                    width: 0,
                    render(_, productItem) {
                        return (
                            <More
                                overlay={
                                    <LemonButton
                                        size="small"
                                        status="danger"
                                        onClick={() => confirmDeleteProductItem(productItem)}
                                    >
                                        Delete
                                    </LemonButton>
                                }
                            />
                        )
                    },
                },
            ]}
            dataSource={items}
        />
    )
}
