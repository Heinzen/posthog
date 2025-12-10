import { useActions, useValues } from 'kea'

import { LemonButton, LemonInput, LemonModal, LemonSelect, LemonTextArea } from '@posthog/lemon-ui'

import { dayjs } from 'lib/dayjs'
import { LemonCalendarSelectInput } from 'lib/lemon-ui/LemonCalendar/LemonCalendarSelect'

import { ChangelogAction, ChangelogStatus, ProductItemType } from '~/types'

import { changelogEntriesLogic } from './changelogEntriesLogic'

const ACTION_OPTIONS: { value: ChangelogAction; label: string }[] = [
    { value: 'create', label: 'Create' },
    { value: 'improve', label: 'Improve' },
    { value: 'fix', label: 'Fix' },
    { value: 'delete', label: 'Delete' },
    { value: 'restore', label: 'Restore' },
]

const STATUS_OPTIONS: { value: ChangelogStatus; label: string }[] = [
    { value: 'draft', label: 'Draft' },
    { value: 'public', label: 'Public' },
    { value: 'private', label: 'Private' },
]

export function ChangelogModal(): JSX.Element {
    const {
        isModalOpen,
        editingChangelog,
        modalName,
        modalDescription,
        modalDate,
        modalAction,
        modalStatus,
        modalProductItemId,
        availableProductItems,
        isSaving,
    } = useValues(changelogEntriesLogic)
    const {
        closeModal,
        setModalName,
        setModalDescription,
        setModalDate,
        setModalAction,
        setModalStatus,
        setModalProductItemId,
        saveChangelog,
    } = useActions(changelogEntriesLogic)

    const isEditing = !!editingChangelog

    const productItemOptions = availableProductItems.map((item: ProductItemType) => ({
        value: item.id,
        label: item.name,
    }))

    return (
        <LemonModal
            isOpen={isModalOpen}
            onClose={closeModal}
            title={isEditing ? 'Edit changelog entry' : 'New changelog entry'}
            footer={
                <>
                    <LemonButton type="secondary" onClick={closeModal}>
                        Cancel
                    </LemonButton>
                    <LemonButton
                        type="primary"
                        onClick={saveChangelog}
                        loading={isSaving}
                        disabledReason={
                            !modalName.trim()
                                ? 'Name is required'
                                : !modalProductItemId
                                  ? 'Product item is required'
                                  : undefined
                        }
                    >
                        Save
                    </LemonButton>
                </>
            }
        >
            <div className="space-y-4">
                <div>
                    <label className="font-semibold">Product item</label>
                    <LemonSelect
                        options={productItemOptions}
                        value={modalProductItemId}
                        onChange={(value) => value && setModalProductItemId(value)}
                        placeholder="Select a product item"
                        fullWidth
                        autoFocus
                    />
                </div>
                <div>
                    <label className="font-semibold">Name</label>
                    <LemonInput placeholder="e.g. Added dark mode support" value={modalName} onChange={setModalName} />
                </div>
                <div>
                    <label className="font-semibold">Description</label>
                    <LemonTextArea
                        placeholder="Describe what changed..."
                        value={modalDescription}
                        onChange={setModalDescription}
                        minRows={3}
                    />
                </div>
                <div>
                    <label className="font-semibold">Action</label>
                    <LemonSelect
                        options={ACTION_OPTIONS}
                        value={modalAction}
                        onChange={(value) => value && setModalAction(value)}
                        fullWidth
                    />
                </div>
                <div>
                    <label className="font-semibold">Status</label>
                    <LemonSelect
                        options={STATUS_OPTIONS}
                        value={modalStatus}
                        onChange={(value) => value && setModalStatus(value)}
                        fullWidth
                    />
                </div>
                <div>
                    <label className="font-semibold">Date</label>
                    <LemonCalendarSelectInput
                        value={modalDate ? dayjs(modalDate) : null}
                        onChange={(date) => setModalDate(date?.format('YYYY-MM-DD') || null)}
                        placeholder="Select date"
                        format="YYYY-MM-DD"
                        granularity="day"
                        clearable
                    />
                </div>
            </div>
        </LemonModal>
    )
}
