import { useActions, useValues } from 'kea'
import { useCallback } from 'react'

import { LemonButton, LemonDialog, LemonTable, LemonTag, LemonTagType, ProfileBubbles } from '@posthog/lemon-ui'

import { More } from 'lib/lemon-ui/LemonButton/More'
import { fullName } from 'lib/utils'
import { membersLogic } from 'scenes/organization/membersLogic'

import { ProductItemType } from '~/types'

import { productAreasLogic } from './productAreasLogic'
import { productItemsLogic } from './productItemsLogic'

export function ProductItems(): JSX.Element {
    const { productItems, productItemsLoading } = useValues(productItemsLogic)
    const { deleteProductItem, openModal } = useActions(productItemsLogic)
    const { sortedMembers } = useValues(membersLogic)
    const { productAreas, roles } = useValues(productAreasLogic)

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

    const getUsers = useCallback(
        (contributors: string[]) => {
            const users = sortedMembers
                ?.filter((member) => contributors.includes(member.user.uuid))
                .map((member) => member.user)
            return (
                users?.map((user) => ({
                    email: user.email,
                    name: fullName(user),
                    title: `${fullName(user)} <${user.email}>`,
                })) ?? []
            )
        },
        [sortedMembers]
    )

    return (
        <LemonTable<ProductItemType>
            loading={productItemsLoading}
            columns={[
                {
                    title: 'Feature',
                    key: 'name',
                    render(_, productItem) {
                        return (
                            <span className="font-semibold flex items-center gap-x-1">
                                {productItem.name}
                                <LemonTag type={getOptionIndex(productItem.stage)}>
                                    {productItem.item_type === 'bug' ? 'Bug' : 'Feature'}
                                    {productItem.stage ? ` - ${productItem.stage.name}` : ''}
                                </LemonTag>
                            </span>
                        )
                    },
                    sorter: (a, b) => a.name.localeCompare(b.name),
                },
                {
                    title: 'Area',
                    key: 'area',
                    render(_, productItem) {
                        return productItem.product_area?.name
                    },
                },
                {
                    title: 'Owner',
                    key: 'owner',
                    render(_, productItem) {
                        const area = productAreas.find((area) => area.id === productItem.product_area?.id)
                        const role = roles.find((r) => r.id === area?.role_id)
                        return role?.name ?? 'Unassigned'
                    },
                },
                {
                    title: 'Contributors',
                    key: 'contributors',
                    render(_, productItem) {
                        return productItem.contributors.length ? (
                            <ProfileBubbles people={getUsers(productItem.contributors)} />
                        ) : (
                            'No contributors'
                        )
                    },
                },
                {
                    title: '',
                    key: 'actions',
                    width: 0,
                    render(_, productItem) {
                        return (
                            <More
                                overlay={
                                    <>
                                        <LemonButton size="small" fullWidth onClick={() => openModal(productItem)}>
                                            Edit
                                        </LemonButton>
                                        <LemonButton
                                            size="small"
                                            status="danger"
                                            fullWidth
                                            onClick={() => confirmDeleteProductItem(productItem)}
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
            dataSource={productItems}
        />
    )
}

function getOptionIndex(stage: string): LemonTagType {
    const options: LemonTagType[] = [
        'primary',
        'option',
        'highlight',
        'warning',
        'danger',
        'success',
        'default',
        'muted',
        'completion',
        'caution',
    ]
    let hash = 0
    for (let i = 0; i < stage.length; i++) {
        hash = (hash * 31 + stage.charCodeAt(i)) >>> 0 // simple string hash
    }
    const index = hash % options.length
    return options[index]
}
