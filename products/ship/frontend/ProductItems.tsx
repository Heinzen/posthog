import { useActions, useValues } from 'kea'
import { useCallback } from 'react'

import { LemonButton, LemonDialog, LemonTable, LemonTag, ProfileBubbles } from '@posthog/lemon-ui'

import { More } from 'lib/lemon-ui/LemonButton/More'
import { fullName } from 'lib/utils'
import { membersLogic } from 'scenes/organization/membersLogic'

import { ProductItemType } from '~/types'

import { productItemsLogic } from './productItemsLogic'

export function ProductItems({ items, loading }: { items: any; loading: boolean }): JSX.Element {
    const { deleteProductItem, openModal } = useActions(productItemsLogic)
    const { sortedMembers } = useValues(membersLogic)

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
            loading={loading}
            embedded
            showHeader={true}
            columns={[
                {
                    title: 'Feature',
                    key: 'name',
                    render(_, productItem) {
                        return (
                            <span className="font-semibold flex items-center gap-x-1">
                                {productItem.name}
                                <LemonTag type={productItem.item_type === 'bug' ? 'danger' : 'primary'}>
                                    {productItem.item_type === 'bug' ? 'Bug' : 'Feature'}
                                    {productItem.stage ? ` - ${productItem.stage.name}` : ''}
                                </LemonTag>
                            </span>
                        )
                    },
                    sorter: (a, b) => a.name.localeCompare(b.name),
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
            dataSource={items}
        />
    )
}
