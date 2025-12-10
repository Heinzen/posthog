import { useActions, useValues } from 'kea'
import { useMemo } from 'react'

import { LemonButton, LemonDialog, LemonTable } from '@posthog/lemon-ui'

import { More } from 'lib/lemon-ui/LemonButton/More'

import { ProductAreaType } from '~/types'

import { ProductItems } from './ProductItems'
import { productAreasLogic } from './productAreasLogic'
import { productItemsLogic } from './productItemsLogic'

type TableRow = ProductAreaType | { id: 'unassigned'; name: string; role_id: null; isUnassigned: true }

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

    const unassignedItems = productItems.filter((item) => !item.product_area)
    const isEmpty = productAreas.length === 0 && unassignedItems.length === 0 && !productAreasLoading

    const getRoleName = (roleId: string | null): string => {
        if (!roleId) {
            return '-'
        }
        const role = roles.find((r) => r.id === roleId)
        return role?.name ?? '-'
    }

    const tableData: TableRow[] = useMemo(() => {
        const rows: TableRow[] = []
        if (unassignedItems.length > 0) {
            rows.push({ id: 'unassigned', name: 'Unassigned', role_id: null, isUnassigned: true })
        }
        rows.push(...productAreas)
        return rows
    }, [productAreas, unassignedItems.length])

    const isUnassignedRow = (
        row: TableRow
    ): row is { id: 'unassigned'; name: string; role_id: null; isUnassigned: true } => {
        return 'isUnassigned' in row && row.isUnassigned === true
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
                <LemonTable<TableRow>
                    loading={productAreasLoading || productItemsLoading}
                    columns={[
                        {
                            title: 'Area',
                            key: 'name',
                            dataIndex: 'name',
                            render(_, row) {
                                return (
                                    <span
                                        className={`font-semibold ${isUnassignedRow(row) ? 'text-muted italic' : ''}`}
                                    >
                                        {row.name}
                                    </span>
                                )
                            },
                            sorter: (a, b) => a.name.localeCompare(b.name),
                        },
                        {
                            title: 'Team',
                            key: 'team',
                            render(_, row) {
                                return getRoleName(row.role_id)
                            },
                        },
                        {
                            title: '',
                            key: 'actions',
                            width: 0,
                            render(_, row) {
                                if (isUnassignedRow(row)) {
                                    return null
                                }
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
                                                    onClick={() => confirmDeleteProductArea(row)}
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
                    dataSource={tableData}
                    expandable={{
                        noIndent: true,
                        expandedRowRender: function renderExpand(row) {
                            if (isUnassignedRow(row)) {
                                return <ProductItems items={unassignedItems} loading={productItemsLoading} />
                            }
                            const relatedProductItems = productItems.filter((item) => item.product_area?.id === row.id)
                            return <ProductItems items={relatedProductItems} loading={productItemsLoading} />
                        },
                        rowExpandable: (row) => {
                            if (isUnassignedRow(row)) {
                                return unassignedItems.length > 0
                            }
                            return productItems.some((item) => item.product_area?.id === row.id)
                        },
                    }}
                />
            )}
        </>
    )
}
