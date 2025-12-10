import { useActions, useValues } from 'kea'

import { IconEllipsis } from '@posthog/icons'
import { LemonButton, LemonDialog, LemonMenu, LemonSelect, LemonTable, LemonTag } from '@posthog/lemon-ui'

import { dayjs } from 'lib/dayjs'
import { LemonCalendarSelectInput } from 'lib/lemon-ui/LemonCalendar/LemonCalendarSelect'

import { ChangelogAction, ChangelogEntriestatus, ChangelogType, ProductAreaType, RoleType } from '~/types'

import { changelogEntriesLogic } from './changelogEntriesLogic'

const ACTION_LABELS: Record<string, { label: string; type: 'success' | 'primary' | 'danger' | 'warning' | 'default' }> =
    {
        create: { label: 'Create', type: 'success' },
        delete: { label: 'Delete', type: 'danger' },
        fix: { label: 'Fix', type: 'warning' },
        improve: { label: 'Improve', type: 'primary' },
        restore: { label: 'Restore', type: 'default' },
    }

const STATUS_LABELS: Record<string, { label: string; type: 'success' | 'primary' | 'default' }> = {
    draft: { label: 'Draft', type: 'default' },
    public: { label: 'Public', type: 'success' },
    private: { label: 'Private', type: 'primary' },
}

const ACTION_OPTIONS: { value: ChangelogAction; label: string }[] = [
    { value: 'create', label: 'Create' },
    { value: 'improve', label: 'Improve' },
    { value: 'fix', label: 'Fix' },
    { value: 'delete', label: 'Delete' },
    { value: 'restore', label: 'Restore' },
]

const STATUS_OPTIONS: { value: ChangelogEntriestatus; label: string }[] = [
    { value: 'draft', label: 'Draft' },
    { value: 'public', label: 'Public' },
    { value: 'private', label: 'Private' },
]

