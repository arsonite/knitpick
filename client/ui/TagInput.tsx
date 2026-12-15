// Tags, each in a box of its own: type one and press enter or comma (or pick an offer), tap the x of a box to take it away.
// The value stays the comma separated text the rows hold.

// React imports
import { useMemo, useRef, useState } from 'react';

// Components
import { Icon } from '@/components/Icon';

const SHOWN = 8;

interface iTagInputProps {
    label: string;
    onValue: (value: string) => void;
    options: string[];
    placeholder?: string;
    value: string;
}

const norm = (text: string) => text.trim().toLowerCase();

const split = (value: string) => value.split(',').map((tag) => tag.trim()).filter(Boolean);

export const TagInput = ({ label, onValue, options, placeholder = 'Add a tag', value }: iTagInputProps) => {
    const field = useRef<HTMLInputElement>(null);
    // iOS blurs the field when an offer is touched, before the click
    const choosing = useRef(false);
    const [draft, setDraft] = useState('');
    const [open, setOpen] = useState(false);

    const tags = useMemo(() => split(value), [value]);
    const typing = norm(draft);

    const offers = useMemo(() => {
        const taken = new Set(tags.map(norm));
        const seen = new Set<string>();
        const fresh = options.filter((option) => {
            const key = norm(option);
            if (!key || seen.has(key) || taken.has(key)) {
                return false;
            }
            seen.add(key);
            return true;
        });
        const starts = fresh.filter((option) => norm(option).startsWith(typing));
        const inside = typing ? fresh.filter((option) => !norm(option).startsWith(typing) && norm(option).includes(typing)) : [];
        return [...starts, ...inside].slice(0, SHOWN);
    }, [options, tags, typing]);

    const add = (text: string) => {
        const added = split(text).filter((tag) => !tags.some((other) => norm(other) === norm(tag)));
        if (added.length) {
            onValue([...tags, ...added].join(', '));
        }
        setDraft('');
    };

    const remove = (tag: string) => onValue(tags.filter((other) => other !== tag).join(', '));

    const hold = () => {
        choosing.current = true;
        window.setTimeout(() => (choosing.current = false), 600);
    };

    return (
        <div className='tags'>
            <span className='field__label'>{label}</span>
            <div className='tags__box' onClick={() => field.current?.focus()}>
                {tags.map((tag) => (
                    <span key={tag} className='tag'>
                        {tag}
                        <button
                            type='button'
                            aria-label={`Remove ${tag}`}
                            onClick={(event) => {
                                event.stopPropagation();
                                remove(tag);
                            }}
                        >
                            <Icon name='close' size={12} />
                        </button>
                    </span>
                ))}
                <input
                    ref={field}
                    aria-label={label}
                    autoCapitalize='none'
                    autoComplete='off'
                    enterKeyHint='done'
                    placeholder={tags.length ? '' : placeholder}
                    value={draft}
                    onChange={(event) => {
                        const text = event.target.value;
                        if (text.includes(',')) {
                            add(text);
                        } else {
                            setDraft(text);
                        }
                        setOpen(true);
                    }}
                    onFocus={() => setOpen(true)}
                    onBlur={() => {
                        if (!choosing.current) {
                            add(draft);
                            setOpen(false);
                        }
                    }}
                    onKeyDown={(event) => {
                        if (event.key === 'Enter') {
                            event.preventDefault();
                            add(draft);
                        } else if (event.key === 'Backspace' && !draft && tags.length) {
                            remove(tags[tags.length - 1]);
                        }
                    }}
                />
            </div>
            {open && offers.length > 0 && (
                <div className='suggest__chips' role='listbox'>
                    {offers.map((option) => (
                        <button
                            key={option}
                            type='button'
                            role='option'
                            aria-selected='false'
                            className='chip'
                            onPointerDown={(event) => {
                                event.preventDefault();
                                hold();
                            }}
                            onTouchStart={hold}
                            onMouseDown={(event) => event.preventDefault()}
                            onClick={() => {
                                choosing.current = false;
                                add(option);
                                field.current?.focus();
                            }}
                        >
                            {option}
                        </button>
                    ))}
                </div>
            )}
        </div>
    );
};
