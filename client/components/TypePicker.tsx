// The type of a piece: a field that opens a sheet where a type is searched for or picked from its group, with a small icon each.
// The sheet is also used on its own (the camera) and to filter (with an "any type" choice).

// React imports
import { useMemo, useState } from 'react';

// Components
import { Icon } from '@/components/Icon';
import { Input, ClearButton } from '@/ui/Field';
import { Sheet } from '@/ui/Sheet';

// Utility
import { guessType, typeIcon } from '@/tools/typeIcons';

// Types
import type { iCategory } from '@/types';

/** What a filter picks when it wants the pieces that have no type */
const NO_TYPE = '-';

interface iTypeSheetProps {
    /** The label of the empty choice when the sheet filters ("All types"); without it the empty choice is "No type" */
    any?: string;
    categories: iCategory[];
    /** Makes a type that is not there yet and returns its id */
    onAdd?: (category: Omit<iCategory, 'id' | 'position'>) => string;
    onChange: (id: string) => void;
    onClose: () => void;
    /** Types used lately, offered first */
    recent?: iCategory[];
    title?: string;
    value: string;
}

const norm = (text: string) => text.trim().toLowerCase();

export const TypeSheet = ({ any, categories, onAdd, onChange, onClose, recent = [], title = 'Type', value }: iTypeSheetProps) => {
    const [query, setQuery] = useState('');
    const [group, setGroup] = useState('');

    const groups = useMemo(() => [...new Set(categories.map((category) => category.group || 'Other'))], [categories]);
    const shown = useMemo(() => {
        const text = norm(query);
        return categories.filter((category) => (!group || (category.group || 'Other') === group) && (!text || norm(category.name).includes(text) || norm(category.group ?? '').includes(text)));
    }, [categories, group, query]);
    const exists = categories.some((category) => norm(category.name) === norm(query));

    const add = () => {
        const name = query.trim().replace(/^./, (letter) => letter.toUpperCase());
        if (name && onAdd) {
            onChange(onAdd({ name, ...guessType(name) }));
        }
    };

    const tile = (category: iCategory) => (
        <button key={category.id} type='button' className={`typetile ${category.id === value ? 'typetile--on' : ''}`} onClick={() => onChange(category.id)}>
            <span className='typetile__icon'>{typeIcon(category)}</span>
            <span>{category.name}</span>
        </button>
    );

    return (
        <Sheet full title={title} onClose={onClose}>
            <div className='form picker__sheet'>
                <Input aria-label='Search types' placeholder='Search, e.g. hoodie' value={query} onChange={(event) => setQuery(event.target.value)} />
                <div className='chips'>
                    {any && (
                        <button type='button' className={`chip picker__none ${value === '' ? 'chip--on' : ''}`} onClick={() => onChange('')}>
                            {any}
                        </button>
                    )}
                    <button type='button' className={`chip picker__none ${any && value === NO_TYPE ? 'chip--on' : ''}`} onClick={() => onChange(any ? NO_TYPE : '')}>
                        No type
                    </button>
                </div>
                <div className='chips picker__groups'>
                    <button type='button' className={`chip ${group === '' ? 'chip--on' : ''}`} onClick={() => setGroup('')}>
                        All
                    </button>
                    {groups.map((name) => (
                        <button key={name} type='button' className={`chip ${group === name ? 'chip--on' : ''}`} onClick={() => setGroup(name)}>
                            {name}
                        </button>
                    ))}
                </div>
                {!query && !group && recent.length > 0 && (
                    <>
                        <span className='form__label'>Recent</span>
                        <div className='typegrid'>{recent.map(tile)}</div>
                        <span className='form__label'>All types</span>
                    </>
                )}
                <div className='typegrid'>
                    {shown.map(tile)}
                    {query.trim() && !exists && onAdd && (
                        <button type='button' className='typetile typetile--add' onClick={add}>
                            <span className='typetile__icon'>+</span>
                            <span>Add “{query.trim()}”</span>
                        </button>
                    )}
                </div>
                {shown.length === 0 && !onAdd && <p className='muted'>No type matches.</p>}
            </div>
        </Sheet>
    );
};

interface iTypePickerProps extends Omit<iTypeSheetProps, 'onClose' | 'title'> {
    /** For filters: no label above, the label is only for assistive technology */
    compact?: boolean;
    label?: string;
}

export const TypePicker = ({ any, categories, compact, label = 'Type', onAdd, onChange, recent = [], value }: iTypePickerProps) => {
    const [open, setOpen] = useState(false);
    const current = categories.find((category) => category.id === value);
    const set = Boolean(current) || value === NO_TYPE;

    return (
        <div className='field'>
            {!compact && <span className='field__label'>{label}</span>}
            <span className='field__wrap field__wrap--clear'>
                <button type='button' aria-label={compact ? label : undefined} className={`field__control picker ${set ? 'field__control--clear' : ''}`.trim()} onClick={() => setOpen(true)}>
                    {value !== NO_TYPE && <span className='picker__icon'>{typeIcon(current)}</span>}
                    <span className={set || any ? '' : 'muted'}>{value === NO_TYPE ? 'No type' : (current?.name ?? any ?? 'No type')}</span>
                </button>
                {set && <ClearButton onClear={() => onChange('')} />}
                {!set && <Icon name='chevron-down' />}
            </span>
            {open && (
                <TypeSheet
                    any={any}
                    categories={categories}
                    recent={recent}
                    value={value}
                    onAdd={onAdd}
                    onClose={() => setOpen(false)}
                    onChange={(id) => {
                        onChange(id);
                        setOpen(false);
                    }}
                />
            )}
        </div>
    );
};

export { NO_TYPE };
