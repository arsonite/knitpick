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
import { useState } from 'react';

// TeaType
import type { iUseTeaToastReturn } from '@teatype/components';
import { downloadFile, pickTextFile } from '@teatype/toolkit/file';

// Components
import { Icon } from '@/components/Icon';
import { KeyField, LibraryEditor, PlaceField, TypesEditor, ViewportInfo } from '@/components/SettingsParts';
import { Button } from '@/ui/Button';
import { Segmented, Switch } from '@/ui/Field';
import { Group, Row } from '@/ui/Settings';
import { useConfirm } from '@/ui/Sheet';

// Hooks
import type { iSettings } from '@/hooks/useSettings';
import { DEFAULT_ACCENT } from '@/hooks/useSettings';
import type { tKnitpick } from '@/hooks/useKnitpick';

// Utility
import { isReady, warmUp } from '@/tools/clip';
import { embedImages } from '@/tools/files';
import { BACKUP_TYPE, EXPORT_TYPE, backupFile, clothesCsv, exportFile, parseTables } from '@/tools/transfer';
import type { tExportKind } from '@/tools/transfer';

type tCategory = 'appearance' | 'data' | 'smart' | 'wardrobe';

const CATEGORIES: { id: tCategory; label: string }[] = [
    { id: 'appearance', label: 'Look' },
    { id: 'wardrobe', label: 'Wardrobe' },
    { id: 'smart', label: 'Smart' },
    { id: 'data', label: 'Data' },
];

const stamp = () => new Date().toISOString().slice(0, 10);

interface iSettingsViewProps {
    data: tKnitpick;
    settings: iSettings;
    toast: iUseTeaToastReturn;

    onApply: (settings: unknown) => boolean;
    onChange: <K extends keyof iSettings>(key: K, value: iSettings[K]) => void;
    onClose: () => void;
}

