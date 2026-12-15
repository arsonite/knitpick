// A text field that offers what fits while typing. The offers are chips below the field (not a floating list, which a sheet would clip).

// React imports
import { useMemo, useRef, useState } from 'react';

// Components
import { Input } from '@/ui/Field';

const SHOWN = 8;

interface iSuggestProps {
    /** Lowercase option → emoji shown before it */
    icons?: Record<string, string>;
    label?: string;
    /** Several values separated by commas, the offer replaces the one being typed */
    multi?: boolean;
    onValue: (value: string) => void;
    options: string[];
    placeholder?: string;
    value: string;
}

const norm = (text: string) => text.trim().toLowerCase();

export const Suggest = ({ icons, label, multi, onValue, options, placeholder, value }: iSuggestProps) => {
    const [open, setOpen] = useState(false);
    // iOS blurs the field when a chip is touched, before the click: the chips must not go away under the finger
    const choosing = useRef(false);

    const parts = multi ? value.split(',') : [value];
    const typing = norm(parts[parts.length - 1]);
    const taken = useMemo(() => new Set(parts.slice(0, -1).map(norm)), [parts.join(',')]); // eslint-disable-line react-hooks/exhaustive-deps

    const offers = useMemo(() => {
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
        return [...starts, ...inside].filter((option) => norm(option) !== typing).slice(0, SHOWN);
    }, [options, taken, typing]);

    const pick = (option: string) => {
        onValue(multi ? [...parts.slice(0, -1).map((part) => part.trim()), option].join(', ') : option);
        choosing.current = false;
        setOpen(false);
    };

    const hold = () => {
        choosing.current = true;
        // A touch that turns into a scroll never clicks
        window.setTimeout(() => (choosing.current = false), 600);
    };

    return (
        <div className='suggest'>
            <Input
                label={label}
                placeholder={placeholder}
                autoComplete='off'
                autoCapitalize='sentences'
                value={value}
                onChange={(event) => {
                    onValue(event.target.value);
                    setOpen(true);
                }}
                onFocus={() => setOpen(true)}
                onBlur={() => !choosing.current && setOpen(false)}
            />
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
                            onClick={() => pick(option)}
                        >
                            {icons?.[norm(option)] ? `${icons[norm(option)]} ${option}` : option}
                        </button>
                    ))}
                </div>
            )}
        </div>
    );
};
