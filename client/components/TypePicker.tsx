// The type of a piece: a field that opens a sheet where a type is searched for or picked from its group, with a small icon each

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

interface iTypePickerProps {
    categories: iCategory[];
    label?: string;
    /** Makes a type that is not there yet and returns its id */
    onAdd?: (category: Omit<iCategory, 'id' | 'position'>) => string;
    onChange: (id: string) => void;
    /** Types used lately, offered first */
    recent?: iCategory[];
    value: string;
}

const norm = (text: string) => text.trim().toLowerCase();

export const TypePicker = ({ categories, label = 'Type', onAdd, onChange, recent = [], value }: iTypePickerProps) => {
    const [open, setOpen] = useState(false);
    const [query, setQuery] = useState('');
    const [group, setGroup] = useState('');
    const current = categories.find((category) => category.id === value);

    const groups = useMemo(() => [...new Set(categories.map((category) => category.group || 'Other'))], [categories]);
    const shown = useMemo(() => {
        const text = norm(query);
        return categories.filter((category) => (!group || (category.group || 'Other') === group) && (!text || norm(category.name).includes(text) || norm(category.group ?? '').includes(text)));
    }, [categories, group, query]);
    const exists = categories.some((category) => norm(category.name) === norm(query));

    const close = () => {
        setOpen(false);
        setQuery('');
        setGroup('');
    };

    const choose = (id: string) => {
        onChange(id);
        close();
    };

    const add = () => {
        const name = query.trim().replace(/^./, (letter) => letter.toUpperCase());
        if (name && onAdd) {
            choose(onAdd({ name, ...guessType(name) }));
        }
    };

    return (
        <div className='field'>
            <span className='field__label'>{label}</span>
            <span className='field__wrap field__wrap--clear'>
                <button type='button' className={`field__control picker ${current ? 'field__control--clear' : ''}`.trim()} onClick={() => setOpen(true)}>
                    <span className='picker__icon'>{typeIcon(current)}</span>
                    <span className={current ? '' : 'muted'}>{current?.name ?? 'No type'}</span>
                </button>
                {current && <ClearButton onClear={() => onChange('')} />}
                {!current && <Icon name='chevron-down' />}
            </span>
            {open && (
                <Sheet full title='Type' onClose={close}>
                    <div className='form picker__sheet'>
                        <Input aria-label='Search types' placeholder='Search, e.g. hoodie' value={query} onChange={(event) => setQuery(event.target.value)} />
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
                                <div className='typegrid'>
                                    {recent.map((category) => (
                                        <button key={category.id} type='button' className={`typetile ${category.id === value ? 'typetile--on' : ''}`} onClick={() => choose(category.id)}>
                                            <span className='typetile__icon'>{typeIcon(category)}</span>
                                            <span>{category.name}</span>
                                        </button>
                                    ))}
                                </div>
                                <span className='form__label'>All types</span>
                            </>
                        )}
                        <div className='typegrid'>
                            {shown.map((category) => (
                                <button key={category.id} type='button' className={`typetile ${category.id === value ? 'typetile--on' : ''}`} onClick={() => choose(category.id)}>
                                    <span className='typetile__icon'>{typeIcon(category)}</span>
                                    <span>{category.name}</span>
                                </button>
                            ))}
                            {query.trim() && !exists && onAdd && (
                                <button type='button' className='typetile typetile--add' onClick={add}>
                                    <span className='typetile__icon'>＋</span>
                                    <span>Add “{query.trim()}”</span>
                                </button>
                            )}
                        </div>
                        {shown.length === 0 && !onAdd && <p className='muted'>No type matches.</p>}
                        <button type='button' className='chip picker__none' onClick={() => choose('')}>
                            No type
                        </button>
                    </div>
                </Sheet>
            )}
        </div>
    );
};