/** The settings of the app, one topic at a time. Those of the look, the camera and the weather are kept on this device only. */
export const SettingsView = ({ data, onApply, onChange, onClose, settings, toast }: iSettingsViewProps) => {
    const confirm = useConfirm();
    const [model, setModel] = useState(isReady() ? 'Ready' : '');
    const [category, setCategory] = useState<tCategory>('appearance');

    const refetch = async () => {
        // What is not on the server yet is sent first, so only what could not be sent is lost
        let lost = data.sync.unsavedCount;
        if (lost && (await data.sync.save()).ok) {
            lost = 0;
        }
        const ok = await confirm({
            title: 'Clear local data',
            message: lost
                ? `${lost} change${lost === 1 ? '' : 's'} could not be sent to the server and ${lost === 1 ? 'is' : 'are'} lost. Everything else is fetched from the server again.`
                : 'The copy on this device is deleted and everything is fetched from the server again. Settings of this device stay.',
            confirmText: 'Clear and fetch',
            variant: 'danger',
        });
        if (ok) {
            await data.sync.resetLocal();
        }
    };

    const download = (content: string, name: string, message: string, mimeType?: string) => {
        downloadFile(content, `knitpick-${name}`, mimeType);
        toast.success(message);
    };

    // The pictures are in the file itself, so it can be restored on any server
    const exportKind = async (kind: tExportKind, name: string, message: string) => download(exportFile(kind, await embedImages(data.snapshot())), `${name}-${stamp()}.json`, message);

    const restore = async () => {
        const ok = await confirm({
            title: 'Restore backup',
            message: 'Everything here, the wardrobe, outfits and the whole log, is replaced with the contents of the backup file, and so is what is on the server after the next sync. Settings of this device are replaced as well. This cannot be undone.',
            confirmText: 'Choose file',
            variant: 'danger',
        });
        const json = ok ? await pickTextFile() : null;
        if (json === null) {
            return;
        }
        const tables = parseTables(json, [BACKUP_TYPE], true);
        if (!tables) {
            toast.error('Not a Knitpick backup file');
            return;
        }
        data.restoreTables(tables);
        try {
            onApply(JSON.parse(json).settings);
        } catch {
            // The settings are optional
        }
        toast.success(`Backup restored, ${Object.values(tables).reduce((sum, rows) => sum + rows.length, 0)} rows`);
    };

    const importData = async () => {
        const json = await pickTextFile();
        if (json === null) {
            return;
        }
        const tables = parseTables(json, [EXPORT_TYPE, BACKUP_TYPE]);
        if (!tables) {
            toast.error('Not a Knitpick export file');
            return;
        }
        const added = data.importTables(tables);
        toast.success(added ? `${added} row${added === 1 ? '' : 's'} imported` : 'Nothing new in this file');
    };

    const loadModel = async () => {
        try {
            await warmUp((percent) => setModel(`${percent}%`));
            setModel('Ready');
        } catch (error) {
            setModel('');
            data.onError(error);
        }
    };

    return (
        <div className='page settings'>
            <header className='page__head'>
                <Button variant='borderless' iconOnly aria-label='Back' onClick={onClose}>
                    <Icon name='chevron-left' size={22} />
                </Button>
                <h1>Settings</h1>
            </header>

            <div className='tabs' role='tablist'>
                {CATEGORIES.map((item) => (
                    <button key={item.id} type='button' role='tab' aria-selected={item.id === category} className={item.id === category ? 'on' : ''} onClick={() => setCategory(item.id)}>
                        {item.label}
                    </button>
                ))}
            </div>

            {category === 'appearance' && (
                <Group description='How the app looks on this device.'>
                    <Row label='Light mode' description='Dark text on a light background.'>
                        <Switch checked={settings.lightMode} onChange={(value) => onChange('lightMode', value)} />
                    </Row>
                    <Row label='Accent color' description='Buttons and highlights, purple by default.'>
                        <span className='accent-picker'>
                            <input type='color' aria-label='Accent color' value={settings.accentColor} onChange={(event) => onChange('accentColor', event.target.value)} />
                            <Button size='small' onClick={() => onChange('accentColor', DEFAULT_ACCENT)}>
                                Reset
                            </Button>
                        </span>
                    </Row>
                </Group>
            )}

            {category === 'wardrobe' && (
                <>
                    <Group title='Sizes'>
                        <Row label='Extra small and extra big sizes' description='Adds XXS and 3XL to 5XL to the list of sizes. XS to XXL are always there.'>
                            <Switch checked={settings.extraSizes} onChange={(value) => onChange('extraSizes', value)} />
                        </Row>
                    </Group>
                    <Group title='Weather' description='The suggestions dress you for it. From Open-Meteo, only the position of the city is sent.'>
                        <Row label='Place' stacked description={settings.place ? undefined : 'No place set: no weather, and the suggestions ignore it.'}>
                            <PlaceField place={settings.place} onChange={(place) => onChange('place', place)} onError={data.onError} />
                        </Row>
                        <Row label='Fahrenheit'>
                            <Switch checked={settings.fahrenheit} onChange={(value) => onChange('fahrenheit', value)} />
                        </Row>
                    </Group>
                    <Group title='Care'>
                        <Row label='Wearing moves a piece on' description='Clean, worn once, laundry: a piece goes to the next care state when it is logged as worn.'>
                            <Switch checked={settings.advanceState} onChange={(value) => onChange('advanceState', value)} />
                        </Row>
                    </Group>
                    <Group title='Types and care states'>
                        <Row label='Edit' stacked>
                            <TypesEditor data={data} />
                        </Row>
                    </Group>
                </>
            )}

            {category === 'smart' && (
                <>
                    <Group title='Camera'>
                        <Row label='Starts with' description='The camera that opens first. Go through the cameras of the phone in the camera, the last one used is kept.'>
                            <Segmented
                                label='Camera'
                                value={settings.cameraFacing}
                                options={[
                                    { label: 'Back', value: 'environment' },
                                    { label: 'Front', value: 'user' },
                                ]}
                                onChange={(value) => {
                                    onChange('cameraFacing', value);
                                    onChange('cameraId', '');
                                }}
                            />
                        </Row>
                    </Group>
                    <Group
                        title='Looking at pictures'
                        description='CLIP runs in the browser, on this device. Pictures are not sent anywhere for it. The model (about 150 MB) is downloaded once and kept by the browser.'
                    >
                        <Row label='Look at new pictures' description='Fills in the type, color, material, pattern, style, season and fit of a piece from its picture, and makes it findable by Scan.'>
                            <Switch checked={settings.analyze} onChange={(value) => onChange('analyze', value)} />
                        </Row>
                        <Row
                            label='Download the model now'
                            description={model === 'Ready' ? 'The model is loaded.' : model ? `Downloading: ${model}` : 'Otherwise it is downloaded with the first picture.'}
                        >
                            <Button onClick={() => void loadModel()}>{model === 'Ready' ? 'Loaded' : 'Download'}</Button>
                        </Row>
                    </Group>
                    <Group title='Integrations' description='Keys are kept by the server, per user, as plain text for now. The browser only gets to know that one is set.'>
                        <Row label='Google Cloud Vision' stacked description='Scan can search the web for a piece with it (web detection).'>
                            <KeyField provider='google' placeholder='API key' onError={data.onError} onSaved={toast.success} />
                        </Row>
                        <Row label='ChatGPT' description='Describing pieces and outfits with it comes later.'>
                            <span className='muted'>Coming later</span>
                        </Row>
                    </Group>
                </>
            )}

            {category === 'data' && (
                <>
                    <Group>
                        <Row label='Sync now' description={data.sync.unsavedCount ? `${data.sync.unsavedCount} change${data.sync.unsavedCount > 1 ? 's' : ''} not on the server yet.` : 'Everything is on the server.'}>
                            <Button onClick={() => void data.sync.save()}>Sync</Button>
                        </Row>
                        <Row label='Clear local data' description='Deletes the copy on this device and fetches everything from the server again. Changes that are not on the server yet are sent first.'>
                            <Button theme='danger' onClick={() => void refetch()}>
                                Clear
                            </Button>
                        </Row>
                    </Group>
                    <Group title='Tags, brands and materials' description='Typed once on a piece, then offered everywhere. Rename one here to change it on every piece, or delete it.'>
                        <Row label='Edit' stacked>
                            <LibraryEditor data={data} onDone={toast.success} />
                        </Row>
                    </Group>
                    <Group title='Backup' description='One file with the whole wardrobe, the outfits, the log and the settings of this device. The pictures are in it.'>
                        <Row label='Full backup'>
                            <Button onClick={async () => download(backupFile(await embedImages(data.snapshot()), settings), `backup-${stamp()}.json`, 'Backup downloaded')}>Download</Button>
                        </Row>
                        <Row label='Restore backup' description='Replaces everything here with the contents of a backup file.'>
                            <Button theme='danger' onClick={() => void restore()}>
                                Restore
                            </Button>
                        </Row>
                    </Group>
                    <Group title='Export'>
                        <Row label='Wardrobe' description='As JSON that can be imported again, or one line per piece for a spreadsheet.'>
                            <Button onClick={() => void exportKind('clothes', 'wardrobe', 'Wardrobe exported')}>JSON</Button>
                            <Button onClick={() => download(clothesCsv(data.snapshot(), data.usage.counts), `wardrobe-${stamp()}.csv`, 'Wardrobe exported', 'text/csv')}>CSV</Button>
                        </Row>
                        <Row label='Outfits' description='With the pieces they use.'>
                            <Button onClick={() => void exportKind('outfits', 'outfits', 'Outfits exported')}>Export</Button>
                        </Row>
                        <Row label='Log' description='Every day worn with its pieces.'>
                            <Button onClick={() => void exportKind('log', 'log', 'Log exported')}>Export</Button>
                        </Row>
                    </Group>
                    <Group title='Import'>
                        <Row label='Wardrobe, outfits and log' description='A file of an export. What is here already (same id) is skipped, types and care states with the name of one here are not added twice.'>
                            <Button onClick={() => void importData()}>Import</Button>
                        </Row>
                    </Group>
                    <Group title='This screen' description='What the browser reports, useful when the page does not fill the screen of a phone.'>
                        <ViewportInfo />
                    </Group>
                </>
            )}
        </div>
    );
};
