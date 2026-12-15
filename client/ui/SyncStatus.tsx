// The state of the sync as a dot and a short line

interface iSyncStatusProps {
    status: 'idle' | 'offline' | 'syncing';
    unsavedCount: number;
}

const plural = (count: number) => `${count} change${count === 1 ? '' : 's'}`;

export const syncLabel = ({ status, unsavedCount }: iSyncStatusProps): string => {
    if (status === 'syncing') {
        return 'Syncing…';
    }
    if (status === 'offline') {
        return unsavedCount ? `Offline, ${plural(unsavedCount)} kept on this device` : 'Offline';
    }
    return unsavedCount ? `${plural(unsavedCount)} to sync` : 'Synced';
};

/** `compact` is the dot alone, for the corner of the dock */
export const SyncStatus = ({ compact, ...state }: iSyncStatusProps & { compact?: boolean }) => {
    const mode = state.status === 'idle' && state.unsavedCount > 0 ? 'waiting' : state.status;
    return (
        <span className={`sync sync--${mode}`} role='status' title={syncLabel(state)}>
            <i className='sync__dot' />
            {!compact && syncLabel(state)}
        </span>
    );
};
