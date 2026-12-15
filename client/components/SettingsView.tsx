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
import { TeaButton, TeaSettingsPage, useConfirm, type iUseTeaToastReturn } from '@teatype/components';
import type { iTeaSettingsCategory } from '@teatype/components';
import { ChecklistIcon, ContrastIcon, DatabaseIcon, TableIcon } from '@teatype/icons';
import { downloadFile, pickTextFile } from '@teatype/toolkit/file';

// Components
import { KeyField, PlaceField, TypesEditor } from '@/components/SettingsParts';

// Hooks
import type { iSettings } from '@/hooks/useSettings';
import { DEFAULT_ACCENT } from '@/hooks/useSettings';
import type { tKnitpick } from '@/hooks/useKnitpick';

// Utility
import { isReady, warmUp } from '@/tools/clip';
import { embedImages } from '@/tools/files';
import { BACKUP_TYPE, EXPORT_TYPE, backupFile, clothesCsv, exportFile, parseTables } from '@/tools/transfer';
import type { tExportKind } from '@/tools/transfer';

const stamp = () => new Date().toISOString().slice(0, 10);

interface iSettingsViewProps {
    data: tKnitpick;
    settings: iSettings;
    toast: iUseTeaToastReturn;

    onApply: (settings: unknown) => boolean;
    onChange: <K extends keyof iSettings>(key: K, value: iSettings[K]) => void;
    onClose: () => void;
}

