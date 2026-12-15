// A button showing an icon that opens a sheet to pick another one: from a list searched by words, or any emoji typed in

// React imports
import { useMemo, useState } from 'react';

// Components
import { Button } from '@/ui/Button';
import { Input } from '@/ui/Field';
import { Sheet } from '@/ui/Sheet';

// Utility
import { EMOJI } from '@/tools/emoji';

interface iIconPickerProps {
    /** What shows when no icon is picked (it is what the name says) */
    auto: string;
    label: string;
    onChange: (icon: string) => void;
    value: string;
}

export const IconPicker = ({ auto, label, onChange, value }: iIconPickerProps) => {
    const [open, setOpen] = useState(false);
    const [query, setQuery] = useState('');
    const [typed, setTyped] = useState('');

    const shown = useMemo(() => {
        const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
        return EMOJI.filter((item) => words.every((word) => item.words.includes(word)));
    }, [query]);

    const close = () => {
        setOpen(false);
        setQuery('');
        setTyped('');
    };

    const pick = (icon: string) => {
        onChange(icon);
        close();
    };

    return (
        <>
            <button type='button' className='mini mini--icon' aria-label={`Icon of ${label}`} onClick={() => setOpen(true)}>
                {value || auto}
            </button>
            {open && (
                <Sheet title={`Icon of ${label}`} onClose={close}>
                    <div className='form picker__sheet'>
                        <Input aria-label='Search icons' placeholder='Search, e.g. wool, ring, boots' value={query} onChange={(event) => setQuery(event.target.value)} />
                        <div className='emojigrid'>
                            {shown.map((item) => (
                                <button key={item.emoji} type='button' className={`emojitile ${item.emoji === value ? 'emojitile--on' : ''}`} aria-label={item.words.split(' ')[0]} onClick={() => pick(item.emoji)}>
                                    {item.emoji}
                                </button>
                            ))}
                        </div>
                        {shown.length === 0 && <p className='muted'>Nothing matches, type or paste any emoji below.</p>}
                        <div className='setting-row'>
                            <Input aria-label='Any emoji' placeholder='Any emoji' maxLength={8} clearable={false} value={typed} onChange={(event) => setTyped(event.target.value)} />
                            <Button disabled={!typed.trim()} onClick={() => pick(typed.trim())}>
                                Use it
                            </Button>
                        </div>
                        <Button disabled={!value} onClick={() => pick('')}>
                            Back to {auto} (picked from the name)
                        </Button>
                    </div>
                </Sheet>
            )}
        </>
    );
};