export function ChangelogEntries(): JSX.Element {
    const {
        changelogEntries,
        changelogEntriesLoading,
        productAreas,
        teams,
        filterProductAreaId,
        filterTeamId,
        filterDateFrom,
        filterDateTo,
        filterStatus,
        filterAction,
        hasActiveFilters,
    } = useValues(changelogEntriesLogic)
    const {
        deleteChangelog,
        openModal,
        setFilterProductAreaId,
        setFilterTeamId,
        setFilterDateFrom,
        setFilterDateTo,
        setFilterStatus,
        setFilterAction,
        clearFilters,
    } = useActions(changelogEntriesLogic)

    const confirmDelete = (changelog: ChangelogType): void => {
        LemonDialog.open({
            title: 'Delete changelog entry?',
            description: `Are you sure you want to delete "${changelog.name}"? This action cannot be undone.`,
            primaryButton: {
                children: 'Delete',
                type: 'primary',
                status: 'danger',
                onClick: () => deleteChangelog(changelog.id),
            },
            secondaryButton: {
                children: 'Cancel',
                type: 'tertiary',
            },
        })
    }

    const productAreaOptions = [
        { value: null as string | null, label: 'All product areas' },
        ...productAreas.map((area: ProductAreaType) => ({ value: area.id, label: area.name })),
    ]

    const teamOptions = [
        { value: null as string | null, label: 'All teams' },
        ...teams.map((team: RoleType) => ({ value: team.id, label: team.name })),
    ]

    const isEmpty = changelogEntries.length === 0 && !changelogEntriesLoading && !hasActiveFilters

    return (
        <div className="space-y-4">
            <div className="flex flex-wrap gap-2 items-end">
                <div>
                    <label className="text-xs font-semibold text-muted mb-1 block">Product area</label>
                    <LemonSelect
                        options={productAreaOptions}
                        value={filterProductAreaId}
                        onChange={setFilterProductAreaId}
                        size="small"
                    />
                </div>
                <div>
                    <label className="text-xs font-semibold text-muted mb-1 block">Team</label>
                    <LemonSelect options={teamOptions} value={filterTeamId} onChange={setFilterTeamId} size="small" />
                </div>
                <div>
                    <label className="text-xs font-semibold text-muted mb-1 block">Action</label>
                    <LemonSelect
                        options={[{ value: null as ChangelogAction | null, label: 'All actions' }, ...ACTION_OPTIONS]}
                        value={filterAction}
                        onChange={setFilterAction}
                        size="small"
                    />
                </div>
                <div>
                    <label className="text-xs font-semibold text-muted mb-1 block">Status</label>
                    <LemonSelect
                        options={[
                            { value: null as ChangelogEntriestatus | null, label: 'All statuses' },
                            ...STATUS_OPTIONS,
                        ]}
                        value={filterStatus}
                        onChange={setFilterStatus}
                        size="small"
                    />
                </div>
                <div>
                    <label className="text-xs font-semibold text-muted mb-1 block">From</label>
                    <LemonCalendarSelectInput
                        value={filterDateFrom ? dayjs(filterDateFrom) : null}
                        onChange={(date) => setFilterDateFrom(date?.format('YYYY-MM-DD') || null)}
                        placeholder="Start date"
                        format="YYYY-MM-DD"
                        granularity="day"
                        clearable
                        buttonProps={{ size: 'small' }}
                    />
                </div>
                <div>
                    <label className="text-xs font-semibold text-muted mb-1 block">To</label>
                    <LemonCalendarSelectInput
                        value={filterDateTo ? dayjs(filterDateTo) : null}
                        onChange={(date) => setFilterDateTo(date?.format('YYYY-MM-DD') || null)}
                        placeholder="End date"
                        format="YYYY-MM-DD"
                        granularity="day"
                        clearable
                        buttonProps={{ size: 'small' }}
                    />
                </div>
                {hasActiveFilters && (
                    <LemonButton size="small" type="secondary" onClick={clearFilters}>
                        Clear filters
                    </LemonButton>
                )}
            </div>

            {isEmpty ? (
                <div className="border border-dashed rounded p-6 text-center">
                    <h3 className="mt-0">No changelog entries yet</h3>
                    <p className="text-muted">
                        Create changelog entries to document changes to your product. Link them to product items to
                        track what shipped.
                    </p>
                </div>
            ) : changelogEntries.length === 0 && hasActiveFilters ? (
                <div className="border border-dashed rounded p-6 text-center">
                    <h3 className="mt-0">No matching entries</h3>
                    <p className="text-muted">No changelog entries match your current filters.</p>
                    <LemonButton type="secondary" onClick={clearFilters} className="mt-2">
                        Clear filters
                    </LemonButton>
                </div>
            ) : (
                <LemonTable<ChangelogType>
                    loading={changelogEntriesLoading}
                    columns={[
                        {
                            title: 'Name',
                            key: 'name',
                            render(_, changelog) {
                                return (
                                    <span className="cursor-pointer font-semibold" onClick={() => openModal(changelog)}>
                                        {changelog.name}
                                    </span>
                                )
                            },
                            sorter: (a, b) => a.name.localeCompare(b.name),
                        },
                        {
                            title: 'Action',
                            key: 'action',
                            render(_, changelog) {
                                const actionInfo = ACTION_LABELS[changelog.action] ?? {
                                    label: changelog.action,
                                    type: 'default' as const,
                                }
                                return <LemonTag type={actionInfo.type}>{actionInfo.label}</LemonTag>
                            },
                            sorter: (a, b) => a.action.localeCompare(b.action),
                        },
                        {
                            title: 'Status',
                            key: 'status',
                            render(_, changelog) {
                                const statusInfo = STATUS_LABELS[changelog.status] ?? {
                                    label: changelog.status,
                                    type: 'default' as const,
                                }
                                return <LemonTag type={statusInfo.type}>{statusInfo.label}</LemonTag>
                            },
                            sorter: (a, b) => a.status.localeCompare(b.status),
                        },
                        {
                            title: 'Product item',
                            key: 'product_item',
                            render(_, changelog) {
                                return changelog.product_item?.name ?? '-'
                            },
                        },
                        {
                            title: 'Date',
                            key: 'date',
                            render(_, changelog) {
                                return changelog.date ? new Date(changelog.date).toLocaleDateString() : '-'
                            },
                            sorter: (a, b) => {
                                if (!a.date && !b.date) {
                                    return 0
                                }
                                if (!a.date) {
                                    return 1
                                }
                                if (!b.date) {
                                    return -1
                                }
                                return new Date(a.date).getTime() - new Date(b.date).getTime()
                            },
                        },
                        {
                            title: '',
                            key: 'actions',
                            width: 0,
                            render(_, changelog) {
                                return (
                                    <LemonMenu
                                        items={[
                                            {
                                                label: 'Edit',
                                                onClick: () => openModal(changelog),
                                            },
                                            {
                                                label: 'Delete',
                                                status: 'danger',
                                                onClick: () => confirmDelete(changelog),
                                            },
                                        ]}
                                    >
                                        <LemonButton size="small" icon={<IconEllipsis />} />
                                    </LemonMenu>
                                )
                            },
                        },
                    ]}
                    dataSource={changelogEntries}
                />
            )}
        </div>
    )
}