/** The settings of the app, described for the TeaSettingsPage. Those of the look and the weather are kept on this device only. */
export const SettingsView = ({ data, onApply, onChange, onClose, settings, toast }: iSettingsViewProps) => {
    const confirm = useConfirm();
    const [model, setModel] = useState(isReady() ? 'Ready' : '');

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

    const categories: iTeaSettingsCategory[] = [
        {
            id: 'appearance',
            label: 'Appearance',
            icon: <ContrastIcon />,
            description: 'How the app looks on this device.',
            groups: [
                {
                    id: 'theme',
                    items: [
                        {
                            id: 'light-mode',
                            label: 'Light mode',
                            description: 'Dark text on a light background.',
                            control: { type: 'toggle', value: settings.lightMode, onChange: (value) => onChange('lightMode', value) },
                        },
                        {
                            id: 'accent-color',
                            label: 'Accent color',
                            layout: 'stacked', // The color popup of the browser opens at the field, on the right it leaves the window
                            description: 'Buttons and highlights, purple by default.',
                            control: {
                                type: 'custom',
                                render: () => (
                                    <span className='accent-picker'>
                                        <input type='color' value={settings.accentColor} onChange={(event) => onChange('accentColor', event.target.value)} />
                                        <TeaButton onClick={() => onChange('accentColor', DEFAULT_ACCENT)}>Reset</TeaButton>
                                    </span>
                                ),
                            },
                        },
                        {
                            id: 'hide-sidebar',
                            label: 'Hide the sidebar',
                            description: 'On a phone: no sidebar or rail, swipe from the left edge to the right to open it. The desktop ignores this.',
                            control: { type: 'toggle', value: settings.hideSidebar, onChange: (value) => onChange('hideSidebar', value) },
                        },
                    ],
                },
            ],
        },
        {
            id: 'wardrobe',
            label: 'Wardrobe',
            icon: <ChecklistIcon />,
            description: 'Weather, care and the types of pieces.',
            groups: [
                {
                    id: 'weather',
                    title: 'Weather',
                    description: 'The suggestions dress you for it. From Open-Meteo, only the position of the city is sent.',
                    items: [
                        {
                            id: 'place',
                            label: 'Place',
                            layout: 'stacked',
                            description: settings.place ? undefined : 'No place set: no weather, and the suggestions ignore it.',
                            control: { type: 'custom', render: () => <PlaceField place={settings.place} onChange={(place) => onChange('place', place)} onError={data.onError} /> },
                        },
                        {
                            id: 'fahrenheit',
                            label: 'Fahrenheit',
                            control: { type: 'toggle', value: settings.fahrenheit, onChange: (value) => onChange('fahrenheit', value) },
                        },
                    ],
                },
                {
                    id: 'care',
                    title: 'Care',
                    items: [
                        {
                            id: 'advance-state',
                            label: 'Wearing moves a piece on',
                            description: 'Clean, worn once, laundry: a piece goes to the next care state when it is logged as worn.',
                            control: { type: 'toggle', value: settings.advanceState, onChange: (value) => onChange('advanceState', value) },
                        },
                    ],
                },
                {
                    id: 'types',
                    title: 'Types and care states',
                    items: [{ id: 'types-editor', label: 'Edit', layout: 'stacked', control: { type: 'custom', render: () => <TypesEditor data={data} /> } }],
                },
            ],
        },
        {
            id: 'smart',
            label: 'Smart features',
            icon: <TableIcon />,
            description: 'What runs on this device, and the services you connect.',
            groups: [
                {
                    id: 'clip',
                    title: 'Looking at pictures',
                    description: 'CLIP runs in the browser, on this device. Pictures are not sent anywhere for it. The model (about 150 MB) is downloaded once and kept by the browser.',
                    items: [
                        {
                            id: 'analyze',
                            label: 'Look at new pictures',
                            description: 'Fills in the type, the color and the tags of a piece from its picture, and makes it findable by Scan.',
                            control: { type: 'toggle', value: settings.analyze, onChange: (value) => onChange('analyze', value) },
                        },
                        {
                            id: 'model',
                            label: 'Download the model now',
                            description: model === 'Ready' ? 'The model is loaded.' : model ? `Downloading: ${model}` : 'Otherwise it is downloaded with the first picture.',
                            control: { type: 'button', label: model === 'Ready' ? 'Loaded' : 'Download', onClick: () => void loadModel() },
                        },
                    ],
                },
                {
                    id: 'integrations',
                    title: 'Integrations',
                    description: 'Keys are kept by the server, per user, as plain text for now. The browser only gets to know that one is set.',
                    items: [
                        {
                            id: 'google-key',
                            label: 'Google Cloud Vision',
                            layout: 'stacked',
                            description: 'Scan can search the web for a piece with it (web detection).',
                            control: { type: 'custom', render: () => <KeyField provider='google' placeholder='API key' onError={data.onError} onSaved={toast.success} /> },
                        },
                        {
                            id: 'openai',
                            label: 'ChatGPT',
                            description: 'Describing pieces and outfits with it comes later.',
                            control: { type: 'custom', render: () => <span className='muted'>Coming later</span> },
                        },
                    ],
                },
            ],
        },
        {
            id: 'data',
            label: 'Data',
            icon: <DatabaseIcon />,
            description: 'The server and what is on it.',
            groups: [
                {
                    id: 'sync',
                    items: [
                        {
                            id: 'sync-now',
                            label: 'Sync now',
                            description: data.sync.unsavedCount ? `${data.sync.unsavedCount} change${data.sync.unsavedCount > 1 ? 's' : ''} not on the server yet.` : 'Everything is on the server.',
                            control: { type: 'button', label: 'Sync', onClick: () => void data.sync.save() },
                        },
                        {
                            id: 'clear-local',
                            label: 'Clear local data',
                            description: 'Deletes the copy on this device and fetches everything from the server again. Changes that are not on the server yet are sent first.',
                            control: { type: 'button', label: 'Clear', theme: 'danger', onClick: () => void refetch() },
                        },
                    ],
                },
                {
                    id: 'backup',
                    title: 'Backup',
                    description: 'One file with the whole wardrobe, the outfits, the log and the settings of this device. The pictures are in it.',
                    items: [
                        {
                            id: 'backup-export',
                            label: 'Full backup',
                            control: {
                                type: 'button',
                                label: 'Download',
                                onClick: async () => download(backupFile(await embedImages(data.snapshot()), settings), `backup-${stamp()}.json`, 'Backup downloaded'),
                            },
                        },
                        {
                            id: 'backup-restore',
                            label: 'Restore backup',
                            description: 'Replaces everything here with the contents of a backup file.',
                            control: { type: 'button', label: 'Restore', theme: 'danger', onClick: () => void restore() },
                        },
                    ],
                },
                {
                    id: 'export',
                    title: 'Export',
                    items: [
                        {
                            id: 'export-clothes',
                            label: 'Wardrobe',
                            description: 'As JSON that can be imported again, or one line per piece for a spreadsheet.',
                            control: {
                                type: 'buttons',
                                buttons: [
                                    { id: 'json', label: 'JSON', onClick: () => exportKind('clothes', 'wardrobe', 'Wardrobe exported') },
                                    {
                                        id: 'csv',
                                        label: 'CSV',
                                        onClick: () => download(clothesCsv(data.snapshot(), data.usage.counts), `wardrobe-${stamp()}.csv`, 'Wardrobe exported', 'text/csv'),
                                    },
                                ],
                            },
                        },
                        {
                            id: 'export-outfits',
                            label: 'Outfits',
                            description: 'With the pieces they use.',
                            control: { type: 'button', label: 'Export', onClick: () => exportKind('outfits', 'outfits', 'Outfits exported') },
                        },
                        {
                            id: 'export-log',
                            label: 'Log',
                            description: 'Every day worn with its pieces.',
                            control: { type: 'button', label: 'Export', onClick: () => exportKind('log', 'log', 'Log exported') },
                        },
                    ],
                },
                {
                    id: 'import',
                    title: 'Import',
                    items: [
                        {
                            id: 'import-data',
                            label: 'Wardrobe, outfits and log',
                            description: 'A file of an export. What is here already (same id) is skipped, types and care states with the name of one here are not added twice.',
                            control: { type: 'button', label: 'Import', onClick: () => void importData() },
                        },
                    ],
                },
            ],
        },
    ];

    return <TeaSettingsPage categories={categories} onClose={onClose} />;
};
