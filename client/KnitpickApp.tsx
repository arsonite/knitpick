/**
 * @license
 * Copyright (C) 2024-2026 Burak Günaydin
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License as published by
 * the Free Software Foundation, version 3 of the License.
 *
 * This program is distributed in the hope that it will be useful,
 * but WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the
 * GNU General Public License for more details.
 *
 * You should have received a copy of the GNU General Public License
 * along with this program. If not, see <https://www.gnu.org/licenses/>.
 */

// React imports
import { useCallback, useEffect, useState } from 'react';

// TeaType
import { TeaToastContainer, useTeaToast } from '@teatype/components';
import { navigate, useRoute } from '@teatype/hooks/useRoute';

// Components
import { CameraSheet } from '@/components/CameraSheet';
import { ClothingEditor } from '@/components/ClothingEditor';
import { Dock } from '@/components/Dock';
import type { tCameraMode, tTarget, tView } from '@/components/Dock';
import { LaundryView } from '@/components/LaundryView';
import { OutfitsView } from '@/components/OutfitsView';
import { ScanView } from '@/components/ScanView';
import { SettingsView } from '@/components/SettingsView';
import { StatsView } from '@/components/StatsView';
import { TodayView } from '@/components/TodayView';
import { WardrobeView } from '@/components/WardrobeView';
import { WearView } from '@/components/WearView';
import { ConfirmProvider } from '@/ui/Sheet';

// Hooks
import { STORED_KEYS, useKnitpick } from '@/hooks/useKnitpick';
import type { tStored } from '@/hooks/useKnitpick';
import { useSettings } from '@/hooks/useSettings';
import { useViewport } from '@/hooks/useViewport';
import type { iChoice } from '@/hooks/useCamera';

// Utility
import { localStore } from '@/sync';

// Types
import type { iClothing } from '@/types';

const VIEWS: tView[] = ['today', 'wardrobe', 'outfits', 'log', 'stats', 'scan', 'laundry'];

const viewOf = (name: string | undefined): tView => VIEWS.find((view) => view === name) ?? 'today';

const modeOf = (name: string | null): tCameraMode => (name === 'log' || name === 'scan' ? name : 'clothing');

const Knitpick = ({ stored }: { stored: tStored }) => {
    const toast = useTeaToast('top-center');
    useViewport();
    const data = useKnitpick(toast, stored);
    // Where the app is lives in the address, a reload (or a phone that reloads the page) lands on the same page
    const route = useRoute();
    const head = route.path[0];
    const settingsOpen = head === 'settings';
    const cameraOpen = head === 'camera';
    const [editing, setEditing] = useState<iClothing | null>(null);
    const { apply, change, settings } = useSettings();

    // The camera is a layer over the page it was opened from
    const from = new URLSearchParams(window.location.hash.split('?')[1]).get('from');
    const view = viewOf(cameraOpen ? from?.split('/')[0] : head);

    const goBack = useCallback(() => navigate(from ? from.split('/') : ['today']), [from]);

    const go = (target: tTarget) => {
        if (target === 'settings') {
            route.go(['settings'], { from: route.path.join('/') });
        } else {
            route.go([target]);
        }
    };
    const mode = modeOf(route.params.get('mode'));
    const openCamera = (next: tCameraMode = 'clothing') => route.go(['camera'], { from: settingsOpen ? 'today' : route.path.join('/'), mode: next === 'clothing' ? undefined : next });
    const changeMode = (next: tCameraMode) => route.go(['camera'], { from: from ?? undefined, mode: next === 'clothing' ? undefined : next });
    // A picture of the scan mode of the camera, taken over by the scan page
    const [incoming, setIncoming] = useState<Blob | null>(null);
    const chooseCamera = useCallback(
        (choice: iChoice) => {
            change('cameraFacing', choice.facing);
            change('cameraId', choice.id);
            change(choice.facing === 'user' ? 'cameraFrontId' : 'cameraBackId', choice.id);
        },
        [change],
    );

    // Escape closes the settings, like the back button
    useEffect(() => {
        if (!settingsOpen) {
            return;
        }
        const close = (event: KeyboardEvent) => event.key === 'Escape' && goBack();
        window.addEventListener('keydown', close);
        return () => window.removeEventListener('keydown', close);
    }, [goBack, settingsOpen]);

    const ready = data.load === 'ready';

    return (
        <div className='app'>
            <div className='statusbar' aria-hidden='true' />
            <main>
                {data.load === 'loading' && !settingsOpen && <div className='empty'>Loading…</div>}
                {settingsOpen && <SettingsView data={data} settings={settings} toast={toast} onApply={apply} onChange={change} onClose={goBack} />}
                {ready && !settingsOpen && (
                    <>
                        {view === 'today' && <TodayView data={data} settings={settings} onChange={change} />}
                        {view === 'wardrobe' && <WardrobeView data={data} settings={settings} onChange={change} />}
                        {view === 'outfits' && <OutfitsView data={data} settings={settings} />}
                        {view === 'log' && <WearView data={data} settings={settings} onChange={change} />}
                        {view === 'stats' && <StatsView data={data} />}
                        {view === 'laundry' && <LaundryView data={data} />}
                        {view === 'scan' && <ScanView data={data} settings={settings} incoming={incoming} onChange={change} onTaken={() => setIncoming(null)} />}
                    </>
                )}
            </main>

            <Dock current={settingsOpen ? 'settings' : view} sync={data.sync} onCamera={openCamera} onGo={go} />

            {cameraOpen && ready && (
                <CameraSheet
                    data={data}
                    settings={settings}
                    mode={mode}
                    onChoose={chooseCamera}
                    onAssist={(assist) => change('assist', assist)}
                    onClose={goBack}
                    onEdit={setEditing}
                    onLog={(id) => navigate(['log'], { edit: id })}
                    onMode={changeMode}
                    onScan={(picture) => {
                        setIncoming(picture);
                        navigate(['scan']);
                    }}
                />
            )}
            {editing && <ClothingEditor clothing={editing} data={data} settings={settings} onChange={change} onClose={() => setEditing(null)} />}

            <TeaToastContainer toasts={toast.toasts} onRemove={toast.removeToast} position={toast.position} />
        </div>
    );
};

// Starts with what the device saved, the page does not wait for the server
export const KnitpickApp = () => {
    const [stored, setStored] = useState<tStored | null>(null);

    useEffect(() => {
        localStore.readAll(STORED_KEYS).then(setStored);
    }, []);

    return <ConfirmProvider>{stored ? <Knitpick stored={stored} /> : null}</ConfirmProvider>;
};
