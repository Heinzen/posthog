import { useActions, useValues } from 'kea'

import { LemonButton, LemonDialog, LemonTable } from '@posthog/lemon-ui'

import { More } from 'lib/lemon-ui/LemonButton/More'

import { ProductAreaType } from '~/types'

import { ProductItems } from './ProductItems'
import { productAreasLogic } from './productAreasLogic'
import { productItemsLogic } from './productItemsLogic'

export function ProductAreas(): JSX.Element {
    const { productAreas, productAreasLoading, roles } = useValues(productAreasLogic)
    const { deleteProductArea, openModal } = useActions(productAreasLogic)
    const { productItems, productItemsLoading } = useValues(productItemsLogic)

    const confirmDeleteProductArea = (productArea: ProductAreaType): void => {
        LemonDialog.open({
            title: 'Delete product area?',
            description: `Are you sure you want to delete "${productArea.name}"? This action cannot be undone.`,
            primaryButton: {
                children: 'Delete',
                type: 'primary',
                status: 'danger',
                onClick: () => deleteProductArea(productArea.id),
            },
            secondaryButton: {
                children: 'Cancel',
                type: 'tertiary',
            },
        })
    }

    const isEmpty = productAreas.length === 0 && !productAreasLoading

    const getRoleName = (roleId: string | null): string => {
        if (!roleId) {
            return '-'
        }
        const role = roles.find((r) => r.id === roleId)
        return role?.name ?? '-'
    }

    return (
        <>
            {isEmpty ? (
                <div className="border border-dashed rounded p-6 text-center">
                    <h3 className="mt-0">No product areas yet</h3>
                    <p className="text-muted">
                        Product areas help you organize features by team or domain. Create your first product area to
                        get started.
                    </p>
                </div>
            ) : (
                <LemonTable<ProductAreaType>
                    loading={productAreasLoading}
                    columns={[
                        {
                            title: 'Area',
                            key: 'name',
                            dataIndex: 'name',
                            className: 'font-semibold',
                            sorter: (a, b) => a.name.localeCompare(b.name),
                        },
                        {
                            title: 'Team',
                            key: 'team',
                            render(_, productArea) {
                                return getRoleName(productArea.role_id)
                            },
                        },
                        {
                            title: '',
                            key: 'actions',
                            width: 0,
                            render(_, productArea) {
                                return (
                                    <More
                                        overlay={
                                            <>
                                                <LemonButton size="small" onClick={openModal} fullWidth>
                                                    Edit
                                                </LemonButton>
                                                <LemonButton
                                                    size="small"
                                                    status="danger"
                                                    onClick={() => confirmDeleteProductArea(productArea)}
                                                    fullWidth
                                                >
                                                    Delete
                                                </LemonButton>
                                            </>
                                        }
                                    />
                                )
                            },
                        },
                    ]}
                    dataSource={productAreas}
                    expandable={{
                        noIndent: true,
                        expandedRowRender: function renderExpand(row) {
                            const relatedProductItems = productItems.filter((item) => item.product_area?.id === row.id)
                            return <ProductItems items={relatedProductItems} loading={productItemsLoading} />
                        },
                        rowExpandable: (row) => productItems.some((item) => item.product_area?.id === row.id),
                    }}
                />
            )}
        </>
    )
}
